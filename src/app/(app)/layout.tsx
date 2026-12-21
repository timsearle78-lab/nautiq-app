export const dynamic = "force-dynamic";

import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import AppHeader from "@/components/nav/app-header";
import BottomNav from "@/components/nav/bottom-nav";
import DesktopSidebar from "@/components/nav/desktop-sidebar";
import DesktopShortcuts from "@/components/nav/desktop-shortcuts";
import ScrollToTop from "@/components/ui/scroll-to-top";
import GlobalActionsMenu from "@/components/nav/global-actions-menu";
import { ImpersonationBanner } from "@/components/admin/impersonation-banner";
import { getSelectedBoatId } from "@/lib/selected-boat";
import { getUser, getUserBoats } from "@/lib/supabase/cached-queries";
import { createClient } from "@/lib/supabase/server";
import { TrialNoticeBar } from "@/components/nav/trial-notice-bar";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  // Start every independent lookup at once so the page waits for one round trip, not several.
  const subscriptionPromise = getUser().then(async (u) => {
    if (!u) return { data: null };
    const { data } = await supabase
      .from("subscriptions")
      .select("plan, trial_ends_at")
      .eq("user_id", u.id)
      .maybeSingle();
    return { data: data as { plan: string; trial_ends_at: string | null } | null };
  });
  const [user, allBoatsData, selectedBoatId, { data: subData }, cookieStore] = await Promise.all([
    getUser(),
    getUserBoats(),
    getSelectedBoatId(),
    subscriptionPromise,
    cookies(),
  ]);

  if (!user) redirect("/login");

  const allBoats = allBoatsData as { id: string; name: string; user_id: string }[];

  // If no accessible boats at all, go to onboarding
  if (allBoats.length === 0) redirect("/onboarding");

  // "boats" for the nav switcher = only owned boats (so BottomNav/switcher still works)
  const boats = allBoats.filter((b) => b.user_id === user.id);

  const boatId =
    allBoats.find((b) => b.id === selectedBoatId)?.id ?? allBoats[0].id;

  const email = user.email ?? "";
  const initials = email.slice(0, 2).toUpperCase();
  const adminEmails = (process.env.ADMIN_EMAILS ?? "").split(",").map((e) => e.trim()).filter(Boolean); // empty if env var not set — no fallback
  const isAdmin = adminEmails.includes(email);

  // Read impersonation cookie server-side
  let impersonationInfo: { adminEmail: string; adminId: string; targetEmail: string; targetId: string } | null = null;
  try {
    const raw = cookieStore.get("__nautiq_impersonating")?.value;
    if (raw) impersonationInfo = JSON.parse(raw);
  } catch { /* ignore */ }

  return (
    // Phones and tablets: header + content + bottom tab bar, max 1040px wide (unchanged).
    // Desktop (lg, 1024px+): navy sidebar on the left and full-width content.
    <div className="app-shell flex h-[100dvh] max-w-[1040px] lg:max-w-none mx-auto" style={{ background: "#F4F7FA" }}>
      <DesktopSidebar userEmail={email} userInitials={initials} isAdmin={isAdmin} boats={allBoats} selectedBoatId={boatId} />
      <div className="flex flex-col flex-1 min-w-0 h-full">
        <div className="contents lg:hidden">
          <AppHeader />
        </div>
        <ImpersonationBanner
          adminEmail={impersonationInfo?.adminEmail}
          targetEmail={impersonationInfo?.targetEmail}
          targetId={impersonationInfo?.targetId}
        />
        <TrialNoticeBar plan={subData?.plan ?? "expired"} trialEndsAt={subData?.trial_ends_at ?? null} />
        <main className="flex-1 overflow-y-auto pb-16 lg:pb-0 w-full">
          <div className="desk-wrap lg:max-w-[1280px] lg:mx-auto lg:px-6 lg:py-4">
            {children}
          </div>
        </main>
      </div>
      <ScrollToTop />
      <GlobalActionsMenu boatId={boatId} />
      <DesktopShortcuts />
      <div className="lg:hidden">
        <BottomNav userEmail={email} userInitials={initials} isAdmin={isAdmin} boats={allBoats} selectedBoatId={boatId} />
      </div>
    </div>
  );
}
