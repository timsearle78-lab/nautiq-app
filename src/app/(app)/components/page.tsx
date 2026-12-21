import Link from "next/link";
import { redirect } from "next/navigation";
import { unstable_noStore as noStore } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getUserBoats } from "@/lib/supabase/cached-queries";
import { getSelectedBoatId } from "@/lib/selected-boat";
import { getBoatHealth } from "@/lib/components/health";
import { AddComponentSheet } from "@/components/components/add-component-sheet";
import { type StatusFilter, normalizeStatus } from "@/lib/component-status";
import { SortableTh, sortHref } from "@/components/ui/sortable-th";
import { formatHours } from "@/lib/format-hours";
import SwipeRow from "@/components/ui/swipe-row";
import FilterResetBar from "@/components/ui/filter-reset-bar";
import { EditRowButton, DeleteRowButton } from "@/components/ui/row-actions";
import { deleteComponent } from "@/app/(app)/components/[id]/actions";

export const dynamic = "force-dynamic";

type ComponentsPageProps = {
  searchParams: Promise<{ boat?: string; status?: string; system?: string; sort?: string; dir?: string }>;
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
};

function parseStatusFilter(value: string | undefined): StatusFilter {
  if (value === "overdue") return "overdue";
  if (value === "due_soon") return "due_soon";
  if (value === "ok") return "ok";
  if (value === "unknown") return "unknown";
  return "all";
}

function statusColor(status: string | null) {
  switch (normalizeStatus(status)) {
    case "overdue":
      return "text-red-600";
    case "due_soon":
      return "text-amber-600";
    case "ok":
      return "text-green-600";
    default:
      return "text-slate-500";
  }
}

function statusLabel(status: string | null) {
  switch (normalizeStatus(status)) {
    case "overdue":
      return "Overdue";
    case "due_soon":
      return "Due soon";
    case "ok":
      return "OK";
    default:
      return "Unknown";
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

export default async function ComponentsPage({
  searchParams,
}: ComponentsPageProps) {
  noStore();

  const params = await searchParams;
  const selectedStatus = parseStatusFilter(params.status);
  const selectedSystem = (params.system ?? "").trim();
  const sort = params.sort ?? null;
  const dir = (params.dir === "asc" || params.dir === "desc" ? params.dir : null) as "asc" | "desc" | null;

  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login?next=/components");

  const boats = (await getUserBoats()) as BoatRow[];

  if (boats.length === 0) {
    redirect("/onboarding");
  }

  const selectedBoatId = await getSelectedBoatId();
  const boat = boats.find((b) => b.id === selectedBoatId) ?? boats[0];

  const [healthData, { data: systemsData }] = await Promise.all([
    getBoatHealth(boat.id, supabase),
    supabase.from("systems").select("id,name").eq("boat_id", boat.id).order("name"),
  ]);

  const boatSystems = (systemsData ?? []) as { id: string; name: string }[];

  const allRows = (healthData.components as HealthRow[]).filter((r) => !r.component_id.startsWith("__")).sort((a, b) => {
    const systemCompare = (a.system_name ?? "").localeCompare(b.system_name ?? "");
    if (systemCompare !== 0) return systemCompare;

    const statusCompare = statusRank(a.status) - statusRank(b.status);
    if (statusCompare !== 0) return statusCompare;

    return Number(b.risk_score ?? 0) - Number(a.risk_score ?? 0);
  });

  const systems = Array.from(
    new Set(allRows.map((row) => row.system_name).filter(Boolean))
  ) as string[];

  let filteredRows = allRows;

  if (selectedStatus !== "all") {
    filteredRows = filteredRows.filter(
      (row) => normalizeStatus(row.status) === selectedStatus
    );
  }

  if (selectedSystem) {
    filteredRows = filteredRows.filter(
      (row) => (row.system_name ?? "") === selectedSystem
    );
  }

  if (sort) {
    const mul = dir === "desc" ? -1 : 1;
    filteredRows = [...filteredRows].sort((a, b) => {
      switch (sort) {
        case "name": return mul * a.component_name.localeCompare(b.component_name);
        case "system": return mul * (a.system_name ?? "").localeCompare(b.system_name ?? "");
        case "status": return mul * (statusRank(a.status) - statusRank(b.status));
        case "risk": return mul * (Number(a.risk_score ?? 0) - Number(b.risk_score ?? 0));
        case "hrs_since": return mul * ((a.hours_since_service ?? -1) - (b.hours_since_service ?? -1));
        case "hrs_until": return mul * ((a.hours_until_due ?? Infinity) - (b.hours_until_due ?? Infinity));
        case "months_until": return mul * ((a.months_until_due ?? Infinity) - (b.months_until_due ?? Infinity));
        default: return 0;
      }
    });
  }

  const statusLinks: Array<{
    key: StatusFilter;
    label: string;
    count: number;
  }> = [
    { key: "all", label: "All", count: allRows.length },
    {
      key: "overdue",
      label: "Overdue",
      count: allRows.filter((r) => normalizeStatus(r.status) === "overdue").length,
    },
    {
      key: "due_soon",
      label: "Due soon",
      count: allRows.filter((r) => normalizeStatus(r.status) === "due_soon").length,
    },
    {
      key: "ok",
      label: "Healthy",
      count: allRows.filter((r) => normalizeStatus(r.status) === "ok").length,
    },
    {
      key: "unknown",
      label: "Unknown",
      count: allRows.filter((r) => normalizeStatus(r.status) === "unknown").length,
    },
  ];

  return (
    <main className="space-y-5">
      {/* Navy page hero — matches Maintenance page */}
      <section className="w-full px-4 pt-5 pb-5" style={{ background: "var(--color-navy-700)" }}>
        <div className="flex items-center justify-between gap-3">
          <div>
            <h1 style={{ fontSize: 28, fontWeight: 800, color: "#FFFFFF", lineHeight: 1.1 }}>Components</h1>
            <p style={{ fontSize: 13, color: "rgba(255,255,255,0.5)", marginTop: 4 }}>
              All tracked components for your boat.
            </p>
          </div>
          <AddComponentSheet boatId={boat.id} systems={boatSystems} boatType={boat.type ?? undefined} />
        </div>
      </section>

      <div className="px-4 space-y-5">

      {(selectedStatus !== "all" || selectedSystem) && (
        <FilterResetBar
          label={["Showing", filteredRows.length, statusLinks.find((t) => t.key === selectedStatus)?.label.toLowerCase(), filteredRows.length === 1 ? "component" : "components", selectedSystem ? `in ${selectedSystem}` : ""].filter((v) => v !== "" && v != null && v !== "all").join(" ")}
          resetHref="/components"
        />
      )}

      <section className="flex flex-wrap gap-2">
        {statusLinks.map((tab) => {
          const href =
            tab.key === "all"
              ? `/components${selectedSystem ? `?system=${encodeURIComponent(selectedSystem)}` : ""}`
              : `/components?status=${tab.key}${selectedSystem ? `&system=${encodeURIComponent(selectedSystem)}` : ""}`;

          const active = selectedStatus === tab.key;

          return (
            <Link
              key={tab.key}
              href={href}
              className={
                active
                  ? "rounded-full bg-ocean-600 px-3.5 py-1.5 text-sm font-medium text-white"
                  : "rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-sm font-medium text-slate-600 hover:bg-slate-50"
              }
            >
              {tab.label} ({tab.count})
            </Link>
          );
        })}
      </section>

      <section className="flex flex-wrap gap-2">
        <Link
          href={`/components${selectedStatus !== "all" ? `?status=${selectedStatus}` : ""}`}
          className={
            selectedSystem === ""
              ? "rounded-full bg-ocean-600 px-3.5 py-1.5 text-sm font-medium text-white"
              : "rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-sm font-medium text-slate-600 hover:bg-slate-50"
          }
        >
          All systems
        </Link>

        {systems.map((system) => {
          const href = `/components?${selectedStatus !== "all" ? `status=${selectedStatus}&` : ""}system=${encodeURIComponent(system)}`;

          return (
            <Link
              key={system}
              href={href}
              className={
                selectedSystem === system
                  ? "rounded-full bg-ocean-600 px-3.5 py-1.5 text-sm font-medium text-white"
                  : "rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-sm font-medium text-slate-600 hover:bg-slate-50"
              }
            >
              {system}
            </Link>
          );
        })}
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white shadow-sm p-4">
        <h2 className="text-base font-semibold text-slate-800">
          Component list
          {selectedSystem ? (
            <span className="ml-2 text-sm font-normal text-slate-500">
              · {selectedSystem}
            </span>
          ) : null}
        </h2>

        {filteredRows.length === 0 ? (
          <p className="mt-4 text-sm text-slate-500">
            No components match this filter.
          </p>
        ) : (
          <>
            {/* Mobile: card list */}
            <div className="mt-4 space-y-3 lg:hidden">
              {filteredRows.map((row) => (
                <SwipeRow key={row.component_id} className="rounded-xl">
                <div
                  className={`rounded-xl border p-4 ${
                    normalizeStatus(row.status) === "overdue"
                      ? "border-red-200 bg-red-50"
                      : normalizeStatus(row.status) === "due_soon"
                      ? "border-amber-200 bg-amber-50"
                      : "border-slate-200 bg-white"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <Link href={`/components/${row.component_id}`} className="font-medium text-ocean-600 hover:text-ocean-700">
                        {row.component_name}
                      </Link>
                      <div className="text-xs text-slate-500 mt-0.5">{row.system_name ?? "No system"}</div>
                    </div>
                    <span
                      className={`flex-shrink-0 rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                        normalizeStatus(row.status) === "overdue"
                          ? "text-red-600 bg-red-50 border-red-200"
                          : normalizeStatus(row.status) === "due_soon"
                          ? "text-amber-600 bg-amber-50 border-amber-200"
                          : normalizeStatus(row.status) === "ok"
                          ? "text-green-600 bg-green-50 border-green-200"
                          : "text-slate-500 bg-slate-50 border-slate-200"
                      }`}
                    >
                      {statusLabel(row.status)}
                    </span>
                  </div>
                  <div className="mt-3 flex items-end justify-between gap-2">
                  <div className="grid grid-cols-2 gap-2 text-sm flex-1">
                    <div>
                      <span className="text-slate-500">Hrs since service</span>
                      <div className="font-medium text-slate-800">
                        {formatHours(row.hours_since_service)}
                      </div>
                    </div>
                    <div>
                      <span className="text-slate-500">Hrs until due</span>
                      <div className="font-medium text-slate-800">
                        {formatHours(row.hours_until_due)}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 -mb-2 -mr-2">
                    <EditRowButton href={`/components/${row.component_id}?edit=1`} label={`Edit ${row.component_name}`} />
                    <DeleteRowButton label={`Delete ${row.component_name}`} action={deleteComponent} fields={{ id: row.component_id }} />
                  </div>
                  </div>
                </div>
                </SwipeRow>
              ))}
            </div>

            {/* Desktop: table */}
            <div className="mt-4 hidden lg:block overflow-x-auto">
              {(() => {
                const baseParams: Record<string, string> = {};
                if (selectedStatus !== "all") baseParams.status = selectedStatus;
                if (selectedSystem) baseParams.system = selectedSystem;
                const thCls = "py-2 pr-4 text-xs font-medium text-slate-500 uppercase tracking-wide";
                const sh = (col: string, label: string) => (
                  <SortableTh href={sortHref("/components", baseParams, col, sort, dir)} label={label} active={sort === col} dir={sort === col ? dir : null} className={thCls} />
                );
                return (
              <table className="min-w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-left">
                    {sh("name", "Component")}
                    {sh("system", "System")}
                    {sh("status", "Status")}
                    {sh("risk", "Risk")}
                    {sh("hrs_since", "Hrs since")}
                    {sh("hrs_until", "Hrs until due")}
                    {sh("months_until", "Months until due")}
                    <th className={thCls}><span className="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRows.map((row) => (
                    <tr key={row.component_id} className="border-b border-slate-100 hover:bg-slate-50 align-top">
                      <td className="py-3 pr-4">
                        <Link href={`/components/${row.component_id}`} className="font-medium text-ocean-600 hover:text-ocean-700">
                          {row.component_name}
                        </Link>
                      </td>
                      <td className="py-3 pr-4 text-slate-600">{row.system_name ?? "—"}</td>
                      <td className={`py-3 pr-4 font-medium ${statusColor(row.status)}`}>{statusLabel(row.status)}</td>
                      <td className="py-3 pr-4 text-slate-600">{Math.round(Number(row.risk_score ?? 0))}</td>
                      <td className="py-3 pr-4 text-slate-600">
                        {formatHours(row.hours_since_service)}
                      </td>
                      <td className="py-3 pr-4 text-slate-600">
                        {formatHours(row.hours_until_due)}
                      </td>
                      <td className="py-3 pr-4 text-slate-600">
                        {row.months_until_due != null ? row.months_until_due : "—"}
                      </td>
                      <td className="py-1 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <EditRowButton href={`/components/${row.component_id}?edit=1`} label={`Edit ${row.component_name}`} />
                          <DeleteRowButton label={`Delete ${row.component_name}`} action={deleteComponent} fields={{ id: row.component_id }} />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
                ); })()}
            </div>
          </>
        )}
      </section>
      </div>
    </main>
  );
}
