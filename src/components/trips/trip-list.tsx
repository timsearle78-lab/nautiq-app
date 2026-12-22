"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { DeleteTripButton } from "@/components/trips/delete-trip-button";
import { EditTripButton } from "@/components/trips/edit-trip-button";
import { TripPhotos } from "@/components/trips/trip-photos";
import { TrackSketch } from "@/components/trips/track-sketch";
import SwipeRow from "@/components/ui/swipe-row";
import { fmtRaceDuration } from "@/lib/race-import";
import { formatHours } from "@/lib/format-hours";
import { TRIPS_MAX_BATCH, TRIPS_PAGE_SIZE, type TripListRow } from "@/lib/trips-list";

function sourceLabel(source: string | null) {
  if (source === "ai_quick_log") return "AI";
  if (source === "manual") return "Manual";
  if (source === "email") return "Email";
  if (source === "nautiq_race") return "Race";
  return null;
}

type Props = {
  boatId: string | null;
  initialTrips: TripListRow[];
  total: number;
};

/** The "All trips" list: shows the first batch, then loads more as you scroll near the bottom. */
export function TripList({ boatId, initialTrips, total }: Props) {
  const [trips, setTrips] = useState(initialTrips);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const sentinel = useRef<HTMLDivElement>(null);
  const tripsRef = useRef(trips);
  const loadingRef = useRef(false);
  const firstRender = useRef(true);

  const hasMore = !!boatId && trips.length < total;

  useEffect(() => {
    tripsRef.current = trips;
  }, [trips]);

  async function fetchRange(offset: number, limit: number) {
    const res = await fetch(`/api/trips/list?boatId=${boatId}&offset=${offset}&limit=${limit}`, { cache: "no-store" });
    if (!res.ok) throw new Error(String(res.status));
    const json = (await res.json()) as { trips: TripListRow[] };
    return json.trips;
  }

  async function loadMore() {
    if (!boatId || loadingRef.current) return;
    loadingRef.current = true;
    setLoading(true);
    setFailed(false);
    try {
      const next = await fetchRange(tripsRef.current.length, TRIPS_PAGE_SIZE);
      setTrips((prev) => {
        const seen = new Set(prev.map((t) => t.id));
        return [...prev, ...next.filter((t) => !seen.has(t.id))];
      });
    } catch {
      setFailed(true);
    } finally {
      loadingRef.current = false;
      setLoading(false);
    }
  }

  // After an add, edit or delete the page refreshes with a new first batch.
  // Reload everything already shown so rows further down stay up to date too.
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    const shown = tripsRef.current.length;
    if (!boatId || shown <= initialTrips.length) {
      setTimeout(() => setTrips(initialTrips), 0);
      return;
    }
    let cancelled = false;
    fetchRange(0, Math.min(shown, TRIPS_MAX_BATCH))
      .then((rows) => { if (!cancelled) setTrips(rows); })
      .catch(() => { if (!cancelled) setTrips(initialTrips); });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialTrips]);

  useEffect(() => {
    const el = sentinel.current;
    if (!el || !hasMore || failed) return;
    const io = new IntersectionObserver(
      (entries) => { if (entries.some((e) => e.isIntersecting)) loadMore(); },
      { rootMargin: "600px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasMore, failed, trips.length]);

  return (
    <div className="card overflow-hidden">
      <div className="px-4 py-3" style={{ borderBottom: "1.5px solid #DBE3EA" }}>
        <span style={{ fontSize: 15, fontWeight: 800, color: "var(--color-navy-700)" }}>All trips</span>
        <span style={{ fontSize: 13, color: "var(--color-navy-mute)", marginLeft: 8 }}>{total} total</span>
      </div>

      {trips.length === 0 ? (
        <div className="px-4 py-8 text-center" style={{ fontSize: 14, color: "var(--color-navy-mute)" }}>
          No trips logged yet. Head to the chat to log your first trip.
        </div>
      ) : (
        <ul className="divide-y" style={{ borderColor: "var(--color-border)" }} data-testid="trip-list">
          {trips.map((trip) => {
            const src = sourceLabel(trip.source);
            return (
              <li key={trip.id}>
                <SwipeRow canEdit={!!boatId}>
                  <div className="px-4 py-3 flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div style={{ fontSize: 14, fontWeight: 800, color: "var(--color-navy-700)" }}>
                        {trip.dateLabel}
                      </div>
                      <div className="flex flex-wrap gap-x-3 gap-y-0.5 mt-0.5" style={{ fontSize: 12, color: "var(--color-navy-mute)" }}>
                        {(trip.startTimeLabel || trip.endTimeLabel) && (
                          <span>
                            {trip.startTimeLabel ?? "—"}
                            {trip.endTimeLabel ? ` – ${trip.endTimeLabel}` : ""}
                          </span>
                        )}
                        {trip.engine_hours_delta != null && (
                          <span>{formatHours(trip.engine_hours_delta)} engine</span>
                        )}
                        {trip.fuel_added_litres != null && (
                          <span>{trip.fuel_added_litres}L fuel used</span>
                        )}
                        {trip.distance_nm != null && <span>{Number(trip.distance_nm).toFixed(1)} nm</span>}
                        {trip.race?.elapsed_s != null && (
                          <span>
                            {[trip.race.club, trip.race.course].filter(Boolean).join(" ")} {fmtRaceDuration(trip.race.elapsed_s)}
                            {trip.race.corrected_s != null ? ` (corr. ${fmtRaceDuration(trip.race.corrected_s)})` : ""}
                          </span>
                        )}
                      </div>
                      {((trip.crew && trip.crew.length > 0) || trip.pob != null) && (
                        <div className="mt-0.5" style={{ fontSize: 12, color: "var(--color-navy-mute)" }}>
                          {[
                            trip.pob != null ? `POB ${trip.pob}` : null,
                            trip.crew && trip.crew.length > 0 ? `Crew: ${trip.crew.join(", ")}` : null,
                          ].filter(Boolean).join(" · ")}
                        </div>
                      )}
                      {trip.track && trip.track.length > 1 && (
                        <div className="mt-2"><TrackSketch track={trip.track} height={84} /></div>
                      )}
                      {trip.notes && (
                        <div className="mt-1 line-clamp-2" style={{ fontSize: 12, color: "var(--color-navy-mute)" }}>{trip.notes}</div>
                      )}
                      {trip.photo_urls && trip.photo_urls.length > 0 && (
                        <TripPhotos urls={trip.photo_urls} />
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {src && (
                        <span className="rounded-full px-2 py-0.5" style={{ fontSize: 11, fontWeight: 700, background: "var(--color-cyan-50)", color: "var(--color-ocean-600)" }}>
                          {src}
                        </span>
                      )}
                      {boatId && <EditTripButton
                        tripId={trip.id}
                        boatId={boatId}
                        startedAt={trip.started_at}
                        endedAt={trip.ended_at}
                        engineHoursDelta={trip.engine_hours_delta}
                        fuelAddedLitres={trip.fuel_added_litres}
                        notes={trip.notes}
                        photoUrls={trip.photo_urls ?? []}
                        crew={trip.crew}
                        pob={trip.pob}
                      />}
                      <DeleteTripButton tripId={trip.id} />
                    </div>
                  </div>
                </SwipeRow>
              </li>
            );
          })}
        </ul>
      )}

      {hasMore && (
        <div ref={sentinel} className="px-4 py-4 flex items-center justify-center gap-2" style={{ fontSize: 13, color: "var(--color-navy-mute)", borderTop: "1px solid var(--color-border)" }}>
          {failed ? (
            <button type="button" className="tap-target font-bold" style={{ color: "var(--color-ocean-600)" }} onClick={loadMore}>
              Couldn&apos;t load more trips. Tap to try again
            </button>
          ) : (
            <>
              {loading && <Loader2 size={16} className="animate-spin" aria-hidden />}
              <span>{loading ? "Loading more trips…" : `Showing ${trips.length} of ${total}`}</span>
            </>
          )}
        </div>
      )}
    </div>
  );
}
