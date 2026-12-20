import { redirect } from "next/navigation";
import { unstable_noStore as noStore } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getSelectedBoatId } from "@/lib/selected-boat";
import { getUser, getUserBoats } from "@/lib/supabase/cached-queries";
import { AddTripButton } from "@/components/trips/add-trip-button";
import { EngineHoursChart } from "@/components/trips/engine-hours-chart";
import { DeleteTripButton } from "@/components/trips/delete-trip-button";
import { EditTripButton } from "@/components/trips/edit-trip-button";
import { TripPhotos } from "@/components/trips/trip-photos";
import { TrackSketch } from "@/components/trips/track-sketch";
import SwipeRow from "@/components/ui/swipe-row";
import { fmtRaceDuration } from "@/lib/race-import";
import { formatHours } from "@/lib/format-hours";


export const dynamic = "force-dynamic";

type TripRow = {
  id: string;
  started_at: string | null;
  ended_at: string | null;
  engine_hours_delta: number | null;
  fuel_added_litres: number | null;
  notes: string | null;
  source: string | null;
  photo_urls: string[] | null;
  crew: string[] | null;
  pob: number | null;
  distance_nm: number | null;
  track: [number, number][] | null;
  race: { club?: string; course?: string | null; elapsed_s?: number; corrected_s?: number | null } | null;
};

function startOf(unit: "week" | "month" | "year"): Date {
  const d = new Date();
  if (unit === "year") {
    return new Date(d.getFullYear(), 0, 1, 0, 0, 0, 0);
  }
  if (unit === "month") {
    return new Date(d.getFullYear(), d.getMonth(), 1, 0, 0, 0, 0);
  }
  // week: Monday
  const day = d.getDay(); // 0=Sun
  const diff = (day === 0 ? -6 : 1 - day);
  const monday = new Date(d.getFullYear(), d.getMonth(), d.getDate() + diff, 0, 0, 0, 0);
  return monday;
}

function sumEngineHours(trips: TripRow[], since: Date) {
  return trips
    .filter((t) => t.started_at && new Date(t.started_at) >= since)
    .reduce((s, t) => s + (t.engine_hours_delta ?? 0), 0);
}

function sumDurationHours(trips: TripRow[], since: Date) {
  return trips
    .filter((t) => t.started_at && new Date(t.started_at) >= since && t.ended_at)
    .reduce((s, t) => {
      const ms = new Date(t.ended_at!).getTime() - new Date(t.started_at!).getTime();
      return s + ms / 3_600_000;
    }, 0);
}

function countTrips(trips: TripRow[], since: Date) {
  return trips.filter((t) => t.started_at && new Date(t.started_at) >= since).length;
}

function fmtHours(h: number) {
  return formatHours(h);
}

function fmtDate(iso: string | null) {
  if (!iso) return "—";
  const d = new Date(iso);
  return d.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

function fmtTime(iso: string | null) {
  if (!iso) return null;
  // Date-only or midnight entries have no time component — don't show a time
  if (/T00:00:00/.test(iso) || !/T\d{2}:\d{2}/.test(iso)) return null;
  const d = new Date(iso);
  return d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
}

function sourceLabel(source: string | null) {
  if (source === "ai_quick_log") return "AI";
  if (source === "manual") return "Manual";
  if (source === "email") return "Email";
  if (source === "nautiq_race") return "Race";
  return null;
}

type StatCardProps = { label: string; week: string; month: string; year: string };
function StatCard({ label, week, month, year }: StatCardProps) {
  return (
    <div className="card p-4">
      <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.08em", color: "var(--color-navy-mute)", textTransform: "uppercase", marginBottom: 12 }}>{label}</div>
      <div className="grid grid-cols-3 gap-2 text-center">
        <div>
          <div style={{ fontSize: 20, fontWeight: 800, color: "var(--color-navy-700)" }}>{week}</div>
          <div style={{ fontSize: 11, color: "var(--color-navy-mute)", marginTop: 2 }}>This week</div>
        </div>
        <div style={{ borderLeft: "1.5px solid #DBE3EA", borderRight: "1.5px solid #DBE3EA" }}>
          <div style={{ fontSize: 20, fontWeight: 800, color: "var(--color-navy-700)" }}>{month}</div>
          <div style={{ fontSize: 11, color: "var(--color-navy-mute)", marginTop: 2 }}>This month</div>
        </div>
        <div>
          <div style={{ fontSize: 20, fontWeight: 800, color: "var(--color-navy-700)" }}>{year}</div>
          <div style={{ fontSize: 11, color: "var(--color-navy-mute)", marginTop: 2 }}>This year</div>
        </div>
      </div>
    </div>
  );
}

export default async function TripsPage() {
  noStore();

  const [user, boatsData, boatId, supabase] = await Promise.all([
    getUser(),
    getUserBoats(),
    getSelectedBoatId(),
    createClient(),
  ]);

  if (!user) redirect("/login");

  const boats = boatsData as { id: string; name: string }[];
  const boat = boats.find((b) => b.id === boatId) ?? boats[0] ?? null;

  let trips: TripRow[] = [];
  if (boat) {
    const { data } = await supabase
      .from("trips")
      .select("id, started_at, ended_at, engine_hours_delta, fuel_added_litres, notes, source, photo_urls, crew, pob, distance_nm, track, race")
      .eq("boat_id", boat.id)
      .order("started_at", { ascending: false, nullsFirst: false })
      .limit(500);
    trips = (data ?? []) as TripRow[];
  }

  // Build 12-month engine-hours chart data
  const now = new Date();
  const chartBars = Array.from({ length: 12 }, (_, i) => {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11 + i, 1));
    const y = d.getUTCFullYear();
    const m = d.getUTCMonth();
    const hours = trips
      .filter((t) => {
        if (!t.started_at || t.engine_hours_delta == null) return false;
        const td = new Date(t.started_at);
        return td.getUTCFullYear() === y && td.getUTCMonth() === m;
      })
      .reduce((s, t) => s + (t.engine_hours_delta ?? 0), 0);
    return {
      label: d.toLocaleDateString(undefined, { month: "short" }),
      hours: Math.round(hours * 10) / 10,
      isCurrent: y === now.getUTCFullYear() && m === now.getUTCMonth(),
    };
  });

  const weekStart = startOf("week");
  const monthStart = startOf("month");
  const yearStart = startOf("year");

  const engineHours = {
    week: fmtHours(sumEngineHours(trips, weekStart)),
    month: fmtHours(sumEngineHours(trips, monthStart)),
    year: fmtHours(sumEngineHours(trips, yearStart)),
  };

  const timeOnWater = {
    week: fmtHours(sumDurationHours(trips, weekStart)),
    month: fmtHours(sumDurationHours(trips, monthStart)),
    year: fmtHours(sumDurationHours(trips, yearStart)),
  };

  const tripCount = {
    week: String(countTrips(trips, weekStart)),
    month: String(countTrips(trips, monthStart)),
    year: String(countTrips(trips, yearStart)),
  };

  return (
    <main className="space-y-5">
      {/* Navy page hero */}
      <div className="w-full px-4 pt-5 pb-5" style={{ background: "var(--color-navy-700)" }}>
        <div className="flex items-center justify-between gap-3">
          <div>
            <h1 style={{ fontSize: 28, fontWeight: 800, color: "#FFFFFF", lineHeight: 1.1 }}>Trips</h1>
            {boat && <p style={{ fontSize: 13, color: "rgba(255,255,255,0.5)", marginTop: 4 }}>{boat.name} · {trips.length} total</p>}
          </div>
          {boat && <AddTripButton boatId={boat.id} />}
        </div>
      </div>

      <div className="px-4 space-y-4">
        {/* Engine hours chart */}
        <EngineHoursChart bars={chartBars} />

        {/* Stats */}
        <div className="space-y-3">
          <StatCard
            label="Engine hours"
            week={engineHours.week}
            month={engineHours.month}
            year={engineHours.year}
          />
          <StatCard
            label="Time on water"
            week={timeOnWater.week}
            month={timeOnWater.month}
            year={timeOnWater.year}
          />
          <StatCard
            label="Trips logged"
            week={tripCount.week}
            month={tripCount.month}
            year={tripCount.year}
          />
        </div>

        {/* Trip list */}
        <div className="card overflow-hidden">
          <div className="px-4 py-3" style={{ borderBottom: "1.5px solid #DBE3EA" }}>
            <span style={{ fontSize: 15, fontWeight: 800, color: "var(--color-navy-700)" }}>All trips</span>
            <span style={{ fontSize: 13, color: "var(--color-navy-mute)", marginLeft: 8 }}>{trips.length} total</span>
          </div>

          {trips.length === 0 ? (
            <div className="px-4 py-8 text-center" style={{ fontSize: 14, color: "var(--color-navy-mute)" }}>
              No trips logged yet. Head to the chat to log your first trip.
            </div>
          ) : (
            <ul className="divide-y" style={{ borderColor: "var(--color-border)" }}>
              {trips.map((trip) => {
                const startTime = fmtTime(trip.started_at);
                const endTime = fmtTime(trip.ended_at);
                const src = sourceLabel(trip.source);
                return (
                  <li key={trip.id}>
                    <SwipeRow canEdit={!!boat}>
                    <div className="px-4 py-3 flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div style={{ fontSize: 14, fontWeight: 800, color: "var(--color-navy-700)" }}>
                          {fmtDate(trip.started_at)}
                        </div>
                        <div className="flex flex-wrap gap-x-3 gap-y-0.5 mt-0.5" style={{ fontSize: 12, color: "var(--color-navy-mute)" }}>
                          {(startTime || endTime) && (
                            <span>
                              {startTime ?? "—"}
                              {endTime ? ` – ${endTime}` : ""}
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
                        {boat && <EditTripButton
                          tripId={trip.id}
                          boatId={boat.id}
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
        </div>
      </div>
    </main>
  );
}
