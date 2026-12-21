/**
 * "Coming up" timeline: turns component health, inventory and watch items into
 * dated items in four lanes. Pure functions so the API route and tests share them.
 * Dates are plain YYYY-MM-DD strings; day maths is done in UTC to avoid DST drift.
 */

export type ComingUpLane = "maint" | "inv" | "watch" | "exp";
export type ComingUpStatus = "warn" | "plan" | "neu";

export type ComingUpItem = {
  key: string;
  lane: ComingUpLane;
  title: string;
  /** Short context: system, stock left, or watch window. */
  sub: string;
  date: string;
  /** Watch list windows only: end of the window (null = open-ended). */
  end?: string | null;
  status: ComingUpStatus;
  why: string;
  href: string;
  componentId?: string | null;
};

export type ComingUpOverdue = Record<Exclude<ComingUpLane, "watch">, string[]>;

export type ComingUpSource = {
  components: {
    component_id: string;
    component_name: string;
    system_name: string | null;
    status: string | null;
    predicted_due_date: string | null;
    repeat_days: number | null;
  }[];
  inventory: {
    id: string;
    name: string;
    quantity: number | null;
    unit: string | null;
    minimum_quantity: number | null;
    is_critical: boolean;
    expiry_date: string | null;
    component_id: string | null;
  }[];
  watch: { id: string; title: string; target_period: string | null; component_name: string | null }[];
};

/** Days before a job that a spare should be ordered. */
export const REORDER_LEAD_DAYS = 21;
/** Within this many days an item shows amber, after it blue. */
export const SOON_DAYS = 30;
/** Each load covers this many days. */
export const WINDOW_DAYS = 183;
/** Never project further than this (about 4 years). */
const MAX_DAYS = WINDOW_DAYS * 8;

const DAY = 86_400_000;
const toMs = (d: string) => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10));
export const addDays = (d: string, n: number) => new Date(toMs(d) + n * DAY).toISOString().slice(0, 10);
export const daysBetween = (a: string, b: string) => Math.round((toMs(b) - toMs(a)) / DAY);

function statusFor(today: string, date: string): ComingUpStatus {
  return daysBetween(today, date) <= SOON_DAYS ? "warn" : "plan";
}

function everyText(days: number) {
  if (days % 365 === 0) return days === 365 ? "every year" : `every ${days / 365} years`;
  if (days >= 56 && days % 30 === 0) return `every ${days / 30} months`;
  if (days >= 60) return `about every ${Math.round(days / 30.4)} months`;
  if (days % 7 === 0) return days === 7 ? "every week" : `every ${days / 7} weeks`;
  return `every ${days} days`;
}

/** Dates a component's job falls on, from today up to the projection limit. */
function occurrences(today: string, c: ComingUpSource["components"][number]) {
  const out: { date: string; repeat: boolean }[] = [];
  if (!c.predicted_due_date) return { overdue: false, out };
  const limit = addDays(today, MAX_DAYS);
  let date = c.predicted_due_date;
  const overdue = date < today || c.status?.toLowerCase() === "overdue";
  if (overdue) {
    // Overdue jobs live in Needs attention; assume they are done today and project from there.
    if (!c.repeat_days) return { overdue, out };
    date = addDays(today, c.repeat_days);
  } else {
    out.push({ date, repeat: false });
    if (!c.repeat_days) return { overdue, out };
    date = addDays(date, c.repeat_days);
  }
  while (date < limit && out.length < 60) {
    out.push({ date, repeat: true });
    date = addDays(date, c.repeat_days);
  }
  return { overdue, out };
}

const WATCH_WINDOWS: Record<string, { label: string; start: number; len: number | null }> = {
  this_week: { label: "This week", start: 0, len: 6 },
  this_month: { label: "This month", start: 0, len: 30 },
  soon: { label: "Soon", start: 0, len: 90 },
  future: { label: "Future", start: 150, len: null },
};

/**
 * Items whose date falls in [from, to). The first window (from === today) also
 * carries low stock "order now" items and the watch list windows.
 */
export function buildComingUp(src: ComingUpSource, today: string, from: string, to: string) {
  const items: ComingUpItem[] = [];
  const overdue: ComingUpOverdue = { maint: [], inv: [], exp: [] };
  const first = from <= today;
  const inWindow = (d: string) => d >= from && d < to;

  const jobDates = new Map<string, { date: string }[]>();

  for (const c of src.components) {
    if (c.status?.toLowerCase() === "unknown") continue;
    const { overdue: isOver, out } = occurrences(today, c);
    if (isOver) overdue.maint.push(c.component_name);
    jobDates.set(c.component_id, out);
    for (const o of out) {
      if (!inWindow(o.date)) continue;
      const every = c.repeat_days ? ` Comes round ${everyText(c.repeat_days)}.` : "";
      items.push({
        key: `m:${c.component_id}:${o.date}`,
        lane: "maint",
        title: c.component_name,
        sub: c.system_name ?? "Maintenance",
        date: o.date,
        status: statusFor(today, o.date),
        why: (o.repeat
          ? "Next time round, counted from when the job before it is done (overdue jobs counted from today)."
          : "Predicted from the service interval and your recent engine use.") + every,
        href: `/components/${c.component_id}`,
        componentId: c.component_id,
      });
    }
  }

  for (const i of src.inventory) {
    const qty = Number(i.quantity ?? 0);
    const min = Number(i.minimum_quantity ?? 0);
    const unit = i.unit ? ` ${i.unit}` : "";
    const low = (min > 0 && qty < min) || (i.is_critical && qty <= 0);

    if (i.expiry_date) {
      if (i.expiry_date < today) overdue.exp.push(i.name);
      else if (inWindow(i.expiry_date)) {
        items.push({
          key: `e:${i.id}`,
          lane: "exp",
          title: i.name,
          sub: `${qty}${unit} on board`,
          date: i.expiry_date,
          status: statusFor(today, i.expiry_date),
          why: "Expiry date recorded on the inventory item. Replace or service it before then.",
          href: `/inventory/${i.id}`,
        });
      }
    }

    if (low) {
      if (first) {
        items.push({
          key: `i:${i.id}:now`,
          lane: "inv",
          title: `Order ${i.name}`,
          sub: `${qty}${unit} left`,
          date: today,
          status: "warn",
          why: `Stock is below the minimum of ${min || 1}${unit}. Order now.`,
          href: `/inventory/${i.id}`,
        });
      }
      continue;
    }

    // Spares for a linked job: order ahead of the first job that would leave you short.
    if (!i.component_id) continue;
    const jobs = jobDates.get(i.component_id) ?? [];
    const k = jobs.findIndex((_, n) => qty - n < 1 + min);
    if (k < 0) continue;
    const job = jobs[k];
    let date = addDays(job.date, -REORDER_LEAD_DAYS);
    if (date < today) date = today;
    if (!inWindow(date)) continue;
    const comp = src.components.find((c) => c.component_id === i.component_id)?.component_name ?? "the linked job";
    items.push({
      key: `i:${i.id}:${job.date}`,
      lane: "inv",
      title: `Order ${i.name}`,
      sub: `${qty}${unit} in stock`,
      date,
      status: statusFor(today, date),
      why: `Needed for ${comp} on ${job.date.split("-").reverse().join("/")}. ${k === 0 ? "You don't have enough in stock for it" : `You have enough for the next ${k === 1 ? "job" : `${k} jobs`}, then none`}. Order ${REORDER_LEAD_DAYS} days before the job.`,
      href: `/inventory/${i.id}`,
    });
  }

  if (first) {
    for (const w of src.watch) {
      const win = WATCH_WINDOWS[w.target_period ?? ""] ?? { label: "No target", start: 150, len: null };
      items.push({
        key: `w:${w.id}`,
        lane: "watch",
        title: w.title,
        sub: win.label,
        date: addDays(today, win.start),
        end: win.len != null ? addDays(today, win.len) : null,
        status: "neu",
        why: `Watch list item${w.component_name ? ` for ${w.component_name}` : ""}, target: ${win.label.toLowerCase()}. Watch items have no exact date, so the bar shows the window.`,
        href: "/maintenance#watch-list",
      });
    }
  }

  items.sort((a, b) => a.date.localeCompare(b.date));
  return { items, overdue: first ? overdue : null };
}
