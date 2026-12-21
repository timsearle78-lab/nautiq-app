import { redirect } from "next/navigation";
import { unstable_noStore as noStore } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getSelectedBoatId } from "@/lib/selected-boat";
import { getBoatHealth } from "@/lib/components/health";
import { getMissingComponents } from "@/lib/component-suggestions";
import { getPendingDrafts } from "@/lib/maintenance-drafts";
import { getPendingTripDrafts } from "@/lib/trip-drafts";
import { getPendingPurchaseDrafts } from "@/lib/inventory-purchase-drafts";
import ChatInterface from "@/components/chat/chat-interface";

export const dynamic = "force-dynamic";

function normalizeStatus(s: string | null) {
  const v = (s ?? "").toLowerCase();
  if (v === "overdue") return "overdue";
  if (v === "due soon" || v === "due_soon") return "due_soon";
  if (v === "ok") return "ok";
  return "unknown";
}

export default async function ChatPage() {
  noStore();

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [{ data: boats, error: boatsErr }, selectedBoatId] = await Promise.all([
    supabase
      .from("boats")
      .select("id, name, type, propulsion, hull_design, hull_material")
      .order("created_at", { ascending: true }),
    getSelectedBoatId(),
  ]);

  // Fall back to base columns if new spec columns don't exist yet in DB
  const boatList = boatsErr
    ? ((await supabase.from("boats").select("id, name, type").order("created_at", { ascending: true })).data ?? [])
    : (boats ?? []);
  const boat = boatList.find((b) => b.id === selectedBoatId) ?? boatList[0];

  if (!boat) redirect("/onboarding");

  const [engineHoursRes, health, componentsRes, inventoryRes, tripsCountRes, pendingDrafts, pendingTripDrafts, pendingPurchaseDrafts, userSettingsRes, lastTripRes, lastCheckinRes, boatDetailsRes, fuelItemRes, watchItemsRes] = await Promise.all([
    supabase.rpc("get_boat_engine_hours", { p_boat_id: boat.id }),
    getBoatHealth(boat.id),
    supabase.from("components").select("id, name").eq("boat_id", boat.id).order("name"),
    supabase.from("inventory_items").select("id, name, quantity, unit, minimum_quantity, is_critical").eq("boat_id", boat.id).order("name"),
    supabase.from("trips").select("id", { count: "exact", head: true }).eq("boat_id", boat.id),
    getPendingDrafts(),
    getPendingTripDrafts(),
    getPendingPurchaseDrafts(),
    supabase.from("user_settings").select("hide_greeting, hide_whats_new, hide_coming_up").eq("user_id", user.id).single(),
    supabase.from("trips").select("started_at").eq("boat_id", boat.id).not("started_at", "is", null).order("started_at", { ascending: false }).limit(1),
    supabase.from("boat_checkins").select("checked_at").eq("boat_id", boat.id).order("checked_at", { ascending: false }).limit(1),
    supabase.from("boats").select("fuel_tank_litres, fuel_consumption_lph").eq("id", boat.id).single(),
    supabase.from("inventory_items").select("quantity").eq("boat_id", boat.id).eq("is_fuel_source", true).limit(1).maybeSingle(),
    supabase.from("maintenance_watch_items").select("id", { count: "exact", head: true }).eq("boat_id", boat.id).is("resolved_at", null),
  ]);

  const components = (componentsRes.data ?? []) as { id: string; name: string }[];
  const boatWithSpecs = boat as { id: string; name: string; type?: string | null; propulsion?: string | null; hull_material?: string | null };
  const missingSuggestions = getMissingComponents(
    { type: boatWithSpecs.type ?? null, propulsion: boatWithSpecs.propulsion ?? null, hull_material: boatWithSpecs.hull_material ?? null },
    components.map((c) => c.name)
  );
  const inventoryItems = (inventoryRes.data ?? []) as { id: string; name: string; quantity: number; unit: string | null; minimum_quantity: number | null; is_critical: boolean }[];
  const hasTrips = (tripsCountRes.count ?? 0) > 0;
  const hasInventory = inventoryItems.length > 0;

  const engineHours = (engineHoursRes.data as number) ?? 0;
  const userSettings = userSettingsRes.data as { hide_greeting: boolean; hide_whats_new: boolean; hide_coming_up?: boolean } | null;

  // Last activity date: latest of last trip or last check-in
  const lastTripDate = (lastTripRes.data?.[0] as { started_at: string } | undefined)?.started_at?.slice(0, 10) ?? null;
  const lastCheckinDate = (lastCheckinRes.data?.[0] as { checked_at: string } | undefined)?.checked_at?.slice(0, 10) ?? null;
  const lastActivityDate = [lastTripDate, lastCheckinDate].filter(Boolean).sort().reverse()[0] ?? null;
  const hideGreeting = userSettings?.hide_greeting ?? false;
  const hideWhatsNew = userSettings?.hide_whats_new ?? false;
  const showComingUp = !(userSettings?.hide_coming_up ?? false);

  const watchItemCount = watchItemsRes.count ?? 0;
  const hasFuelSource = fuelItemRes.data != null;
  const fuelTankLitres = (boatDetailsRes.data?.fuel_tank_litres as number | null) ?? null;
  const fuelConsumptionLph = (boatDetailsRes.data?.fuel_consumption_lph as number | null) ?? null;
  const hasFuelSetup = !!(fuelTankLitres && fuelConsumptionLph);
  const fuelCurrentLitres = fuelItemRes.data ? Number(fuelItemRes.data.quantity) : null;
  const fuelPct = fuelTankLitres && fuelTankLitres > 0 && fuelCurrentLitres != null
    ? Math.min(1, Math.max(0, fuelCurrentLitres / fuelTankLitres))
    : null;

  const { components: rawHealthComponents, penalties } = health;
  const healthComponents = rawHealthComponents.filter((r) => !r.component_id.startsWith("__"));
  const knownComponents = healthComponents.filter((r) => r.risk_score != null);
  const avgRisk = knownComponents.length > 0
    ? knownComponents.reduce((s, c) => s + (c.risk_score ?? 0), 0) / knownComponents.length
    : 0;
  const healthScore = Math.max(0, Math.round(100 - avgRisk - penalties.inactivity - penalties.inventory - penalties.watchItems));

  const overdueCount = healthComponents.filter((r) => normalizeStatus(r.status) === "overdue").length;
  const dueSoonCount = healthComponents.filter((r) => normalizeStatus(r.status) === "due_soon").length;
  const okCount = healthComponents.filter((r) => normalizeStatus(r.status) === "ok").length;

  // Most urgent first: overdue before due soon, then highest risk score.
  const urgent = healthComponents
    .filter((r) => normalizeStatus(r.status) === "overdue" || normalizeStatus(r.status) === "due_soon")
    .sort((a, b) => {
      const rank = (r: typeof a) => (normalizeStatus(r.status) === "overdue" ? 0 : 1);
      return rank(a) - rank(b) || (b.risk_score ?? 0) - (a.risk_score ?? 0);
    })
    .map((r) => ({ component_id: r.component_id, component_name: r.component_name, system_name: r.system_name, predicted_due_date: null, status: normalizeStatus(r.status) as "overdue" | "due_soon" }));

  return (
    <ChatInterface
      boat={boat}
      engineHours={engineHours}
      watchItemCount={watchItemCount}
      healthScore={healthScore}
      overdueCount={overdueCount}
      dueSoonCount={dueSoonCount}
      okCount={okCount}
      urgentItems={urgent}
      components={components}
      inventoryItems={inventoryItems}
      missingSuggestions={missingSuggestions}
      pendingDrafts={pendingDrafts}
      pendingTripDrafts={pendingTripDrafts}
      initialPurchaseDrafts={pendingPurchaseDrafts}
      hideGreeting={hideGreeting}
      hideWhatsNew={hideWhatsNew}
      showComingUp={showComingUp}
      hasTrips={hasTrips}
      hasInventory={hasInventory}
      hasFuelSource={hasFuelSource}
      hasFuelSetup={hasFuelSetup}
      lastActivityDate={lastActivityDate}
      fuelPct={fuelPct}
    />
  );
}
