import Link from "next/link";
import NautiqLogo from "@/components/ui/nautiq-logo";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { stripe } from "@/lib/stripe";
import { redirect } from "next/navigation";

async function fulfillCheckout(sessionId: string) {
  try {
    const session = await stripe.checkout.sessions.retrieve(sessionId, {
      expand: ["subscription"],
    });

    if (session.payment_status !== "paid" || session.mode !== "subscription") return;

    // Use user_id from session metadata (set by us at checkout) — this works even
    // when the browser session cookie doesn't carry over (e.g. preview deployments).
    const userId = session.metadata?.user_id;
    if (!userId) return;

    // Fall back to verifying the authenticated user matches if we have a session
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (user && user.id !== userId) return;

    const stripeSub = session.subscription as import("stripe").default.Subscription;
    if (!stripeSub) return;

    const item = stripeSub.items?.data?.[0];
    const interval = item?.price?.recurring?.interval;
    const plan = interval === "year" ? "active_annual" : "active_monthly";

    const itemWithPeriod = item as (typeof item & { current_period_end?: number }) | undefined;
    const periodEndTs = itemWithPeriod?.current_period_end
      ?? (stripeSub as unknown as { current_period_end?: number }).current_period_end;
    const periodEnd = periodEndTs
      ? new Date(periodEndTs * 1000).toISOString()
      : new Date().toISOString();

    // Use service client so the update works regardless of auth cookie state
    const serviceClient = createServiceClient();
    await serviceClient
      .from("subscriptions")
      .update({
        plan,
        stripe_customer_id: session.customer as string,
        stripe_subscription_id: stripeSub.id,
        current_period_ends_at: periodEnd,
        trial_ends_at: null,
      })
      .eq("user_id", userId);
  } catch {
    // Best-effort — webhook will handle it if this fails
  }
}

export default async function SubscribeSuccessPage({
  searchParams,
}: {
  searchParams: Promise<{ session_id?: string }>;
}) {
  const { session_id } = await searchParams;
  if (!session_id) redirect("/");

  // Eagerly fulfil the subscription so the user doesn't have to wait for the webhook
  await fulfillCheckout(session_id);

  return (
    <main className="min-h-screen flex flex-col" style={{ background: "#EEF1F5" }}>
      <header className="h-14 flex items-center justify-center shrink-0" style={{ background: "#0B2942" }}>
        <NautiqLogo size={36} variant="horizontal" dark />
      </header>

      <div className="flex-1 flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-sm text-center space-y-5">
          <div className="space-y-2">
            <h1 style={{ fontSize: 24, fontWeight: 700, color: "#0B2942", letterSpacing: "-0.02em" }}>
              You&apos;re all set!
            </h1>
            <p style={{ fontSize: 14, color: "#64748B", lineHeight: 1.6 }}>
              Welcome aboard. Your NautIQ subscription is now active — start logging trips and tracking your boat.
            </p>
          </div>

          <Link
            href="/"
            className="inline-block w-full rounded-xl btn-primary px-4 py-3 text-sm font-semibold text-white text-center"
          >
            Go to my boat
          </Link>
        </div>
      </div>
    </main>
  );
}
