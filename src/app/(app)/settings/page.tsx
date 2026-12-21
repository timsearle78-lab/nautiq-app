import { redirect } from "next/navigation";
import { unstable_noStore as noStore } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { BoatFormSheet } from "@/components/settings/boat-form-sheet";
import { DeleteBoatDialog } from "@/components/settings/delete-boat-dialog";
import SwipeRow from "@/components/ui/swipe-row";
import { NotificationPreferencesForm } from "@/components/settings/notification-preferences-form";
import { ResetPasswordButton } from "@/components/settings/reset-password-button";
import { DeleteAccountDialog } from "@/components/settings/delete-account-dialog";
import { ThemeToggle } from "@/components/settings/theme-toggle";
import { GreetingToggle } from "@/components/settings/greeting-toggle";
import { ComingUpToggle } from "@/components/settings/coming-up-toggle";
import { WhatsNewToggle } from "@/components/settings/whats-new-toggle";
import { SubscriptionSection } from "@/components/settings/subscription-section";

export const dynamic = "force-dynamic";

type NotificationPrefs = {
  email: string;
  health_summary: "none" | "daily" | "weekly";
  health_summary_day: number;
  overdue_alerts: boolean;
  hide_greeting: boolean;
  hide_coming_up?: boolean;
  hide_whats_new: boolean;
  email_unsubscribed: boolean;
};

type BoatRow = { id: string; name: string; type: string | null; image_url: string | null; propulsion: string | null; hull_design: string | null; hull_material: string | null; length_m: number | null; beam_m: number | null; draft_m: number | null; description: string | null; fuel_consumption_lph: number | null; fuel_tank_litres: number | null; engine_hours_initial: number | null; user_id: string };
type SystemRow = { id: string; name: string; boat_id: string };

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ edit?: string }> }) {
  const { edit: editBoatId } = await searchParams;
  noStore();

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [{ data: boatsData, error: boatsErr }, { data: notifPrefsData }, { data: subData }] = await Promise.all([
    supabase
      .from("boats")
      .select("id,name,type,image_url,propulsion,hull_design,hull_material,length_m,beam_m,draft_m,description,fuel_consumption_lph,fuel_tank_litres,engine_hours_initial,user_id")
      .order("created_at", { ascending: true }),
    supabase
      .from("user_settings")
      .select("email, health_summary, health_summary_day, overdue_alerts, hide_greeting, hide_whats_new, hide_coming_up, email_unsubscribed")
      .eq("user_id", user.id)
      .single(),
    supabase
      .from("subscriptions")
      .select("plan, early_adopter, trial_ends_at, current_period_ends_at, stripe_customer_id")
      .eq("user_id", user.id)
      .maybeSingle(),
  ]);

  // image_url column may not exist yet — fall back to query without it
  let boats: BoatRow[];
  if (boatsErr) {
    const { data: fallback } = await supabase.from("boats").select("id,name,type,user_id").order("created_at", { ascending: true });
    boats = ((fallback ?? []) as Pick<BoatRow, "id" | "name" | "type" | "user_id">[]).map((b) => ({ ...b, image_url: null, propulsion: null, hull_design: null, hull_material: null, length_m: null, beam_m: null, draft_m: null, description: null, fuel_consumption_lph: null, fuel_tank_litres: null, engine_hours_initial: null }));
  } else {
    boats = (boatsData ?? []) as BoatRow[];
  }
  const notifPrefs = notifPrefsData as NotificationPrefs | null;

  const boatIds = boats.map((b) => b.id);

  const { data: systemsData } = boatIds.length
    ? await supabase
        .from("systems")
        .select("id,name,boat_id")
        .in("boat_id", boatIds)
        .order("name", { ascending: true })
    : { data: [] };

  const systems = (systemsData ?? []) as SystemRow[];

  const plan = subData?.plan ?? "expired";
  const planLabel: Record<string, string> = {
    free_lifetime: "Free lifetime", trialing: "Free trial",
    active_monthly: "Monthly", active_annual: "Annual",
    expired: "Expired", cancelled: "Cancelled",
  };
  const planStyle: Record<string, React.CSSProperties> = {
    free_lifetime: { background: "#E6F6EC", color: "#0E7A3D", border: "1.5px solid rgba(14,122,61,0.2)" },
    trialing:      { background: "#EFF6FF", color: "#1D4ED8", border: "1.5px solid rgba(29,78,216,0.2)" },
    active_monthly:{ background: "#E6F6EC", color: "#0E7A3D", border: "1.5px solid rgba(14,122,61,0.2)" },
    active_annual: { background: "#E6F6EC", color: "#0E7A3D", border: "1.5px solid rgba(14,122,61,0.2)" },
    expired:       { background: "#FEF2F2", color: "#B91C1C", border: "1.5px solid rgba(185,28,28,0.2)" },
    cancelled:     { background: "#FEF2F2", color: "#B91C1C", border: "1.5px solid rgba(185,28,28,0.2)" },
  };

  const systemsByBoat = new Map<string, SystemRow[]>();
  for (const s of systems) {
    if (!systemsByBoat.has(s.boat_id)) systemsByBoat.set(s.boat_id, []);
    systemsByBoat.get(s.boat_id)!.push(s);
  }

  return (
    <main className="px-4 py-6 space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Settings</h1>
        <p className="mt-1 text-sm text-slate-500">Manage your boats, systems, and account.</p>
      </div>

      {/* Boats */}
      <section className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 bg-slate-50 flex items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-slate-700">Your boats</h2>
          <BoatFormSheet mode="add" />
        </div>

        {boats.length === 0 && (
          <p className="px-4 py-6 text-sm text-slate-400 text-center">No boats yet — add one to get started.</p>
        )}

        {boats.map((boat, i) => {
          const isOwner = boat.user_id === user.id;
          return (
            <div key={boat.id} className={i > 0 ? "border-t border-slate-100" : ""}>
              <SwipeRow canEdit={isOwner} canDelete={isOwner}>
              <div className="px-4 py-2 flex items-center gap-3" style={{ minHeight: 60 }}>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-slate-800 truncate">{boat.name}</p>
                  <p className="text-xs text-slate-400 mt-0.5">{boat.type ?? "No type set"}{!isOwner && " · Co-owner"}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {isOwner && (
                    <BoatFormSheet
                      mode="edit"
                      boatId={boat.id}
                      boatName={boat.name}
                      isOwner={isOwner}
                      imageUrl={boat.image_url}
                      type={boat.type}
                      propulsion={boat.propulsion}
                      hull_design={boat.hull_design}
                      hull_material={boat.hull_material}
                      length_m={boat.length_m}
                      beam_m={boat.beam_m}
                      draft_m={boat.draft_m}
                      description={boat.description}
                      fuel_consumption_lph={boat.fuel_consumption_lph}
                      fuel_tank_litres={boat.fuel_tank_litres}
                      engine_hours_initial={boat.engine_hours_initial}
                      systems={systemsByBoat.get(boat.id) ?? []}
                      initialOpen={editBoatId === boat.id}
                    />
                  )}
                  {isOwner && <DeleteBoatDialog boatId={boat.id} boatName={boat.name} />}
                </div>
              </div>
              </SwipeRow>
            </div>
          );
        })}
      </section>

      {/* Appearance */}
      <section className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 bg-slate-50">
          <span className="text-sm font-semibold text-slate-700">Appearance</span>
        </div>
        <div className="px-4 py-4 space-y-4">
          <ThemeToggle />
          <div className="border-t border-slate-100 pt-4">
            <GreetingToggle initialHidden={notifPrefs?.hide_greeting ?? false} />
          </div>
          <div className="border-t border-slate-100 pt-4">
            <WhatsNewToggle initialHidden={notifPrefs?.hide_whats_new ?? false} />
          </div>
          <div className="border-t border-slate-100 pt-4">
            <ComingUpToggle initialHidden={notifPrefs?.hide_coming_up ?? false} />
          </div>
        </div>
      </section>

      {/* Notifications */}
      <section className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 bg-slate-50">
          <span className="text-sm font-semibold text-slate-700">Notifications</span>
          <p className="mt-0.5 text-xs text-slate-500">Email alerts for boat health and overdue maintenance.</p>
        </div>
        <div className="px-4 py-4">
          <NotificationPreferencesForm prefs={notifPrefs} userEmail={user.email ?? ""} />
        </div>
      </section>

      {/* Subscription */}
      <section className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 bg-slate-50">
          <span className="text-sm font-semibold text-slate-700">Subscription</span>
        </div>
        <div className="px-4 py-4">
          <SubscriptionSection
            plan={subData?.plan ?? "expired"}
            earlyAdopter={subData?.early_adopter ?? false}
            trialEndsAt={subData?.trial_ends_at ?? null}
            currentPeriodEndsAt={subData?.current_period_ends_at ?? null}
            hasStripeCustomer={!!subData?.stripe_customer_id}
          />
        </div>
      </section>

      {/* Account */}
      <section className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 bg-slate-50">
          <span className="text-sm font-semibold text-slate-700">Account</span>
        </div>
        <div className="px-4 py-4 space-y-4">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="text-sm text-slate-500">{user.email}</p>
            <span style={{ fontSize: 11, fontWeight: 700, borderRadius: 99, padding: "2px 8px", ...(planStyle[plan] ?? planStyle.expired) }}>
              {planLabel[plan] ?? plan}
            </span>
          </div>
          <ResetPasswordButton email={user.email ?? ""} />
        </div>
        <div className="px-4 py-4 border-t border-red-100 bg-red-50/40">
          <p className="text-xs font-semibold text-red-700 mb-1">Danger zone</p>
          <p className="text-xs text-red-500 mb-3">Permanently delete your account and all data. This cannot be undone.</p>
          <DeleteAccountDialog />
        </div>
      </section>
    </main>
  );
}
