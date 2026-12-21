import { createClient } from "@/lib/supabase/server";

/**
 * Data the desktop FirstMate panel needs, which sits in the app frame on every page:
 * the boat, its components and inventory (for the cards FirstMate drafts) and whether
 * the daily summary is hidden. Row-level security limits it to boats the user can see.
 */
export async function GET(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return new Response("Unauthorized", { status: 401 });

  const boatId = new URL(req.url).searchParams.get("boatId");
  if (!boatId) return new Response("boatId required", { status: 400 });

  const [boatRes, componentsRes, inventoryRes, settingsRes] = await Promise.all([
    supabase.from("boats").select("id, name, type").eq("id", boatId).maybeSingle(),
    supabase.from("components").select("id, name").eq("boat_id", boatId).order("name"),
    supabase
      .from("inventory_items")
      .select("id, name, quantity, unit, minimum_quantity, is_critical")
      .eq("boat_id", boatId)
      .order("name"),
    supabase.from("user_settings").select("hide_greeting").eq("user_id", user.id).maybeSingle(),
  ]);

  if (!boatRes.data) return new Response("Not found", { status: 404 });

  return Response.json({
    boat: boatRes.data,
    components: componentsRes.data ?? [],
    inventoryItems: inventoryRes.data ?? [],
    hideGreeting: (settingsRes.data as { hide_greeting?: boolean } | null)?.hide_greeting ?? false,
  });
}
