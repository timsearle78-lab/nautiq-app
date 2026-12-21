"use client";

import { useState } from "react";
import { StockAdjustForm } from "@/components/inventory/stock-adjust-form";
import type { InventoryItemRow } from "@/lib/inventory/queries";
import Link from "next/link";
import SwipeRow from "@/components/ui/swipe-row";
import { Search, X } from "lucide-react";
import { EditRowButton, DeleteRowButton } from "@/components/ui/row-actions";
import { deleteInventoryItem } from "@/app/(app)/inventory/[id]/actions";

function getStatus(item: InventoryItemRow) {
  if (item.is_critical && Number(item.quantity) <= 0) {
    return { label: "MISSING", badgeCls: "badge badge-missing", edge: "row-edge-critical" };
  }
  if (item.minimum_quantity != null && Number(item.quantity) <= Number(item.minimum_quantity)) {
    return { label: "LOW", badgeCls: "badge badge-low", edge: "row-edge-warning" };
  }
  return { label: "OK", badgeCls: "badge badge-ok", edge: "row-edge-healthy" };
}

function getLastCheckedBadge(lastChecked: string | null, isCritical: boolean): { label: string; cls: string } | null {
  if (!lastChecked) return null;
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const checked = new Date(lastChecked); checked.setHours(0, 0, 0, 0);
  const daysAgo = Math.floor((today.getTime() - checked.getTime()) / 86400000);
  const threshold = isCritical ? 90 : 365;
  if (daysAgo < threshold) return null;
  if (daysAgo >= 365) return { label: `CHK ${Math.floor(daysAgo / 30)}MO AGO`, cls: "badge badge-low" };
  return { label: `CHK ${daysAgo}D AGO`, cls: "badge badge-low" };
}

function getExpiryBadge(expiryDate: string | null): { label: string; cls: string } | null {
  if (!expiryDate) return null;
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const expiry = new Date(expiryDate); expiry.setHours(0, 0, 0, 0);
  const daysLeft = Math.ceil((expiry.getTime() - today.getTime()) / 86400000);
  if (daysLeft < 0) return { label: "EXPIRED", cls: "badge badge-missing" };
  if (daysLeft === 0) return { label: "EXP TODAY", cls: "badge badge-missing" };
  if (daysLeft <= 30) return { label: `EXP ${daysLeft}D`, cls: "badge badge-missing" };
  if (daysLeft <= 90) return { label: `EXP ${daysLeft}D`, cls: "badge badge-low" };
  return null;
}

function InventoryRow({ boatId, item }: { boatId: string; item: InventoryItemRow }) {
  const status = getStatus(item);
  const expiryBadge = getExpiryBadge(item.expiry_date);
  const lastCheckedBadge = getLastCheckedBadge(item.last_checked, item.is_critical);
  return (
    <SwipeRow>
    <div
      className={`px-4 py-4 ${status.edge}`}
      style={{ minHeight: 56 }}
    >
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="min-w-0">
          <Link
            href={`/inventory/${item.id}`}
            style={{ fontSize: 15, fontWeight: 800, color: "var(--color-navy-700)" }}
            className="truncate block hover:opacity-70 transition-opacity"
          >
            {item.name}
          </Link>
          <div style={{ fontSize: 13, color: "var(--color-navy-mute)", marginTop: 2 }}>
            {item.category ?? "Uncategorised"}
            {item.is_critical ? " · Critical" : ""}
            {item.storage_location ? ` · ${item.storage_location}` : ""}
          </div>
          {item.component && (
            <Link
              href={`/components/${item.component.id}`}
              style={{ fontSize: 13, fontWeight: 600, color: "var(--color-ocean-600)" }}
              className="mt-0.5 inline-block hover:opacity-70 transition-opacity"
            >
              {item.component.name}
            </Link>
          )}
        </div>
        <div className="flex-shrink-0 flex flex-col items-end gap-1.5">
          <div className="flex items-center gap-2">
            <span style={{ fontSize: 15, fontWeight: 800, color: "var(--color-navy-700)" }}>
              {item.quantity}{item.unit ? ` ${item.unit}` : ""}
            </span>
            <EditRowButton href={`/inventory/${item.id}?edit=1`} label={`Edit ${item.name}`} />
            <DeleteRowButton
              label={`Delete ${item.name}`}
              action={deleteInventoryItem}
              fields={{ id: item.id, boat_id: boatId }}
            />
          </div>
          <span className={status.badgeCls}>{status.label}</span>
          {expiryBadge && (
            <span className={expiryBadge.cls}>{expiryBadge.label}</span>
          )}
          {lastCheckedBadge && (
            <span className={lastCheckedBadge.cls}>{lastCheckedBadge.label}</span>
          )}
        </div>
      </div>
      <StockAdjustForm boatId={boatId} inventoryItemId={item.id} />
    </div>
    </SwipeRow>
  );
}

function matchesSearch(item: InventoryItemRow, q: string) {
  if (!q) return true;
  const hay = [
    item.name,
    item.category,
    item.manufacturer,
    item.sku,
    item.storage_location,
    item.notes,
    item.component?.name,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  // Every word typed must appear somewhere (order doesn't matter)
  return q.toLowerCase().split(/\s+/).filter(Boolean).every((w) => hay.includes(w));
}

function GroupHeading({ label, count, tone }: { label: string; count: number; tone: "critical" | "other" }) {
  return (
    <div
      className="px-4 py-2 flex items-center gap-2"
      style={{
        background: tone === "critical" ? "#FEF2F2" : "#F4F7FA",
        borderBottom: "1.5px solid #DBE3EA",
        borderTop: "1.5px solid #DBE3EA",
      }}
    >
      <span
        style={{
          fontSize: 12,
          fontWeight: 800,
          letterSpacing: 0.8,
          textTransform: "uppercase",
          color: tone === "critical" ? "#B42318" : "var(--color-navy-700)",
        }}
      >
        {label}
      </span>
      <span style={{ fontSize: 12, fontWeight: 600, color: "var(--color-navy-mute)" }}>({count})</span>
    </div>
  );
}

export function InventoryTable({
  boatId,
  items,
}: {
  boatId: string;
  items: InventoryItemRow[];
}) {
  const [query, setQuery] = useState("");
  const visible = items.filter((item) => matchesSearch(item, query.trim()));
  const critical = visible.filter((item) => item.is_critical);
  const other = visible.filter((item) => !item.is_critical);

  return (
    <section className="card overflow-hidden">
      <div className="px-4 py-3 space-y-3" style={{ borderBottom: "1.5px solid #DBE3EA" }}>
        <h2 style={{ fontSize: 16, fontWeight: 800, color: "var(--color-navy-700)" }}>
          Inventory{" "}
          <span style={{ fontSize: 13, fontWeight: 500, color: "var(--color-navy-mute)", marginLeft: 6 }}>
            ({query ? `${visible.length} of ${items.length}` : items.length})
          </span>
        </h2>
        {items.length > 0 && (
          <div className="relative">
            <Search
              size={18}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2"
              style={{ color: "var(--color-navy-mute)" }}
            />
            <input
              type="search"
              inputMode="search"
              enterKeyHint="search"
              autoComplete="off"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name, category, location, part no…"
              aria-label="Search inventory"
              className="w-full rounded-xl border border-slate-200 bg-white pl-10 pr-11 text-[15px] text-slate-800 placeholder:text-slate-400 focus:border-ocean-500 focus:outline-none focus:ring-2 focus:ring-ocean-500/20"
              style={{ minHeight: 44 }}
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear search"
                className="tap-target absolute right-0 top-1/2 -translate-y-1/2 rounded-xl text-slate-400 hover:text-slate-600"
              >
                <X size={18} />
              </button>
            )}
          </div>
        )}
      </div>

      {items.length === 0 ? (
        <p className="px-4 py-6" style={{ fontSize: 14, color: "var(--color-navy-mute)" }}>No inventory items found.</p>
      ) : visible.length === 0 ? (
        <p className="px-4 py-6" style={{ fontSize: 14, color: "var(--color-navy-mute)" }}>
          No items match &ldquo;{query}&rdquo;.
        </p>
      ) : (
        <>
          {critical.length > 0 && (
            <>
              <GroupHeading label="Critical" count={critical.length} tone="critical" />
              <div className="divide-y divide-[#DBE3EA]">
                {critical.map((item) => <InventoryRow key={item.id} boatId={boatId} item={item} />)}
              </div>
            </>
          )}
          {other.length > 0 && (
            <>
              <GroupHeading label="General" count={other.length} tone="other" />
              <div className="divide-y divide-[#DBE3EA]">
                {other.map((item) => <InventoryRow key={item.id} boatId={boatId} item={item} />)}
              </div>
            </>
          )}
        </>
      )}
    </section>
  );
}
