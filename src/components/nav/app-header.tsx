import { createClient } from "@/lib/supabase/server";
import { getSelectedBoatId } from "@/lib/selected-boat";
import ChatMenuTrigger from "./chat-menu-trigger";
import NautiqLogo from "@/components/ui/nautiq-logo";

export default async function AppHeader() {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return null;

    const { data: boats } = await supabase
      .from("boats")
      .select("id, name, image_url")
      .order("created_at", { ascending: true });

    if (!boats || boats.length === 0) return null;

    const selectedId = await getSelectedBoatId();
    const activeBoat = boats.find((b) => b.id === selectedId) ?? boats[0];

    return (
      <header className="h-14 shrink-0 z-30" style={{ background: "var(--color-navy-700)" }}>
        <div
          className="h-full mx-auto w-full max-w-[1040px]"
          style={{ display: "flex", alignItems: "center", justifyContent: "space-between", paddingInline: "4px", position: "relative" }}
        >
          <ChatMenuTrigger />
          <NautiqLogo size={14} className="absolute left-1/2 -translate-x-1/2" />
          <span style={{ display: "flex", alignItems: "center", gap: 8, paddingRight: 16, overflow: "hidden" }}>
            <span style={{ fontSize: 13, fontWeight: 600, color: "rgba(255,255,255,0.6)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {activeBoat.name}
            </span>
            {activeBoat.image_url && (
              <span style={{ flexShrink: 0, width: 30, height: 30, borderRadius: "50%", overflow: "hidden", border: "2px solid rgba(255,255,255,0.2)" }}>
                <img src={activeBoat.image_url} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
              </span>
            )}
          </span>
        </div>
      </header>
    );
  } catch {
    return (
      <header className="h-14 shrink-0 z-30" style={{ background: "var(--color-navy-700)" }}>
        <div
          className="h-full mx-auto w-full max-w-[1040px]"
          style={{ display: "flex", alignItems: "center", paddingInline: "4px" }}
        >
          <ChatMenuTrigger />
        </div>
      </header>
    );
  }
}
