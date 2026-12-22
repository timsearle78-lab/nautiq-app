import { createClient } from "@/lib/supabase/server";
import { fetchTripPage, TRIPS_MAX_BATCH, TRIPS_PAGE_SIZE } from "@/lib/trips-list";

export const dynamic = "force-dynamic";

/** GET /api/trips/list?boatId=…&offset=30&limit=30 — the next batch of trips for the Trips page. */
export async function GET(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return new Response("Unauthorized", { status: 401 });

  const url = new URL(req.url);
  const boatId = url.searchParams.get("boatId");
  if (!boatId || !/^[0-9a-f-]{36}$/i.test(boatId)) {
    return Response.json({ error: "boatId required" }, { status: 400 });
  }
  const offset = Math.max(0, Math.floor(Number(url.searchParams.get("offset") ?? 0)) || 0);
  const limit = Math.min(
    TRIPS_MAX_BATCH,
    Math.max(1, Math.floor(Number(url.searchParams.get("limit") ?? TRIPS_PAGE_SIZE)) || TRIPS_PAGE_SIZE),
  );

  const trips = await fetchTripPage(supabase, boatId, offset, limit);
  return Response.json({ trips }, { headers: { "Cache-Control": "no-store" } });
}
