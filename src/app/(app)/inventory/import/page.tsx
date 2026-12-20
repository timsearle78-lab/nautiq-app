import Link from "next/link";
import { redirect } from "next/navigation";
import { unstable_noStore as noStore } from "next/cache";
import { ChevronLeft } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getBoatComponents } from "@/lib/inventory/queries";
import { getSelectedBoatId } from "@/lib/selected-boat";
import { getUser, getUserBoats } from "@/lib/supabase/cached-queries";
import { InventoryImport } from "@/components/inventory/inventory-import";

export default async function InventoryImportPage() {
  noStore();
  const [user, boatsData, supabase, selectedBoatId] = await Promise.all([
    getUser(),
    getUserBoats(),
    createClient(),
    getSelectedBoatId(),
  ]);
  if (!user) redirect("/login?next=/inventory/import");

  const boats = (boatsData ?? []) as { id: string; name: string }[];
  if (boats.length === 0) redirect("/inventory");
  const boat = boats.find((b) => b.id === selectedBoatId) ?? boats[0];

  const [components, categoriesRes] = await Promise.all([
    getBoatComponents(boat.id, supabase),
    supabase.from("inventory_items").select("category").eq("boat_id", boat.id).not("category", "is", null),
  ]);
  const categories = [
    ...new Set((categoriesRes.data ?? []).map((r: { category: string | null }) => r.category).filter(Boolean) as string[]),
  ].sort();

  return (
    <main className="space-y-4 pb-24">
      <div className="w-full px-4 pt-5 pb-5" style={{ background: "var(--color-navy-700)" }}>
        <Link href="/inventory" className="inline-flex min-h-11 items-center gap-1 text-sm font-medium" style={{ color: "rgba(255,255,255,0.7)" }}>
          <ChevronLeft size={16} /> Inventory
        </Link>
        <h1 style={{ fontSize: 28, fontWeight: 800, color: "#FFFFFF", lineHeight: 1.1 }}>Import from files</h1>
        <p style={{ fontSize: 13, color: "rgba(255,255,255,0.5)", marginTop: 4 }}>
          Add items to {boat.name}&apos;s inventory from a spreadsheet, document or photo.
        </p>
      </div>
      <div className="px-4">
        <InventoryImport
          userId={user.id}
          boatId={boat.id}
          components={(components ?? []) as { id: string; name: string }[]}
          categories={categories}
        />
      </div>
    </main>
  );
}
