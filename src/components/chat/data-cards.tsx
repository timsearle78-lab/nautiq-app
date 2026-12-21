"use client";

import Link from "next/link";
import { formatHours } from "@/lib/format-hours";

// ── Maintenance list ────────────────────────────────────────────────────────

type MaintenanceItem = {
  component: string;
  system: string | null;
  status: string | null;
  monthsUntilDue: number | null;
  hoursUntilDue: number | null;
  riskScore: number | null;
};

function statusPill(status: string | null) {
  const s = (status ?? "").toLowerCase();
  if (s === "overdue") return "text-red-600 bg-red-50 border-red-200";
  if (s === "due soon") return "text-amber-600 bg-amber-50 border-amber-200";
  return "text-slate-500 bg-slate-50 border-slate-200";
}

function statusLabel(status: string | null) {
  const s = (status ?? "").toLowerCase();
  if (s === "overdue") return "Overdue";
  if (s === "due soon") return "Due soon";
  return status ?? "—";
}

export function MaintenanceListCard({ items }: { items: MaintenanceItem[] }) {
  if (items.length === 0) {
    return (
      <div className="mt-2 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">
        ✓ No overdue or due-soon maintenance items.
      </div>
    );
  }

  return (
    <div className="mt-2 rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-100 bg-slate-50">
        <span className="text-sm font-semibold text-slate-800">Maintenance needed</span>
        <Link href="/maintenance" className="text-xs text-ocean-600 hover:text-ocean-700 font-medium">View all →</Link>
      </div>
      <ul className="divide-y divide-slate-100">
        {items.map((item, i) => (
          <li key={i} className="flex items-center justify-between gap-3 px-4 py-3">
            <div className="min-w-0">
              <div className="text-sm font-medium text-slate-800 truncate">{item.component}</div>
              {item.system && <div className="text-xs text-slate-500">{item.system}</div>}
              {(item.monthsUntilDue != null || item.hoursUntilDue != null) && (
                <div className="text-xs text-slate-400 mt-0.5">
                  {item.monthsUntilDue != null && `${Math.abs(item.monthsUntilDue)}mo `}
                  {item.hoursUntilDue != null && formatHours(Math.abs(item.hoursUntilDue))}
                  {(item.monthsUntilDue != null && item.monthsUntilDue < 0) ||
                   (item.hoursUntilDue != null && item.hoursUntilDue < 0)
                    ? " overdue" : " remaining"}
                </div>
              )}
            </div>
            <span className={`flex-shrink-0 text-xs font-medium rounded-full border px-2.5 py-0.5 ${statusPill(item.status)}`}>
              {statusLabel(item.status)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// ── Inventory list ──────────────────────────────────────────────────────────

type InventoryItem = {
  id: string;
  name: string;
  category: string;
  quantity: number;
  minimum_quantity: number;
  status: "missing" | "low" | "ok";
  isCritical: boolean;
  unit?: string | null;
  location?: string | null;
};

function invStatusPill(status: string) {
  if (status === "missing") return "text-red-600 bg-red-50 border-red-200";
  if (status === "low") return "text-amber-600 bg-amber-50 border-amber-200";
  return "text-green-600 bg-green-50 border-green-200";
}

export function InventoryListCard({ items }: { items: InventoryItem[] }) {
  if (items.length === 0) {
    return (
      <div className="mt-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-500">
        No matching inventory items found.
      </div>
    );
  }

  return (
    <div className="mt-2 rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-100 bg-slate-50">
        <span className="text-sm font-semibold text-slate-800">Inventory</span>
        <Link href="/inventory" className="text-xs text-ocean-600 hover:text-ocean-700 font-medium">View all →</Link>
      </div>
      <ul className="divide-y divide-slate-100">
        {items.map((item) => (
          <li key={item.id}>
            <Link href={`/inventory/${item.id}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-slate-50">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-sm font-medium text-slate-800 truncate">{item.name}</span>
                {item.isCritical && (
                  <span className="text-xs text-red-500 font-medium">critical</span>
                )}
              </div>
              <div className="text-xs text-slate-500">{[item.category, item.location].filter(Boolean).join(" · ")}</div>
            </div>
            <div className="flex items-center gap-2 flex-shrink-0">
              <span className="text-sm font-semibold text-slate-700">{item.quantity}{item.unit ? ` ${item.unit}` : ""}</span>
              <span className={`text-xs font-medium rounded-full border px-2.5 py-0.5 ${invStatusPill(item.status)}`}>
                {item.status}
              </span>
            </div>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

// ── Trip history ────────────────────────────────────────────────────────────

type TripItem = {
  id: string;
  startedAt: string | null;
  endedAt: string | null;
  engineHours: number | null;
  fuelLitres: number | null;
  notes: string | null;
};

function fmtDate(iso: string | null) {
  if (!iso) return null;
  return new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

function fmtTime(iso: string | null) {
  if (!iso) return null;
  return new Date(iso).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
}

export function TripHistoryCard({ trips }: { trips: TripItem[] }) {
  if (trips.length === 0) {
    return (
      <div className="mt-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-500">
        No trips logged yet.
      </div>
    );
  }

  return (
    <div className="mt-2 rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-100 bg-slate-50">
        <span className="text-sm font-semibold text-slate-800">Trip history</span>
      </div>
      <ul className="divide-y divide-slate-100">
        {trips.map((trip) => {
          const date = fmtDate(trip.startedAt);
          const start = fmtTime(trip.startedAt);
          const end = fmtTime(trip.endedAt);
          return (
            <li key={trip.id} className="px-4 py-3 space-y-1">
              <div className="text-sm font-semibold text-slate-800">{date ?? "Unknown date"}</div>
              <div className="flex flex-wrap gap-x-4 gap-y-0.5 text-xs text-slate-500">
                {(start || end) && (
                  <span>Departed {start ?? "—"}{end ? ` · Returned ${end}` : ""}</span>
                )}
                {trip.engineHours != null && (
                  <span>{formatHours(trip.engineHours)} engine</span>
                )}
                {trip.fuelLitres != null && (
                  <span>{trip.fuelLitres}L fuel</span>
                )}
              </div>
              {trip.notes && (
                <div className="text-xs text-slate-400 truncate">{trip.notes}</div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

// ── Maintenance history ─────────────────────────────────────────────────────

type MaintenanceHistoryItem = {
  id: string;
  performedAt: string | null;
  workDone: string | null;
  component: string | null;
  vendor: string | null;
  engineHours: number | null;
  notes: string | null;
};

export function MaintenanceHistoryCard({ items }: { items: MaintenanceHistoryItem[] }) {
  if (items.length === 0) {
    return (
      <div className="mt-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-500">
        No maintenance records found.
      </div>
    );
  }

  return (
    <div className="mt-2 rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
      <div className="px-4 py-2.5 border-b border-slate-100 bg-slate-50">
        <span className="text-sm font-semibold text-slate-800">Maintenance history</span>
      </div>
      <ul className="divide-y divide-slate-100">
        {items.map((item) => {
          const date = item.performedAt
            ? new Date(item.performedAt).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })
            : null;
          return (
            <li key={item.id} className="px-4 py-3 space-y-0.5">
              <div className="flex items-start justify-between gap-2">
                <div className="text-sm font-semibold text-slate-800">{item.workDone ?? "Maintenance"}</div>
                <div className="text-xs text-slate-400 shrink-0">{date ?? "—"}</div>
              </div>
              {item.component && (
                <div className="text-xs text-ocean-600 font-medium">{item.component}</div>
              )}
              <div className="flex flex-wrap gap-x-3 text-xs text-slate-400">
                {item.engineHours != null && <span>{formatHours(item.engineHours)} engine</span>}
                {item.vendor && <span>{item.vendor}</span>}
              </div>
              {item.notes && (
                <div className="text-xs text-slate-400 line-clamp-2">{item.notes}</div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

// ── Boat summary ────────────────────────────────────────────────────────────

type BoatSummary = {
  boatName: string;
  engineHours: number;
  healthScore: number;
  overdueCount: number;
  dueSoonCount: number;
  urgentItems: string[];
};

export function BoatSummaryCard({ summary }: { summary: BoatSummary }) {
  const isRed = summary.overdueCount > 0 || summary.healthScore < 50;
  const isAmber = !isRed && summary.healthScore < 75;
  const scoreColor = isRed ? "text-red-600" : isAmber ? "text-amber-600" : "text-green-600";
  const scoreBorder = isRed ? "border-red-200 bg-red-50" : isAmber ? "border-amber-200 bg-amber-50" : "border-green-200 bg-green-50";

  return (
    <div className={`mt-2 rounded-xl border px-4 py-3 ${scoreBorder}`}>
      <div className="flex items-center justify-between">
        <div>
          <div className="text-xs text-slate-500 font-medium">Health score</div>
          <div className={`text-3xl font-bold ${scoreColor}`}>{summary.healthScore}</div>
          <div className="text-xs text-slate-400">out of 100</div>
        </div>
        <div className="text-right text-sm space-y-1">
          <div className="text-red-600 font-semibold">{summary.overdueCount} overdue</div>
          <div className="text-amber-600 font-semibold">{summary.dueSoonCount} due soon</div>
          <div className="text-slate-500">{formatHours(summary.engineHours)} engine</div>
        </div>
      </div>
      {summary.urgentItems.length > 0 && (
        <ul className="mt-3 space-y-1">
          {summary.urgentItems.map((item) => (
            <li key={item} className="text-xs text-red-700">• {item}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
