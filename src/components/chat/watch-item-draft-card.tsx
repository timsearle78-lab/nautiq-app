"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Eye, X, CheckCircle } from "lucide-react";
import { createWatchItem } from "@/app/(app)/maintenance/watch-items/actions";
import { sortByName } from "@/lib/sort-by-name";

const PERIODS = [
  { value: "this_week", label: "This week" },
  { value: "this_month", label: "This month" },
  { value: "soon", label: "Soon" },
  { value: "future", label: "Future" },
] as const;

export default function WatchItemDraftCard({
  boatId,
  title: initialTitle,
  notes: initialNotes,
  targetPeriod: initialPeriod,
  componentId: initialComponentId,
  components,
}: {
  boatId: string;
  title: string;
  notes: string | null;
  targetPeriod: string | null;
  componentId: string | null;
  components: { id: string; name: string }[];
}) {
  const [title, setTitle] = useState(initialTitle);
  const [notes, setNotes] = useState(initialNotes ?? "");
  const [period, setPeriod] = useState(initialPeriod ?? "");
  const [componentId, setComponentId] = useState(initialComponentId ?? "");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [pending, startTransition] = useTransition();

  if (dismissed) return null;

  if (saved) {
    return (
      <div className="rounded-2xl border border-green-200 bg-green-50 px-4 py-3 flex items-center justify-between gap-3">
        <span className="flex items-center gap-2 text-sm font-semibold text-green-800">
          <CheckCircle size={18} /> Added to your watch list
        </span>
        <Link href="/maintenance" className="tap-confirm rounded-xl text-sm font-semibold text-ocean-700 hover:bg-white">
          View
        </Link>
      </div>
    );
  }

  function save() {
    setError(null);
    const fd = new FormData();
    fd.set("boat_id", boatId);
    fd.set("title", title);
    fd.set("notes", notes);
    fd.set("component_id", componentId);
    fd.set("target_period", period);
    startTransition(async () => {
      const res = await createWatchItem({}, fd);
      if (res.error) setError(res.error);
      else setSaved(true);
    });
  }

  const inputCls =
    "w-full rounded-xl border border-slate-200 bg-white px-3 text-[15px] text-slate-800 focus:border-ocean-500 focus:outline-none focus:ring-2 focus:ring-ocean-500/20";

  return (
    <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-4 space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-amber-100 text-amber-700">
            <Eye size={18} />
          </span>
          <span className="text-[15px] font-bold text-slate-800">Watch list item ready to add</span>
        </div>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          className="tap-target -mr-2 -mt-2 rounded-xl text-slate-400 hover:bg-white"
          aria-label="Dismiss"
        >
          <X size={18} />
        </button>
      </div>

      <label className="block">
        <span className="block text-xs font-semibold text-slate-500 mb-1">Title</span>
        <input value={title} onChange={(e) => setTitle(e.target.value)} className={inputCls} style={{ minHeight: 44 }} />
      </label>

      <label className="block">
        <span className="block text-xs font-semibold text-slate-500 mb-1">Component (optional)</span>
        <select value={componentId} onChange={(e) => setComponentId(e.target.value)} className={inputCls} style={{ minHeight: 44 }}>
          <option value="">None</option>
          {sortByName(components).map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
      </label>

      <div>
        <span className="block text-xs font-semibold text-slate-500 mb-1">When</span>
        <div className="grid grid-cols-2 gap-2">
          {PERIODS.map((p) => (
            <button
              key={p.value}
              type="button"
              onClick={() => setPeriod(period === p.value ? "" : p.value)}
              aria-pressed={period === p.value}
              className={`rounded-xl border text-sm font-semibold transition ${
                period === p.value ? "border-ocean-500 bg-ocean-50 text-ocean-700" : "border-slate-200 bg-white text-slate-600"
              }`}
              style={{ minHeight: 44 }}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      <label className="block">
        <span className="block text-xs font-semibold text-slate-500 mb-1">Notes (optional)</span>
        <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} className={`${inputCls} py-2`} />
      </label>

      {error && <p className="text-sm text-red-600">{error}</p>}

      <button
        type="button"
        onClick={save}
        disabled={pending || !title.trim()}
        className="btn-primary w-full rounded-xl text-[15px] font-bold text-white disabled:opacity-50 flex items-center justify-center gap-2"
      >
        <Eye size={18} />
        {pending ? "Adding…" : "Add to watch list"}
      </button>
    </div>
  );
}
