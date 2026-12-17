import Link from "next/link";
import SwipeRow from "@/components/ui/swipe-row";
import { EditRowButton } from "@/components/ui/row-actions";
import { redirect } from "next/navigation";
import { unstable_noStore as noStore } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getSelectedBoatId } from "@/lib/selected-boat";
import { getUser, getUserBoats } from "@/lib/supabase/cached-queries";
import { getBoatHealth } from "@/lib/components/health";
import { AddComponentSheet } from "@/components/components/add-component-sheet";
import { formatDate } from "@/lib/format-date";
import { type StatusFilter, normalizeStatus } from "@/lib/component-status";
import WatchList from "@/components/maintenance/watch-list";
import type { WatchItem } from "@/components/maintenance/watch-item-card";
import { formatHours } from "@/lib/format-hours";

export const dynamic = "force-dynamic";

type MaintenancePageProps = {
  searchParams: Promise<{ boat?: string; horizon?: string }>;
};

type BoatRow = {
  id: string;
  name: string;
  type: string | null;
  created_at: string;
};

type HealthRow = {
  component_id: string;
  component_name: string;
  system_name: string | null;
  risk_score: number | null;
  status: string | null;
  hours_since_service: number | null;
  hours_until_due: number | null;
  months_until_due: number | null;
  predicted_due_date: string | null;
};

type TimelineRow = {
  component_id: string;
  component_name: string;
  system_name: string | null;
  hours_since_service: number | null;
  hours_until_due: number | null;
  predicted_due_date: string | null;
  status: "overdue" | "due_soon" | "planned" | "later" | "unknown";
  risk_score: number | null;
};

const HORIZONS = [30, 90, 180] as const;

function timelineStatusLabel(status: TimelineRow["status"]) {
  switch (status) {
    case "overdue":
      return "Overdue";
    case "due_soon":
      return "Due soon";
    case "planned":
      return "Planned";
    case "later":
      return "Later";
    default:
      return "Unknown";
  }
}

function timelineStatusStyle(status: TimelineRow["status"]): React.CSSProperties {
  switch (status) {
    case "overdue":
      return { background: "var(--color-status-critical-fg)", color: "#FFFFFF", border: "1.5px solid #E0342A" };
    case "due_soon":
      return { background: "var(--color-status-warning-fg)", color: "var(--color-amber-ink)", border: "1.5px solid #D9A300" };
    case "planned":
      return { background: "var(--color-ocean-600)", color: "#FFFFFF", border: "1.5px solid #0B7EB8" };
    default:
      return { background: "var(--color-app-bg)", color: "var(--color-navy-mute)", border: "1.5px solid #DBE3EA" };
  }
}

function statusRank(status: string | null) {
  switch (normalizeStatus(status)) {
    case "overdue":
      return 0;
    case "due_soon":
      return 1;
    case "ok":
      return 2;
    default:
      return 3;
  }
}

function parseHorizon(value: string | undefined) {
  const parsed = Number(value);
  if (parsed === 30 || parsed === 90 || parsed === 180) return parsed;
  return 90;
}


export default async function MaintenancePage({
  searchParams,
}: MaintenancePageProps) {
  noStore();

  const params = await searchParams;
  const selectedHorizon = parseHorizon(params.horizon);

  const [user, boatsData, supabase, selectedBoatId] = await Promise.all([
    getUser(),
    getUserBoats(),
    createClient(),
    getSelectedBoatId(),
  ]);

  if (!user) redirect("/login?next=/maintenance");

  const boats = boatsData as BoatRow[];

  if (boats.length === 0) {
    redirect("/onboarding");
  }
  const boat = boats.find((b) => b.id === selectedBoatId) ?? boats[0];

  const [allHealthRaw, { data: maintenanceSystemsData }, { data: watchItemsRaw }] = await Promise.all([
    getBoatHealth(boat.id, supabase),
    supabase.from("systems").select("id,name").eq("boat_id", boat.id).order("name"),
    supabase
      .from("maintenance_watch_items")
      .select("id,title,notes,photo_urls,component_id,components(name),created_at,target_period")
      .eq("boat_id", boat.id)
      .is("resolved_at", null)
      .order("created_at", { ascending: false }),
  ]);

  const maintenanceSystems = (maintenanceSystemsData ?? []) as { id: string; name: string }[];

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const watchItems: WatchItem[] = (watchItemsRaw ?? []).map((r: any) => ({
    id: r.id,
    title: r.title,
    notes: r.notes ?? null,
    photo_urls: r.photo_urls ?? null,
    component_id: r.component_id ?? null,
    component_name: r.components?.name ?? null,
    created_at: r.created_at,
    target_period: r.target_period ?? null,
  }));

  const allHealth = (allHealthRaw.components as HealthRow[]).filter((r) => !r.component_id.startsWith("__")).sort((a, b) => {
    const statusCompare = statusRank(a.status) - statusRank(b.status);
    if (statusCompare !== 0) return statusCompare;
    return Number(b.risk_score ?? 0) - Number(a.risk_score ?? 0);
  });

  const maintenanceComponentOptions = allHealth.map((r) => ({ id: r.component_id, name: r.component_name }));

  const horizonDate = new Date();
  horizonDate.setDate(horizonDate.getDate() + selectedHorizon);
  const horizonStr = horizonDate.toISOString().slice(0, 10);
  function toTimelineStatus(row: HealthRow): TimelineRow["status"] {
    const s = normalizeStatus(row.status);
    if (s === "overdue") return "overdue";
    if (s === "due_soon") return "due_soon";
    if (s === "unknown") return "unknown";
    // "ok" — check if predicted_due_date falls within the horizon
    if (row.predicted_due_date && row.predicted_due_date <= horizonStr) return "planned";
    return "later";
  }

  const timeline: TimelineRow[] = allHealth
    .map((row) => ({
      component_id: row.component_id,
      component_name: row.component_name,
      system_name: row.system_name,
      hours_since_service: row.hours_since_service,
      hours_until_due: row.hours_until_due,
      predicted_due_date: row.predicted_due_date,
      status: toTimelineStatus(row),
      risk_score: row.risk_score,
    }))
    .filter((row) => row.status !== "later");

  const overdueCount = allHealth.filter(
    (row) => normalizeStatus(row.status) === "overdue"
  ).length;

  const dueSoonCount = allHealth.filter(
    (row) => normalizeStatus(row.status) === "due_soon"
  ).length;

  const okCount = allHealth.filter(
    (row) => normalizeStatus(row.status) === "ok"
  ).length;

  const unknownCount = allHealth.filter(
    (row) => normalizeStatus(row.status) === "unknown"
  ).length;

  const timelineOverdue = timeline.filter((row) => row.status === "overdue");
  const timelineDueSoon = timeline.filter((row) => row.status === "due_soon");
  const timelinePlanned = timeline.filter((row) => row.status === "planned");
  const timelineUnknown = timeline.filter((row) => row.status === "unknown");

  const timelinePreview = [
    ...timelineOverdue,
    ...timelineDueSoon,
    ...timelinePlanned,
  ].slice(0, 6);

  return (
    <main className="space-y-5">
      {/* Navy page hero */}
      <section className="w-full px-4 pt-5 pb-5" style={{ background: "var(--color-navy-700)" }}>
        <div className="flex items-center justify-between gap-3">
          <div>
            <h1 style={{ fontSize: 28, fontWeight: 800, color: "#FFFFFF", lineHeight: 1.1 }}>Maintenance</h1>
            <p style={{ fontSize: 13, color: "rgba(255,255,255,0.5)", marginTop: 4 }}>
              What is overdue, due soon, and healthy across your boat.
            </p>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            <Link
              href="/components"
              className="inline-flex items-center px-3 py-2"
              style={{ background: "rgba(255,255,255,0.1)", border: "1px solid rgba(255,255,255,0.15)", borderRadius: 10, fontSize: 13, fontWeight: 700, color: "rgba(255,255,255,0.8)" }}
            >
              All
            </Link>
            <AddComponentSheet boatId={boat.id} systems={maintenanceSystems} boatType={boat.type ?? undefined} />
          </div>
        </div>
      </section>
      <div className="px-4 space-y-5">

      <section className="grid gap-3 grid-cols-2 md:grid-cols-4">
        <div className="rounded-[18px] p-4 flex flex-col gap-1" style={{ background: "var(--color-app-bg)", border: "1.5px solid #DBE3EA" }}>
          <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.08em", color: "var(--color-navy-700)", opacity: 0.5 }}>TOTAL</div>
          <div style={{ fontSize: 28, fontWeight: 800, color: "var(--color-navy-700)", lineHeight: 1, fontVariantNumeric: "tabular-nums" }}>{allHealth.length}</div>
        </div>

        <div className="rounded-[18px] p-4 flex flex-col gap-1" style={{ background: overdueCount > 0 ? "var(--color-status-critical-fg)" : "var(--color-app-bg)", border: `1.5px solid ${overdueCount > 0 ? "var(--color-status-critical-fg)" : "var(--color-border)"}` }}>
          <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.08em", color: overdueCount > 0 ? "rgba(255,255,255,0.75)" : "var(--color-navy-mute)" }}>OVERDUE</div>
          <div style={{ fontSize: 28, fontWeight: 800, color: overdueCount > 0 ? "#FFFFFF" : "var(--color-navy-700)", lineHeight: 1, fontVariantNumeric: "tabular-nums" }}>{overdueCount}</div>
        </div>

        <div className="rounded-[18px] p-4 flex flex-col gap-1" style={{ background: dueSoonCount > 0 ? "var(--color-status-warning-fg)" : "var(--color-app-bg)", border: `1.5px solid ${dueSoonCount > 0 ? "var(--color-status-warning-fg)" : "var(--color-border)"}` }}>
          <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.08em", color: dueSoonCount > 0 ? "rgba(61,42,0,0.65)" : "var(--color-navy-mute)" }}>DUE SOON</div>
          <div style={{ fontSize: 28, fontWeight: 800, color: dueSoonCount > 0 ? "var(--color-amber-ink)" : "var(--color-navy-700)", lineHeight: 1, fontVariantNumeric: "tabular-nums" }}>{dueSoonCount}</div>
        </div>

        <div className="rounded-[18px] p-4 flex flex-col gap-1" style={{ background: okCount > 0 ? "var(--color-status-healthy-fg)" : "var(--color-app-bg)", border: `1.5px solid ${okCount > 0 ? "var(--color-status-healthy-fg)" : "var(--color-border)"}` }}>
          <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.08em", color: okCount > 0 ? "rgba(255,255,255,0.75)" : "var(--color-navy-mute)" }}>HEALTHY</div>
          <div style={{ fontSize: 28, fontWeight: 800, color: okCount > 0 ? "#FFFFFF" : "var(--color-navy-700)", lineHeight: 1, fontVariantNumeric: "tabular-nums" }}>{okCount}</div>
        </div>
      </section>

      <WatchList
        boatId={boat.id}
        initialItems={watchItems}
        components={maintenanceComponentOptions}
        inventoryOptions={[]}
      />

      <section className="card p-4">
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div>
            <h2 style={{ fontSize: 16, fontWeight: 800, color: "var(--color-navy-700)" }}>Predictive Timeline</h2>
            <p style={{ fontSize: 13, color: "var(--color-navy-mute)", marginTop: 4 }}>
              Forecast upcoming maintenance based on service intervals and recent usage.
            </p>
          </div>

          <div className="flex gap-2">
            {HORIZONS.map((days) => {
              const href = `/maintenance?horizon=${days}`;
              const active = selectedHorizon === days;
              return (
                <Link
                  key={days}
                  href={href}
                  style={{
                    borderRadius: 8,
                    padding: "4px 12px",
                    fontSize: 12,
                    fontWeight: 800,
                    background: active ? "var(--color-navy-700)" : "var(--color-app-bg)",
                    color: active ? "#FFFFFF" : "var(--color-navy-mute)",
                    border: `1.5px solid ${active ? "var(--color-navy-700)" : "var(--color-border)"}`,
                  }}
                >
                  {days}d
                </Link>
              );
            })}
          </div>
        </div>

        <div className="mt-4 grid gap-3 grid-cols-2 md:grid-cols-4">
          <div className="rounded-[18px] p-4 flex flex-col gap-1" style={{ background: timelineOverdue.length > 0 ? "var(--color-status-critical-fg)" : "var(--color-app-bg)", border: `1.5px solid ${timelineOverdue.length > 0 ? "var(--color-status-critical-fg)" : "var(--color-border)"}` }}>
            <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.08em", color: timelineOverdue.length > 0 ? "rgba(255,255,255,0.75)" : "var(--color-navy-mute)" }}>OVERDUE</div>
            <div style={{ fontSize: 28, fontWeight: 800, color: timelineOverdue.length > 0 ? "#FFFFFF" : "var(--color-navy-700)", lineHeight: 1, fontVariantNumeric: "tabular-nums" }}>{timelineOverdue.length}</div>
          </div>

          <div className="rounded-[18px] p-4 flex flex-col gap-1" style={{ background: timelineDueSoon.length > 0 ? "var(--color-status-warning-fg)" : "var(--color-app-bg)", border: `1.5px solid ${timelineDueSoon.length > 0 ? "var(--color-status-warning-fg)" : "var(--color-border)"}` }}>
            <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.08em", color: timelineDueSoon.length > 0 ? "rgba(61,42,0,0.65)" : "var(--color-navy-mute)" }}>DUE SOON</div>
            <div style={{ fontSize: 28, fontWeight: 800, color: timelineDueSoon.length > 0 ? "var(--color-amber-ink)" : "var(--color-navy-700)", lineHeight: 1, fontVariantNumeric: "tabular-nums" }}>{timelineDueSoon.length}</div>
          </div>

          <div className="rounded-[18px] p-4 flex flex-col gap-1" style={{ background: timelinePlanned.length > 0 ? "var(--color-ocean-600)" : "var(--color-app-bg)", border: `1.5px solid ${timelinePlanned.length > 0 ? "var(--color-ocean-600)" : "var(--color-border)"}` }}>
            <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.08em", color: timelinePlanned.length > 0 ? "rgba(255,255,255,0.75)" : "var(--color-navy-mute)" }}>PLANNED · {selectedHorizon}D</div>
            <div style={{ fontSize: 28, fontWeight: 800, color: timelinePlanned.length > 0 ? "#FFFFFF" : "var(--color-navy-700)", lineHeight: 1, fontVariantNumeric: "tabular-nums" }}>{timelinePlanned.length}</div>
          </div>

          <div className="rounded-[18px] p-4 flex flex-col gap-1" style={{ background: "var(--color-app-bg)", border: "1.5px solid #DBE3EA" }}>
            <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.08em", color: "var(--color-navy-700)", opacity: 0.5 }}>UNKNOWN</div>
            <div style={{ fontSize: 28, fontWeight: 800, color: "var(--color-navy-700)", lineHeight: 1, fontVariantNumeric: "tabular-nums" }}>{timelineUnknown.length}</div>
          </div>
        </div>

        {timelinePreview.length === 0 ? (
          <p className="mt-4" style={{ fontSize: 14, color: "var(--color-navy-mute)" }}>
            No predictive maintenance items are currently forecast.
          </p>
        ) : (
          <div className="mt-4 grid gap-3">
            {timelinePreview.map((row) => (
              <SwipeRow key={row.component_id} canDelete={false} className="rounded-[18px]">
              <div className="card p-4">
                <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                  <div>
                    <Link href={`/components/${row.component_id}`} style={{ fontSize: 15, fontWeight: 800, color: "var(--color-navy-700)" }} className="hover:opacity-70 transition-opacity">{row.component_name}</Link>
                    <div style={{ fontSize: 13, color: "var(--color-navy-mute)", marginTop: 2 }}>
                      {row.system_name ?? "—"}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                  <div
                    className="inline-flex rounded-full px-3 py-1"
                    style={{ ...timelineStatusStyle(row.status), fontSize: 11, fontWeight: 800, letterSpacing: "0.06em", textTransform: "uppercase" as const }}
                  >
                    {timelineStatusLabel(row.status)}
                  </div>
                  <EditRowButton href={`/components/${row.component_id}`} label={`Edit ${row.component_name}`} />
                  </div>
                </div>

                <div className="mt-4 grid gap-3 md:grid-cols-3">
                  <div className="rounded-[13px] p-3" style={{ background: "var(--color-app-bg)" }}>
                    <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.08em", color: "var(--color-navy-mute)", textTransform: "uppercase" }}>
                      Predicted due
                    </div>
                    <div className="mt-1" style={{ fontSize: 14, fontWeight: 800, color: "var(--color-navy-700)" }}>
                      {formatDate(row.predicted_due_date)}
                    </div>
                  </div>

                  <div className="rounded-[13px] p-3" style={{ background: "var(--color-app-bg)" }}>
                    <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.08em", color: "var(--color-navy-mute)", textTransform: "uppercase" }}>
                      Hrs since service
                    </div>
                    <div className="mt-1" style={{ fontSize: 14, fontWeight: 800, color: "var(--color-navy-700)" }}>
                      {formatHours(row.hours_since_service)}
                    </div>
                  </div>

                  <div className="rounded-[13px] p-3" style={{ background: "var(--color-app-bg)" }}>
                    <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.08em", color: "var(--color-navy-mute)", textTransform: "uppercase" }}>
                      Hrs until due
                    </div>
                    <div className="mt-1" style={{ fontSize: 14, fontWeight: 800, color: "var(--color-navy-700)" }}>
                      {formatHours(row.hours_until_due)}
                    </div>
                  </div>
                </div>

                <div className="mt-3">
                  {(() => {
                    const score = Math.min(100, Math.round(Number(row.risk_score ?? 0)));
                    const barColor = score >= 70 ? "var(--color-status-critical-fg)" : score >= 40 ? "var(--color-status-warning-fg)" : "var(--color-status-healthy-fg)";
                    const barBg = score >= 70 ? "#FDECEA" : score >= 40 ? "#FFF6DF" : "#E6F6EC";
                    const label = score >= 70 ? "High risk" : score >= 40 ? "Moderate risk" : "Low risk";
                    return (
                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <span className="flex items-center gap-1.5" style={{ fontSize: 11, fontWeight: 800, color: "var(--color-navy-mute)", letterSpacing: "0.08em", textTransform: "uppercase" }}>
                            <svg width="11" height="11" viewBox="0 0 12 12" fill="none" aria-hidden="true">
                              <path d="M6 1L7.5 4.5H11L8.25 6.75L9.25 10.5L6 8.25L2.75 10.5L3.75 6.75L1 4.5H4.5L6 1Z" fill="var(--color-ocean-600)" />
                            </svg>
                            AI Risk
                          </span>
                          <span style={{ fontSize: 12, fontWeight: 800, color: barColor }}>{label} · {score}</span>
                        </div>
                        <div className="rounded-full overflow-hidden" style={{ height: 7, background: barBg }}>
                          <div
                            className="h-full rounded-full transition-all"
                            style={{ width: `${score}%`, background: barColor, minWidth: score > 0 ? 4 : 0 }}
                          />
                        </div>
                      </div>
                    );
                  })()}
                </div>
              </div>
              </SwipeRow>
            ))}
          </div>
        )}
      </section>
      </div>

    </main>
  );
}
