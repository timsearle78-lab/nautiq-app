import Link from "next/link";
import { normalizeStatus } from "@/lib/component-status";
import { SortableTh, sortHref } from "@/components/ui/sortable-th";
import { formatHours } from "@/lib/format-hours";
import SwipeRow from "@/components/ui/swipe-row";
import { EditRowButton, DeleteRowButton } from "@/components/ui/row-actions";
import { deleteComponent } from "@/app/(app)/components/[id]/actions";

export type RegisterRow = {
  component_id: string;
  component_name: string;
  system_name: string | null;
  risk_score: number | null;
  status: string | null;
  hours_since_service: number | null;
  hours_until_due: number | null;
  months_until_due: number | null;
};

export type SortDir = "asc" | "desc";

function statusColor(status: string | null) {
  switch (normalizeStatus(status)) {
    case "overdue": return "text-red-600";
    case "due_soon": return "text-amber-600";
    case "ok": return "text-green-600";
    default: return "text-slate-500";
  }
}

function statusLabel(status: string | null) {
  switch (normalizeStatus(status)) {
    case "overdue": return "Overdue";
    case "due_soon": return "Due soon";
    case "ok": return "OK";
    default: return "Unknown";
  }
}

function statusRank(status: string | null) {
  switch (normalizeStatus(status)) {
    case "overdue": return 0;
    case "due_soon": return 1;
    case "ok": return 2;
    default: return 3;
  }
}

/** Default order: by system, then most urgent first. A table header sort overrides it. */
export function sortRegisterRows(rows: RegisterRow[], sort: string | null, dir: SortDir | null): RegisterRow[] {
  const byName = (a: string, b: string) => a.localeCompare(b, "en", { sensitivity: "base", numeric: true });
  if (!sort) {
    return [...rows].sort((a, b) =>
      byName(a.system_name ?? "", b.system_name ?? "") ||
      statusRank(a.status) - statusRank(b.status) ||
      Number(b.risk_score ?? 0) - Number(a.risk_score ?? 0),
    );
  }
  const mul = dir === "desc" ? -1 : 1;
  return [...rows].sort((a, b) => {
    switch (sort) {
      case "name": return mul * byName(a.component_name, b.component_name);
      case "system": return mul * byName(a.system_name ?? "", b.system_name ?? "");
      case "status": return mul * (statusRank(a.status) - statusRank(b.status));
      case "risk": return mul * (Number(a.risk_score ?? 0) - Number(b.risk_score ?? 0));
      case "hrs_since": return mul * ((a.hours_since_service ?? -1) - (b.hours_since_service ?? -1));
      case "hrs_until": return mul * ((a.hours_until_due ?? Infinity) - (b.hours_until_due ?? Infinity));
      case "months_until": return mul * ((a.months_until_due ?? Infinity) - (b.months_until_due ?? Infinity));
      default: return 0;
    }
  });
}

function chipCls(active: boolean) {
  return active
    ? "rounded-full bg-ocean-600 px-3.5 py-1.5 text-sm font-medium text-white"
    : "rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-sm font-medium text-slate-600 hover:bg-slate-50";
}

/**
 * The full component list shown on Maintenance when a status tile is tapped:
 * system filter chips, cards on phones and a sortable table on desktop.
 */
export function ComponentRegister({
  rows,
  systems,
  basePath,
  baseParams,
  selectedSystem,
  sort,
  dir,
}: {
  /** Already filtered by status and system. */
  rows: RegisterRow[];
  /** Systems to offer as chips (from the status-filtered list). */
  systems: string[];
  basePath: string;
  /** Params every link keeps, e.g. horizon and status. */
  baseParams: Record<string, string>;
  selectedSystem: string;
  sort: string | null;
  dir: SortDir | null;
}) {
  const href = (extra: Record<string, string>) => {
    const qs = new URLSearchParams({ ...baseParams, ...extra }).toString();
    return qs ? `${basePath}?${qs}` : basePath;
  };
  const sortParams: Record<string, string> = sort && dir ? { sort, dir } : {};
  const tableParams: Record<string, string> = { ...baseParams, ...(selectedSystem ? { system: selectedSystem } : {}) };
  const thCls = "py-2 pr-4 text-xs font-medium text-slate-500 uppercase tracking-wide";
  const sh = (col: string, label: string) => (
    <SortableTh href={sortHref(basePath, tableParams, col, sort, dir)} label={label} active={sort === col} dir={sort === col ? dir : null} className={thCls} />
  );

  return (
    <div className="space-y-3">
      {systems.length > 1 && (
        <section className="flex flex-wrap gap-2" aria-label="Filter by system">
          <Link href={href(sortParams)} scroll={false} className={chipCls(selectedSystem === "")}>
            All systems
          </Link>
          {systems.map((system) => (
            <Link key={system} href={href({ ...sortParams, system })} scroll={false} className={chipCls(selectedSystem === system)}>
              {system}
            </Link>
          ))}
        </section>
      )}

      {rows.length === 0 ? (
        <p style={{ fontSize: 14, color: "var(--color-navy-mute)" }}>Nothing here right now.</p>
      ) : (
        <>
          {/* Phone: cards */}
          <div className="space-y-3 lg:hidden" data-testid="component-register">
            {rows.map((row) => {
              const st = normalizeStatus(row.status);
              return (
                <SwipeRow key={row.component_id} className="rounded-xl">
                  <div
                    className={`rounded-xl border p-4 ${
                      st === "overdue" ? "border-red-200 bg-red-50" : st === "due_soon" ? "border-amber-200 bg-amber-50" : "border-slate-200 bg-white"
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
                          st === "overdue"
                            ? "text-red-600 bg-red-50 border-red-200"
                            : st === "due_soon"
                            ? "text-amber-600 bg-amber-50 border-amber-200"
                            : st === "ok"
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
                          <div className="font-medium text-slate-800">{formatHours(row.hours_since_service)}</div>
                        </div>
                        <div>
                          <span className="text-slate-500">Hrs until due</span>
                          <div className="font-medium text-slate-800">{formatHours(row.hours_until_due)}</div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 -mb-2 -mr-2">
                        <EditRowButton href={`/components/${row.component_id}?edit=1`} label={`Edit ${row.component_name}`} />
                        <DeleteRowButton label={`Delete ${row.component_name}`} action={deleteComponent} fields={{ id: row.component_id }} />
                      </div>
                    </div>
                  </div>
                </SwipeRow>
              );
            })}
          </div>

          {/* Desktop: sortable table */}
          <div className="card p-4 hidden lg:block overflow-x-auto">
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
                {rows.map((row) => (
                  <tr key={row.component_id} className="border-b border-slate-100 hover:bg-slate-50 align-top">
                    <td className="py-3 pr-4">
                      <Link href={`/components/${row.component_id}`} className="font-medium text-ocean-600 hover:text-ocean-700">
                        {row.component_name}
                      </Link>
                    </td>
                    <td className="py-3 pr-4 text-slate-600">{row.system_name ?? "—"}</td>
                    <td className={`py-3 pr-4 font-medium ${statusColor(row.status)}`}>{statusLabel(row.status)}</td>
                    <td className="py-3 pr-4 text-slate-600">{Math.round(Number(row.risk_score ?? 0))}</td>
                    <td className="py-3 pr-4 text-slate-600">{formatHours(row.hours_since_service)}</td>
                    <td className="py-3 pr-4 text-slate-600">{formatHours(row.hours_until_due)}</td>
                    <td className="py-3 pr-4 text-slate-600">{row.months_until_due != null ? row.months_until_due : "—"}</td>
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
          </div>
        </>
      )}
    </div>
  );
}
