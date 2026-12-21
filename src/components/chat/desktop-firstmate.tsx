"use client";

import { useEffect, useState } from "react";
import { useIsDesktop } from "@/hooks/use-is-desktop";
import ChatInterface from "@/components/chat/chat-interface";

type Context = {
  boat: { id: string; name: string; type?: string };
  components: { id: string; name: string }[];
  inventoryItems: { id: string; name: string; quantity: number; unit: string | null; minimum_quantity: number | null; is_critical: boolean }[];
  hideGreeting: boolean;
};

/**
 * NautIQ FirstMate as a column on the right of every desktop page. It lives in the
 * app layout, so the conversation carries on as you move between pages.
 * Phones and small screens never render it (they keep FirstMate on Home).
 */
export default function DesktopFirstMate({ boatId }: { boatId: string }) {
  const isDesktop = useIsDesktop();
  const [ctx, setCtx] = useState<Context | null>(null);

  useEffect(() => {
    if (!isDesktop) return;
    let cancelled = false;
    fetch(`/api/firstmate/context?boatId=${encodeURIComponent(boatId)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (!cancelled && d) setCtx(d as Context); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [boatId, isDesktop]);

  if (!isDesktop) return null;
  if (!ctx || ctx.boat.id !== boatId) {
    return <div className="h-full rounded-[18px] bg-white" style={{ border: "1.5px solid #DBE3EA" }} aria-busy="true" />;
  }

  return (
    <ChatInterface
      key={ctx.boat.id}
      mode="panel"
      boat={ctx.boat}
      components={ctx.components}
      inventoryItems={ctx.inventoryItems}
      hideGreeting={ctx.hideGreeting}
      engineHours={0}
      watchItemCount={0}
      healthScore={0}
      overdueCount={0}
      dueSoonCount={0}
      okCount={0}
      urgentItems={[]}
      missingSuggestions={[]}
      pendingDrafts={[]}
      pendingTripDrafts={[]}
      initialPurchaseDrafts={[]}
      hideWhatsNew
      hasTrips
      hasInventory
      hasFuelSource
      hasFuelSetup
      lastActivityDate={null}
    />
  );
}
