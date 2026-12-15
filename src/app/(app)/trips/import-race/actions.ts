"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { recordAudit } from "@/lib/audit";
import { raceImportSchema } from "@/lib/race-import";

export type SaveRaceResult = { ok: true; id: string } | { ok: false; error: string };

/** Save a race sent from NautIQ-Race as a trip on the chosen boat. */
export async function saveRaceTrip(input: {
  race: unknown;
  boatId: string;
  crew: string[];
  engineHours: number | null;
  notes: string;
}): Promise<SaveRaceResult> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "You must be signed in." };

  const parsed = raceImportSchema.safeParse(input.race);
  if (!parsed.success) return { ok: false, error: "The race data from the app isn't valid." };
  const r = parsed.data;
  if (input.engineHours != null && (!Number.isFinite(input.engineHours) || input.engineHours < 0)) {
    return { ok: false, error: "Engine hours must be zero or more." };
  }

  // RLS only returns boats the user owns or crews on.
  const { data: boat } = await supabase.from("boats").select("id").eq("id", input.boatId).maybeSingle();
  if (!boat) return { ok: false, error: "Boat not found." };

  // Sending the same race twice shouldn't log it twice.
  const { data: existing } = await supabase
    .from("trips")
    .select("id")
    .eq("boat_id", boat.id)
    .eq("source", "nautiq_race")
    .eq("started_at", r.start)
    .limit(1);
  if (existing && existing.length > 0) return { ok: false, error: "This race is already in your trips." };

  const crew = input.crew.map((c) => c.trim()).filter(Boolean).slice(0, 20);
  const first = r.track[0];
  const last = r.track[r.track.length - 1];
  const { track, crew: _sentCrew, ...result } = r;
  void _sentCrew;

  const { data: inserted, error } = await supabase
    .from("trips")
    .insert({
      boat_id: boat.id,
      user_id: user.id,
      started_at: r.start,
      ended_at: r.finish,
      engine_hours_delta: input.engineHours,
      notes: input.notes.trim() || null,
      source: "nautiq_race",
      start_latitude: first?.[0] ?? null,
      start_longitude: first?.[1] ?? null,
      end_latitude: last?.[0] ?? null,
      end_longitude: last?.[1] ?? null,
      crew,
      distance_nm: Math.round(r.distance_nm * 100) / 100,
      track: track.length > 1 ? track : null,
      race: result,
    })
    .select("id")
    .single();

  if (error) return { ok: false, error: error.message };

  recordAudit({ userId: user.id, boatId: boat.id, action: "trip.created", entityType: "trip", entityId: inserted.id, metadata: { source: "nautiq_race" } });
  revalidatePath("/trips");
  revalidatePath("/chat");
  return { ok: true, id: inserted.id };
}
