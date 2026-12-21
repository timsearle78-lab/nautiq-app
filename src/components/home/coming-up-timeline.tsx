"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { Wrench, Package, Eye, Timer, X } from "lucide-react";
import LogMaintenanceSheet from "@/components/components/log-maintenance-sheet";
import { addDays, daysBetween, WINDOW_DAYS, type ComingUpItem, type ComingUpLane, type ComingUpOverdue } from "@/lib/coming-up";

type ComponentOption = { id: string; name: string };
type InventoryOption = { id: string; name: string; quantity: number; unit: string | null };

interface Props {
  boatId: string;
  components: ComponentOption[];
  inventoryOptions: InventoryOption[];
}

const LANES: { id: ComingUpLane; name: string; sub: string; Icon: typeof Wrench }[] = [
  { id: "maint", name: "Maintenance", sub: "Predicted due", Icon: Wrench },
  { id: "inv", name: "Inventory", sub: "Reorder by", Icon: Package },
  { id: "watch", name: "Watch list", sub: "Target window", Icon: Eye },
  { id: "exp", name: "Expiries", sub: "Use-by dates", Icon: Timer },
];
const STATUS_LABEL = { warn: "DUE SOON", plan: "PLANNED", neu: "WATCH" } as const;
const MAX_WINDOWS = 8;
const ROW_H = 44;
const MONTHS_H = 52;

function localToday() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
const asDate = (s: string) => new Date(`${s}T00:00:00`);
const fmtShort = (s: string) => asDate(s).toLocaleDateString("en-NZ", { day: "numeric", month: "short" });
const fmtLong = (s: string) => asDate(s).toLocaleDateString("en-NZ", { weekday: "short", day: "numeric", month: "long", year: "numeric" });
const monthStart = (s: string) => `${s.slice(0, 7)}-01`;
function nextMonth(s: string) {
  const y = +s.slice(0, 4), m = +s.slice(5, 7);
  return m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, "0")}-01`;
}

function useNarrow() {
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 699px)");
    const on = () => setNarrow(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return narrow;
}

export default function ComingUpTimeline({ boatId, components, inventoryOptions }: Props) {
  const router = useRouter();
  const narrow = useNarrow();
  const PX = narrow ? 4 : 6;
  const OVW = narrow ? 78 : 104;
  const CW = narrow ? 140 : 170;

  const [today] = useState(localToday);
  const [items, setItems] = useState<ComingUpItem[]>([]);
  const [overdue, setOverdue] = useState<ComingUpOverdue | null>(null);
  const [windows, setWindows] = useState(0);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [shown, setShown] = useState<Record<ComingUpLane, boolean>>({ maint: true, inv: true, watch: true, exp: true });
  const [sel, setSel] = useState<ComingUpItem | null>(null);
  const [logFor, setLogFor] = useState<string | null>(null);
  const [overdueHint, setOverdueHint] = useState(false);
  const [range, setRange] = useState("");
  const sc = useRef<HTMLDivElement>(null);
  const loadingRef = useRef(false);

  const load = useCallback(async (win: number) => {
    if (loadingRef.current) return;
    loadingRef.current = true;
    setLoading(true);
    setFailed(false);
    try {
      const res = await fetch(`/api/coming-up?boatId=${encodeURIComponent(boatId)}&today=${today}&window=${win}`, { cache: "no-store" });
      if (!res.ok) throw new Error(String(res.status));
      const data = (await res.json()) as { items: ComingUpItem[]; overdue: ComingUpOverdue | null };
      setItems((prev) => {
        const seen = new Set(prev.map((i) => i.key));
        return [...prev, ...data.items.filter((i) => !seen.has(i.key))];
      });
      if (data.overdue) setOverdue(data.overdue);
      setWindows(win + 1);
    } catch {
      setFailed(true);
    } finally {
      loadingRef.current = false;
      setLoading(false);
    }
  }, [boatId, today]);

  useEffect(() => {
    const t = setTimeout(() => load(0), 0);
    return () => clearTimeout(t);
  }, [load]);

  const end = addDays(today, windows * WINDOW_DAYS);
  const xOf = useCallback((d: string) => OVW + daysBetween(today, d) * PX, [OVW, PX, today]);
  const trackW = xOf(windows ? end : addDays(today, WINDOW_DAYS)) + (loading && windows > 0 ? 220 : 0);

  const updateRange = useCallback(() => {
    const el = sc.current;
    if (!el) return;
    const a = addDays(today, Math.max(0, Math.round((el.scrollLeft - OVW) / PX)));
    const b = addDays(today, Math.max(0, Math.round((el.scrollLeft + el.clientWidth - OVW) / PX)));
    const f = (s: string) => asDate(s).toLocaleDateString("en-NZ", { month: "short", year: "numeric" });
    setRange(`${f(a)} to ${f(b)}`);
  }, [OVW, PX, today]);

  useLayoutEffect(() => { updateRange(); }, [updateRange, windows]);

  function onScroll() {
    const el = sc.current;
    if (!el) return;
    updateRange();
    if (!loadingRef.current && !failed && windows > 0 && windows < MAX_WINDOWS && el.scrollLeft + el.clientWidth > el.scrollWidth - 120) {
      load(windows);
    }
  }

  // Months header and gridlines
  const months = useMemo(() => {
    const out: { x: number; label: string; year: string; key: string }[] = [];
    const stop = windows ? end : addDays(today, WINDOW_DAYS);
    for (let m = monthStart(today); m < stop; m = nextMonth(m)) {
      const nm = nextMonth(m);
      // Skip the current month's label if too little of it is left to fit
      if (m < today && xOf(nm) - OVW < 110) continue;
      const d = asDate(m);
      out.push({ key: m, x: Math.max(OVW, xOf(m)), label: d.toLocaleDateString("en-NZ", { month: "long" }), year: String(d.getFullYear()) });
    }
    return out;
  }, [OVW, end, today, windows, xOf]);
  const grid = useMemo(() => {
    const out: number[] = [];
    const stop = windows ? end : addDays(today, WINDOW_DAYS);
    for (let m = nextMonth(today); m < stop; m = nextMonth(m)) out.push(xOf(m));
    return out;
  }, [end, today, windows, xOf]);

  // Lay out each lane: stack items into rows so labels never overlap.
  const lanes = useMemo(() => LANES.filter((l) => shown[l.id]).map((L) => {
    const li = items.filter((i) => i.lane === L.id);
    const rows: number[] = [];
    const placed = li.map((it) => {
      const x = xOf(it.date) - (it.lane === "watch" ? 0 : 10);
      const w = it.lane === "watch" ? Math.max(narrow ? 180 : 240, it.end ? xOf(it.end) - xOf(it.date) : 0) : CW;
      let r = 0;
      while (rows[r] != null && rows[r] > x - 6) r++;
      rows[r] = x + w;
      return { it, x: Math.max(OVW + 2, x), y: r, w };
    });
    const height = Math.max(1, rows.length) * ROW_H + 16;
    const od = L.id === "watch" ? [] : (overdue?.[L.id] ?? []);
    return { L, placed, height, od };
  }), [CW, OVW, items, narrow, overdue, shown, xOf]);
  const totalH = MONTHS_H + lanes.reduce((s, l) => s + l.height, 0);

  const counts = useMemo(() => {
    const c: Record<ComingUpLane, number> = { maint: 0, inv: 0, watch: 0, exp: 0 };
    for (const i of items) c[i.lane]++;
    return c;
  }, [items]);

  function scrollBy(days: number) {
    sc.current?.scrollBy({ left: days * PX, behavior: "smooth" });
  }
  function goToday() {
    sc.current?.scrollTo({ left: 0, behavior: "smooth" });
  }

  const relText = (it: ComingUpItem) => {
    if (it.lane === "watch") return it.end ? `by ${fmtShort(it.end)}` : "no date";
    const n = daysBetween(today, it.date);
    return n === 0 ? "today" : n === 1 ? "tomorrow" : `in ${n} days`;
  };
  const laneOf = (id: ComingUpLane) => LANES.find((l) => l.id === id)!;

  return (
    <section className="cu card" aria-label="Coming up timeline">
      <div className="cu-head">
        <div>
          <h2 className="cu-title">Coming up</h2>
          <div className="cu-range">{windows ? `${range} · ${items.filter((i) => shown[i.lane]).length} items` : "Loading…"}</div>
        </div>
        <div className="cu-ctl">
          <button type="button" className="cu-ib" onClick={() => scrollBy(-30)} aria-label="Back one month">‹</button>
          <button type="button" className="cu-ib cu-ib-navy" onClick={goToday}>Today</button>
          <button type="button" className="cu-ib" onClick={() => scrollBy(30)} aria-label="Forward one month">›</button>
        </div>
      </div>

      <div className="cu-filters">
        {LANES.map(({ id, name, Icon }) => (
          <button key={id} type="button" className="cu-chip" aria-pressed={shown[id]} onClick={() => setShown((s) => ({ ...s, [id]: !s[id] }))}>
            <Icon size={15} aria-hidden="true" />{name}<i>{counts[id]}</i>
          </button>
        ))}
      </div>

      <div className="cu-body">
        <div className="cu-labs">
          <div style={{ height: MONTHS_H }} className="cu-labs-hd" />
          {lanes.map(({ L, height }) => (
            <div key={L.id} className="cu-lab" style={{ height }} title={L.name}>
              <L.Icon size={16} aria-hidden="true" />
              <div className="cu-lab-text">{L.name.toUpperCase()}<small>{L.sub}</small></div>
            </div>
          ))}
        </div>

        <div
          ref={sc}
          className="cu-sc"
          tabIndex={0}
          aria-label="Timeline, scroll sideways"
          onScroll={onScroll}
          onKeyDown={(e) => {
            if (e.key === "ArrowRight") { scrollBy(15); e.preventDefault(); }
            if (e.key === "ArrowLeft") { scrollBy(-15); e.preventDefault(); }
          }}
        >
          <div className="cu-track" style={{ width: trackW, height: totalH }}>
            <div className="cu-ovz" style={{ width: OVW, height: totalH }}><b>↑ IN NEEDS<br />ATTENTION</b></div>
            <div className="cu-today" style={{ left: OVW, height: totalH }}><b>TODAY</b></div>

            <div className="cu-months" style={{ width: trackW, height: MONTHS_H }}>
              {months.map((m) => (
                <div key={m.key} className="cu-mo" style={{ left: m.x }}>{m.label}<small>{m.year}</small></div>
              ))}
            </div>

            {lanes.map(({ L, placed, height, od }) => (
              <div key={L.id} className="cu-lane" style={{ height, width: trackW }}>
                {grid.map((x) => <div key={x} className="cu-grid" style={{ left: x }} />)}
                {od.length > 0 && (
                  <button
                    type="button"
                    className="cu-ovp"
                    style={{ width: OVW - 16 }}
                    title={od.join(", ")}
                    onClick={() => { setOverdueHint(true); setTimeout(() => setOverdueHint(false), 2400); }}
                  >
                    {od.length}{narrow ? " ↑" : " overdue"}
                  </button>
                )}
                {placed.map(({ it, x, y, w }) =>
                  it.lane === "watch" ? (
                    <button
                      key={it.key}
                      type="button"
                      className={`cu-band${it.end ? "" : " cu-band-open"}`}
                      style={{ left: x, top: 8 + y * ROW_H, width: w }}
                      aria-pressed={sel?.key === it.key}
                      onClick={() => setSel(it)}
                    >
                      <Eye size={14} aria-hidden="true" /><span>{it.title}</span><small>{it.sub.toUpperCase()}</small>
                    </button>
                  ) : (
                    <button
                      key={it.key}
                      type="button"
                      className={`cu-it cu-${it.status}`}
                      style={{ left: x, top: 8 + y * ROW_H, width: w }}
                      aria-pressed={sel?.key === it.key}
                      aria-label={`${it.title}, ${STATUS_LABEL[it.status]}, ${fmtLong(it.date)}`}
                      onClick={() => setSel(it)}
                    >
                      <span className="cu-tt">{it.title}</span><span className="cu-dt">{fmtShort(it.date)}</span>
                    </button>
                  )
                )}
              </div>
            ))}

            {loading && (
              <div className="cu-load" style={{ left: windows ? xOf(end) : OVW, width: windows ? 220 : trackW - OVW, height: totalH }}>
                <div className="cu-spin" aria-hidden="true" />
                {windows ? "Loading next 6 months" : "Loading"}
              </div>
            )}
            {failed && !loading && (
              <div className="cu-load" style={{ left: windows ? xOf(end) : OVW, width: 220, height: totalH }}>
                Couldn&apos;t load
                <button type="button" className="cu-ib" onClick={() => load(windows)}>Try again</button>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="cu-legend">
        <span className="cu-crit"><em />Overdue</span>
        <span className="cu-warn"><em />Due within 30 days</span>
        <span className="cu-plan"><em />Planned</span>
        <span className="cu-neu"><em />Watch list window</span>
      </div>
      {overdueHint && <div className="cu-hint" role="status">Overdue items are in Needs attention, just above</div>}

      {sel && !logFor && createPortal(
        <>
          <div className="fixed inset-0 z-40 bg-black/30" onClick={() => setSel(null)} />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="cu-ptitle"
            className={`sheet-panel cu-panel cu-${sel.status} fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[1040px] z-50 rounded-t-2xl bg-white shadow-xl animate-in slide-in-from-bottom duration-200 max-h-[80dvh] overflow-y-auto flex flex-col pb-[env(safe-area-inset-bottom)]`}
            onKeyDown={(e) => { if (e.key === "Escape") setSel(null); }}
          >
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 sticky top-0 bg-white">
              <h3 id="cu-ptitle" className="flex items-center gap-2 text-base font-semibold text-slate-900">
                {(() => { const I = laneOf(sel.lane).Icon; return <I size={16} className="text-ocean-600" />; })()}
                {laneOf(sel.lane).name}
              </h3>
              <button type="button" onClick={() => setSel(null)} className="tap-target rounded-full text-slate-400 hover:text-slate-700" aria-label="Close" autoFocus>
                <X size={18} />
              </button>
            </div>
            <div className="px-4 py-5 flex flex-col gap-4">
              <div><span className="cu-bdg">{STATUS_LABEL[sel.status]}</span></div>
              <h4 className="cu-ptitle">{sel.title}</h4>
              <div className="grid grid-cols-2 gap-2.5">
                <div className="cu-fact"><small>{sel.lane === "watch" ? "WINDOW" : "DATE"}</small><b>{sel.lane === "watch" ? sel.sub : fmtShort(sel.date)}</b></div>
                <div className="cu-fact"><small>WHEN</small><b>{relText(sel)}</b></div>
                <div className="cu-fact"><small>{sel.lane === "inv" || sel.lane === "exp" ? "STOCK" : sel.lane === "watch" ? "TARGET" : "SYSTEM"}</small><b>{sel.sub}</b></div>
                <div className="cu-fact"><small>SOURCE</small><b>{laneOf(sel.lane).sub}</b></div>
              </div>
              <p className="text-sm" style={{ color: "var(--color-navy-500)" }}>{sel.why}</p>
            </div>
            <div className="mt-auto flex gap-2.5 border-t border-slate-100 px-4 py-3.5">
              {sel.lane === "maint" && sel.componentId && (
                <button type="button" className="cu-btn cu-btn-ghost" onClick={() => setLogFor(sel.componentId ?? null)}>Log it</button>
              )}
              <Link href={sel.href} className="cu-btn cu-btn-navy" onClick={() => setSel(null)}>Open item</Link>
            </div>
          </div>
        </>,
        document.body
      )}

      {logFor && createPortal(
        <LogMaintenanceSheet
          boatId={boatId}
          componentId={logFor}
          components={components}
          inventoryOptions={inventoryOptions}
          onClose={() => setLogFor(null)}
          onSaved={() => {
            setLogFor(null);
            setSel(null);
            setItems([]);
            setOverdue(null);
            setWindows(0);
            load(0);
            router.refresh();
          }}
        />,
        document.body
      )}
    </section>
  );
}
