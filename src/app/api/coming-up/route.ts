import { createClient } from "@/lib/supabase/server";
import { getBoatHealth } from "@/lib/components/health";
import { buildComingUp, addDays, WINDOW_DAYS, type ComingUpSource } from "@/lib/coming-up";

const ISO = /^\d{4}-\d{2}-\d{2}$/;

/**
 * GET /api/coming-up?boatId=&today=YYYY-MM-DD&window=0
 * One six-month window of the Home "Coming up" timeline. `today` is the
 * browser's local date so NZ users see the right day. Row-level security
 * limits it to boats the user can see.
 */
export async function GET(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return new Response("Unauthorized", { status: 401 });

  const params = new URL(req.url).searchParams;
  const boatId = params.get("boatId");
  if (!boatId) return new Response("boatId required", { status: 400 });
  const todayParam = params.get("today") ?? "";
  const today = ISO.test(todayParam) ? todayParam : new Date().toISOString().slice(0, 10);
  const win = Math.min(7, Math.max(0, Number.parseInt(params.get("window") ?? "0", 10) || 0));
  const from = addDays(today, win * WINDOW_DAYS);
  const to = addDays(today, (win + 1) * WINDOW_DAYS);

  const [health, inventoryRes, watchRes] = await Promise.all([
    getBoatHealth(boatId, supabase),
    supabase
      .from("inventory_items")
      .select("id, name, quantity, unit, minimum_quantity, is_critical, expiry_date, component_id")
      .eq("boat_id", boatId),
    win === 0
      ? supabase
          .from("maintenance_watch_items")
          .select("id, title, target_period, components(name)")
          .eq("boat_id", boatId)
          .is("resolved_at", null)
      : Promise.resolve({ data: [] }),
  ]);

  const src: ComingUpSource = {
    components: health.components.filter((c) => !c.component_id.startsWith("__")),
    inventory: (inventoryRes.data ?? []) as ComingUpSource["inventory"],
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    watch: ((watchRes.data ?? []) as any[]).map((w) => ({
      id: w.id,
      title: w.title,
      target_period: w.target_period ?? null,
      component_name: (Array.isArray(w.components) ? w.components[0]?.name : w.components?.name) ?? null,
    })),
  };

  const { items, overdue } = buildComingUp(src, today, from, to);
  return Response.json({ from, to, items, overdue });
}
