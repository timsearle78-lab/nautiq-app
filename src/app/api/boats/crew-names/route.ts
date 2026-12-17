import { createClient } from "@/lib/supabase/server";

/** Crew names used on this boat's earlier trips, most frequent first. */
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const boatId = searchParams.get("boatId");
  if (!boatId) return Response.json({ error: "boatId required" }, { status: 400 });

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return new Response("Unauthorized", { status: 401 });

  const { data, error } = await supabase
    .from("trips")
    .select("crew")
    .eq("boat_id", boatId)
    .order("started_at", { ascending: false })
    .limit(500);
  if (error) return Response.json({ error: error.message }, { status: 500 });

  const counts = new Map<string, { name: string; n: number }>();
  for (const row of data ?? []) {
    for (const raw of (row.crew as string[] | null) ?? []) {
      const name = String(raw).trim();
      if (!name) continue;
      const key = name.toLowerCase();
      const entry = counts.get(key);
      if (entry) entry.n++;
      else counts.set(key, { name, n: 1 });
    }
  }
  const names = [...counts.values()]
    .sort((a, b) => b.n - a.n || a.name.localeCompare(b.name))
    .map((e) => e.name);
  return Response.json({ names });
}
