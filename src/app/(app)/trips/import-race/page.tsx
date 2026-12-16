import { redirect } from "next/navigation";
import { getSelectedBoatId } from "@/lib/selected-boat";
import { getUser, getUserBoats } from "@/lib/supabase/cached-queries";
import { RaceImportForm } from "@/components/trips/race-import-form";

export const dynamic = "force-dynamic";

/** Where NautIQ-Race sends a finished race to be saved as a trip. */
export default async function ImportRacePage() {
  const [user, boatsData, selectedId] = await Promise.all([getUser(), getUserBoats(), getSelectedBoatId()]);
  if (!user) redirect("/login?next=/trips/import-race");
  const boats = (boatsData as { id: string; name: string }[]).map((b) => ({ id: b.id, name: b.name }));

  return (
    <main className="space-y-5">
      <div className="w-full px-4 pt-5 pb-5" style={{ background: "var(--color-navy-700)" }}>
        <h1 style={{ fontSize: 28, fontWeight: 800, color: "#FFFFFF", lineHeight: 1.1 }}>Log race</h1>
        <p style={{ fontSize: 13, color: "rgba(255,255,255,0.5)", marginTop: 4 }}>From NautIQ-Race</p>
      </div>
      <div className="px-4">
        <RaceImportForm boats={boats} selectedBoatId={selectedId ?? null} />
      </div>
    </main>
  );
}
