import { createClient } from "@/lib/supabase/server";
import { SupabaseClient } from "@supabase/supabase-js";
import type {
  ComponentDetail,
  MaintenanceHistoryRow,
} from "@/lib/components/queries";

export type ComponentHealthSummary = {
  status: "ok" | "due_soon" | "overdue" | "unknown";
  score: number | null;
  lastServiceDate: string | null;
  lastServiceEngineHours: number | null;
  hoursSinceService: number | null;
  daysSinceService: number | null;
  predictedDueDate: string | null;
  reasons: string[];
};

function daysBetween(fromIso: string, toDate = new Date()) {
  const from = new Date(fromIso);
  const diffMs = toDate.getTime() - from.getTime();
  return Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)));
}

// Convert years + months + days into a total day count for ratio calculations.
function totalIntervalDays(
  years: number | null,
  months: number | null,
  days: number | null
): number | null {
  const total =
    (years ?? 0) * 365 + (months ?? 0) * 30 + (days ?? 0);
  return total > 0 ? total : null;
}

type TripForHealth = { started_at: string | null; engine_hours_delta: number };

export function getComponentHealthSummary(
  component: ComponentDetail,
  maintenanceHistory: MaintenanceHistoryRow[],
  trips: TripForHealth[]
): ComponentHealthSummary {
  // Only events that count toward the service interval (exclude minor/informational logs)
  const servicingHistory = maintenanceHistory.filter((e) => !e.exclude_from_service_interval);
  const latestService = servicingHistory[0] ?? null;
  // Fall back to install_date when no maintenance has been recorded yet,
  // so the service interval counts from when the component was fitted.
  const lastServiceDate = latestService?.performed_at ?? component.install_date ?? null;
  const lastServiceEngineHours =
    latestService?.engine_hours_at_service ?? null;

  const daysSinceService =
    lastServiceDate ? daysBetween(lastServiceDate) : null;

  // Sum engine hours from trips on or after the last service date.
  // Slice to YYYY-MM-DD to handle full ISO timestamps vs bare date strings.
  const serviceDay = lastServiceDate?.slice(0, 10) ?? null;
  const hoursSinceService = serviceDay != null
    ? trips
        .filter((t) => t.started_at != null && t.started_at.slice(0, 10) > serviceDay)
        .reduce((sum, t) => sum + (t.engine_hours_delta ?? 0), 0)
    : null;

  const reasons: string[] = [];

  const dayInterval = totalIntervalDays(
    component.service_interval_years ?? null,
    component.service_interval_months ?? null,
    component.service_interval_days
  );
  const hourInterval = component.service_interval_engine_hours;

  let dayRatio: number | null = null;
  let hourRatio: number | null = null;

  if (dayInterval && dayInterval > 0 && daysSinceService != null) {
    dayRatio = daysSinceService / dayInterval;
  }

  if (hourInterval && hourInterval > 0 && hoursSinceService != null) {
    hourRatio = hoursSinceService / hourInterval;
  }

  const maxRatio = Math.max(dayRatio ?? 0, hourRatio ?? 0);

  if (!lastServiceDate && lastServiceEngineHours == null) {
    return {
      status: "unknown",
      score: null,
      lastServiceDate: null,
      lastServiceEngineHours: null,
      hoursSinceService,
      daysSinceService,
      predictedDueDate: null,
      reasons: ["No service history or install date recorded yet."],
    };
  }

  if (dayRatio != null && dayRatio >= 1) {
    reasons.push("Past time-based service interval.");
  } else if (dayRatio != null && dayRatio >= 0.85) {
    reasons.push("Approaching time-based service interval.");
  }

  if (hourRatio != null && hourRatio >= 1) {
    reasons.push("Past engine-hour service interval.");
  } else if (hourRatio != null && hourRatio >= 0.85) {
    reasons.push("Approaching engine-hour service interval.");
  }

  let status: ComponentHealthSummary["status"] = "ok";
  if (maxRatio >= 1) status = "overdue";
  else if (maxRatio >= 0.85) status = "due_soon";

  let score: number | null = null;
  if (maxRatio > 0) {
    score = Math.max(0, Math.min(100, Math.round(100 - maxRatio * 100)));
  } else {
    score = 100;
  }

  // Predicted due date: whichever threshold (time or hours) is reached first.
  let predictedDueDate: string | null = null;
  if (lastServiceDate && dayInterval && dayInterval > 0) {
    const due = new Date(lastServiceDate);
    due.setDate(due.getDate() + dayInterval);
    predictedDueDate = due.toISOString().slice(0, 10);
  }
  if (
    hourInterval && hourInterval > 0 &&
    hoursSinceService != null && hoursSinceService > 0 &&
    daysSinceService != null && daysSinceService > 0
  ) {
    const hoursRemaining = hourInterval - hoursSinceService;
    if (hoursRemaining > 0) {
      // only set hours-based prediction when not yet overdue on hours
      const hoursPerDay = hoursSinceService / daysSinceService;
      const daysUntil = Math.round(hoursRemaining / hoursPerDay);
      const hoursBased = new Date();
      hoursBased.setDate(hoursBased.getDate() + daysUntil);
      const hoursBasedStr = hoursBased.toISOString().slice(0, 10);
      if (predictedDueDate === null || hoursBasedStr < predictedDueDate) {
        predictedDueDate = hoursBasedStr;
      }
    }
  }

  return {
    status,
    score,
    lastServiceDate,
    lastServiceEngineHours,
    hoursSinceService,
    daysSinceService,
    predictedDueDate,
    reasons: reasons.length ? reasons : ["Within service interval."],
  };
}

// ---------------------------------------------------------------------------
// Boat-level health — replaces the get_boat_health RPC so all pages use the
// same algorithm as the component detail page.
// ---------------------------------------------------------------------------

export type BoatHealthRow = {
  component_id: string;
  component_name: string;
  system_name: string | null;
  risk_score: number | null;
  status: string | null;
  hours_since_service: number | null;
  hours_until_due: number | null;
  months_until_due: number | null;
  predicted_due_date: string | null;
  /** How often the job comes round, in days (time interval, or engine-hour interval at recent usage). Null if unknown. */
  repeat_days: number | null;
};

export type BoatHealthPenalties = {
  /** Unlinked inventory stock/expiry issues (0 if none). */
  inventory: number;
  /** Inactivity penalty based on days since last trip/maintenance/visit (0 if none). */
  inactivity: number;
  /** "due soon" | "overdue" | null — severity of the inactivity penalty. */
  inactivityStatus: "due soon" | "overdue" | null;
  /** Penalty for unresolved maintenance watch items left too long (0 if none). */
  watchItems: number;
  /** Count of watch items contributing to the penalty (open 7+ days). */
  watchItemCount: number;
  /** All open (unresolved) watch items, however recent. */
  watchItemOpenCount: number;
};

export type BoatHealth = {
  /** Real component rows only — no synthetic entries. */
  components: BoatHealthRow[];
  /** Direct score deductions applied after averaging component risk. */
  penalties: BoatHealthPenalties;
};

export async function getBoatHealth(boatId: string, supabaseClient?: SupabaseClient): Promise<BoatHealth> {
  const supabase = supabaseClient ?? await createClient();

  // Only fetch trips from the last 3 years — enough for any realistic service interval
  const threeYearsAgo = new Date();
  threeYearsAgo.setFullYear(threeYearsAgo.getFullYear() - 3);
  const threeYearsAgoStr = threeYearsAgo.toISOString().slice(0, 10);

  const [{ data: componentsData }, { data: tripsData }, { data: inventoryData }, { data: latestTripData }, { data: latestMaintenanceData }, { data: latestCheckinData }, { data: watchItemsData }, { data: eventsData }] = await Promise.all([
    supabase
      .from("components")
      .select("id, name, install_date, service_interval_years, service_interval_months, service_interval_days, service_interval_engine_hours, system:systems(id, name)")
      .eq("boat_id", boatId)
      .order("name"),
    supabase
      .from("trips")
      .select("started_at, engine_hours_delta")
      .eq("boat_id", boatId)
      .not("engine_hours_delta", "is", null)
      .gte("started_at", threeYearsAgoStr)
      .order("started_at", { ascending: true }),
    supabase
      .from("inventory_items")
      .select("component_id, quantity, minimum_quantity, is_critical, expiry_date")
      .eq("boat_id", boatId),
    supabase
      .from("trips")
      .select("started_at")
      .eq("boat_id", boatId)
      .not("started_at", "is", null)
      .order("started_at", { ascending: false })
      .limit(1),
    supabase
      .from("maintenance_events")
      .select("performed_at, components!inner(boat_id)")
      .eq("components.boat_id", boatId)
      .not("performed_at", "is", null)
      .order("performed_at", { ascending: false })
      .limit(1),
    supabase
      .from("boat_checkins")
      .select("checked_at")
      .eq("boat_id", boatId)
      .order("checked_at", { ascending: false })
      .limit(1),
    supabase
      .from("maintenance_watch_items")
      .select("created_at")
      .eq("boat_id", boatId)
      .is("resolved_at", null),
    supabase
      .from("maintenance_events")
      .select("component_id, performed_at, engine_hours_at_service, components!inner(boat_id)")
      .eq("components.boat_id", boatId)
      .not("performed_at", "is", null)
      .order("performed_at", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false }),
  ]);

  if (!componentsData || componentsData.length === 0) return { components: [], penalties: { inventory: 0, inactivity: 0, inactivityStatus: null, watchItems: 0, watchItemCount: 0, watchItemOpenCount: 0 } };

  type TripRow = { started_at: string | null; engine_hours_delta: number };
  const trips = (tripsData ?? []) as TripRow[];

  // Build a map of component_id → worst stock + expiry penalty
  type InventoryRow = { component_id: string | null; quantity: number | null; minimum_quantity: number | null; is_critical: boolean; expiry_date: string | null };
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const in90Days = new Date(today);
  in90Days.setDate(in90Days.getDate() + 90);
  const in30Days = new Date(today);
  in30Days.setDate(in30Days.getDate() + 30);

  const stockPenaltyMap = new Map<string, number>();
  let boatUnlinkedPenalty = 0; // stock + expiry penalties for items not linked to a component

  for (const item of ((inventoryData ?? []) as InventoryRow[])) {
    const qty = Number(item.quantity ?? 0);
    const min = Number(item.minimum_quantity ?? 0);
    const isCritical = item.is_critical;

    // Stock penalty — critical items carry double the weight
    let stockPenalty = 0;
    if (min > 0 && qty === 0) stockPenalty = isCritical ? 40 : 25;       // out of stock
    else if (min > 0 && qty < min) stockPenalty = isCritical ? 25 : 15;  // below minimum
    else if (min > 0 && qty === min) stockPenalty = isCritical ? 10 : 5; // at minimum

    // Expiry penalty
    let expiryPenalty = 0;
    if (item.expiry_date) {
      const expiry = new Date(item.expiry_date);
      expiry.setHours(0, 0, 0, 0);
      if (expiry < today) expiryPenalty = isCritical ? 40 : 25;         // expired
      else if (expiry <= in30Days) expiryPenalty = isCritical ? 25 : 15; // expires within 30 days
      else if (expiry <= in90Days) expiryPenalty = isCritical ? 10 : 5;  // expires within 90 days
    }

    const totalPenalty = stockPenalty + expiryPenalty;
    if (!totalPenalty) continue;

    if (item.component_id) {
      const current = stockPenaltyMap.get(item.component_id) ?? 0;
      stockPenaltyMap.set(item.component_id, current + totalPenalty);
    } else {
      // Unlinked items still affect overall boat health (both stock and expiry)
      boatUnlinkedPenalty += totalPenalty;
    }
  }

  type EventRow = { component_id: string; performed_at: string | null; engine_hours_at_service: number | null };
  const latestEvent = new Map<string, EventRow>();
  for (const e of ((eventsData ?? []) as EventRow[])) {
    if (!latestEvent.has(e.component_id)) latestEvent.set(e.component_id, e);
  }

  const componentRows = (componentsData as Record<string, unknown>[]).map((c) => {
    const systemArr = c.system as { id: string; name: string }[] | { id: string; name: string } | null;
    const system = Array.isArray(systemArr) ? systemArr[0] : systemArr;

    const event = latestEvent.get(c.id as string) ?? null;
    // Fall back to install_date when no maintenance has been recorded yet.
    const lastServiceDate = event?.performed_at ?? (c.install_date as string | null) ?? null;

    const daysSinceService = lastServiceDate ? daysBetween(lastServiceDate) : null;

    // Sum engine hours from trips strictly after the last service date.
    const serviceDay = lastServiceDate?.slice(0, 10) ?? null;
    const hoursSinceService = serviceDay != null
      ? trips
          .filter((t) => t.started_at != null && t.started_at.slice(0, 10) > serviceDay)
          .reduce((sum, t) => sum + (t.engine_hours_delta ?? 0), 0)
      : null;

    const dayInterval = totalIntervalDays(
      (c.service_interval_years as number | null) ?? null,
      (c.service_interval_months as number | null) ?? null,
      (c.service_interval_days as number | null) ?? null
    );
    const hourInterval = (c.service_interval_engine_hours as number | null) ?? null;

    let dayRatio: number | null = null;
    let hourRatio: number | null = null;
    if (dayInterval && dayInterval > 0 && daysSinceService != null) dayRatio = daysSinceService / dayInterval;
    if (hourInterval && hourInterval > 0 && hoursSinceService != null) hourRatio = hoursSinceService / hourInterval;

    const maxRatio = Math.max(dayRatio ?? 0, hourRatio ?? 0);

    // Stock penalty for linked inventory items (0–25 points)
    const stockPenalty = stockPenaltyMap.get(c.id as string) ?? 0;

    let status: string;
    let risk_score: number | null;

    if (!lastServiceDate) {
      status = "unknown";
      // Still apply stock penalty even when service history is missing
      risk_score = stockPenalty > 0 ? stockPenalty : null;
    } else {
      // Only contribute risk when approaching or past the service interval.
      // "OK" components (ratio < 0.85) score 0 — the health score should
      // read 100 when everything is fine, not decay passively over time.
      // Due soon (0.85–1.0): linear 0→100. Overdue (>1.0): quadratic
      // escalation so being long overdue hurts significantly more.
      let baseScore = 0;
      if (maxRatio >= 1) {
        baseScore = Math.round(100 * maxRatio * maxRatio);
      } else if (maxRatio >= 0.85) {
        // Scale from 0 at 85% to 100 at 100% of interval
        baseScore = Math.round(((maxRatio - 0.85) / 0.15) * 100);
      }
      risk_score = baseScore + stockPenalty;
      // Status reflects maintenance interval only — inventory penalties affect risk_score
      // but not the maintenance status label (inventory issues are surfaced separately).
      if (maxRatio >= 1) {
        status = "overdue";
      } else if (maxRatio >= 0.85) {
        status = "due soon";
      } else {
        status = "ok";
      }
    }

    const hours_until_due =
      hourInterval != null && hoursSinceService != null ? hourInterval - hoursSinceService : null;
    const months_until_due =
      dayInterval != null && daysSinceService != null
        ? Math.ceil((dayInterval - daysSinceService) / 30)
        : null;

    // Predicted due date: whichever threshold (time or hours) is reached first.
    let predicted_due_date: string | null = null;

    // Time-based: last service date + day interval
    if (lastServiceDate && dayInterval != null) {
      const due = new Date(lastServiceDate);
      due.setDate(due.getDate() + dayInterval);
      predicted_due_date = due.toISOString().slice(0, 10);
    }

    // Hours-based: extrapolate from current usage rate (hours/day since last service)
    if (
      hourInterval != null &&
      hours_until_due != null && hours_until_due > 0 &&
      hoursSinceService != null && hoursSinceService > 0 &&
      daysSinceService != null && daysSinceService > 0
    ) {
      const hoursPerDay = hoursSinceService / daysSinceService;
      const daysUntilHoursDue = Math.round(hours_until_due / hoursPerDay);
      const hoursBased = new Date();
      hoursBased.setDate(hoursBased.getDate() + daysUntilHoursDue);
      const hoursBasedStr = hoursBased.toISOString().slice(0, 10);
      if (predicted_due_date === null || hoursBasedStr < predicted_due_date) {
        predicted_due_date = hoursBasedStr;
      }
    }

    return {
      component_id: c.id as string,
      component_name: c.name as string,
      system_name: system?.name ?? null,
      risk_score,
      status,
      hours_since_service: hoursSinceService,
      hours_until_due,
      months_until_due,
      predicted_due_date,
      repeat_days: (() => {
        const opts: number[] = [];
        if (dayInterval != null && dayInterval > 0) opts.push(dayInterval);
        if (hourInterval != null && hourInterval > 0 && hoursSinceService != null && hoursSinceService > 0 && daysSinceService != null && daysSinceService > 0) {
          opts.push(Math.round(hourInterval / (hoursSinceService / daysSinceService)));
        }
        const r = opts.length ? Math.min(...opts) : null;
        return r != null && r >= 7 ? r : null;
      })(),
    };
  });

  // Inactivity penalty — penalise when the boat hasn't been visited, used, or
  // serviced recently. "Last activity" = latest of: trip, maintenance event, check-in.
  const lastTripDate = (latestTripData?.[0] as { started_at: string } | undefined)?.started_at ?? null;
  const lastMaintenanceDate = (latestMaintenanceData?.[0] as { performed_at: string } | undefined)?.performed_at ?? null;
  const lastCheckinDate = (latestCheckinData?.[0] as { checked_at: string } | undefined)?.checked_at ?? null;

  const activityDates = [lastTripDate, lastMaintenanceDate, lastCheckinDate]
    .filter((d): d is string => d != null)
    .map((d) => d.slice(0, 10))
    .sort()
    .reverse();

  let inactivityPenalty = 0;
  let inactivityStatus: BoatHealthPenalties["inactivityStatus"] = null;

  if (activityDates.length > 0) {
    const daysSinceActivity = daysBetween(activityDates[0]);
    if (daysSinceActivity >= 90) {
      inactivityPenalty = 60;
      inactivityStatus = "overdue";
    } else if (daysSinceActivity >= 60) {
      inactivityPenalty = 35;
      inactivityStatus = "due soon";
    } else if (daysSinceActivity >= 30) {
      inactivityPenalty = 15;
      inactivityStatus = "due soon";
    }
  }

  // Watch item penalty — unresolved items left too long drag down health.
  // 7–29 days: −5 each, 30–59 days: −10 each, 60+ days: −20 each. Capped at 40.
  let watchItemPenalty = 0;
  let watchItemCount = 0;
  for (const item of watchItemsData ?? []) {
    const days = daysBetween((item as { created_at: string }).created_at);
    if (days >= 60) { watchItemPenalty += 20; watchItemCount++; }
    else if (days >= 30) { watchItemPenalty += 10; watchItemCount++; }
    else if (days >= 7) { watchItemPenalty += 5; watchItemCount++; }
  }
  watchItemPenalty = Math.min(watchItemPenalty, 40);

  return {
    components: componentRows,
    penalties: {
      inventory: Math.min(boatUnlinkedPenalty, 100),
      inactivity: inactivityPenalty,
      inactivityStatus,
      watchItems: watchItemPenalty,
      watchItemCount,
      watchItemOpenCount: (watchItemsData ?? []).length,
    },
  };
}
