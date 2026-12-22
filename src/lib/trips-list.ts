import type { SupabaseClient } from "@supabase/supabase-js";

/** Trips shown per batch on the Trips page; more load as you scroll. */
export const TRIPS_PAGE_SIZE = 30;
export const TRIPS_MAX_BATCH = 300;

const TRIP_SELECT =
  "id, started_at, ended_at, engine_hours_delta, fuel_added_litres, notes, source, photo_urls, crew, pob, distance_nm, track, race";

export type TripListRow = {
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
  /** Date and times are formatted on the server so the first page and later pages read the same. */
  dateLabel: string;
  startTimeLabel: string | null;
  endTimeLabel: string | null;
};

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

/** One batch of a boat's trips, newest first. RLS limits it to boats the user can access. */
export async function fetchTripPage(
  supabase: SupabaseClient,
  boatId: string,
  offset: number,
  limit: number,
): Promise<TripListRow[]> {
  const { data } = await supabase
    .from("trips")
    .select(TRIP_SELECT)
    .eq("boat_id", boatId)
    .order("started_at", { ascending: false, nullsFirst: false })
    .order("id", { ascending: true })
    .range(offset, offset + limit - 1);

  return ((data ?? []) as Omit<TripListRow, "dateLabel" | "startTimeLabel" | "endTimeLabel">[]).map((t) => ({
    ...t,
    dateLabel: fmtDate(t.started_at),
    startTimeLabel: fmtTime(t.started_at),
    endTimeLabel: fmtTime(t.ended_at),
  }));
}
