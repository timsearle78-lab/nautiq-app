import { redirect } from "next/navigation";
import { unstable_noStore as noStore } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getSelectedBoatId } from "@/lib/selected-boat";
import { getUser, getUserBoats } from "@/lib/supabase/cached-queries";
import { AddTripButton } from "@/components/trips/add-trip-button";
import { EngineHoursChart } from "@/components/trips/engine-hours-chart";
import { TripList } from "@/components/trips/trip-list";
import { fetchTripPage, TRIPS_PAGE_SIZE, type TripListRow } from "@/lib/trips-list";
import { formatHours } from "@/lib/format-hours";


export const dynamic = "force-dynamic";

/** Just the fields the chart and stat cards need. */
type TripStatRow = {
  started_at: string | null;
  ended_at: string | null;
  engine_hours_delta: number | null;
};

function startOf(unit: "week" | "month" | "year"): Date {
  const d = new Date();
  if (unit === "year") {
    return new Date(d.getFullYear(), 0, 1, 0, 0, 0, 0);
  }
  if (unit === "month") {
    return new Date(d.getFullYear(), d.getMonth(), 1, 0, 0, 0, 0);
  }
  // week: Monday
  const day = d.getDay(); // 0=Sun
  const diff = (day === 0 ? -6 : 1 - day);
  const monday = new Date(d.getFullYear(), d.getMonth(), d.getDate() + diff, 0, 0, 0, 0);
  return monday;
}

function sumEngineHours(trips: TripStatRow[], since: Date) {
  return trips
    .filter((t) => t.started_at && new Date(t.started_at) >= since)
    .reduce((s, t) => s + (t.engine_hours_delta ?? 0), 0);
}

function sumDurationHours(trips: TripStatRow[], since: Date) {
  return trips
    .filter((t) => t.started_at && new Date(t.started_at) >= since && t.ended_at)
    .reduce((s, t) => {
      const ms = new Date(t.ended_at!).getTime() - new Date(t.started_at!).getTime();
      return s + ms / 3_600_000;
    }, 0);
}

function countTrips(trips: TripStatRow[], since: Date) {
  return trips.filter((t) => t.started_at && new Date(t.started_at) >= since).length;
}

function fmtHours(h: number) {
  return formatHours(h);
}

type StatCardProps = { label: string; week: string; month: string; year: string };
function StatCard({ label, week, month, year }: StatCardProps) {
  return (
    <div className="card p-4">
      <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.08em", color: "var(--color-navy-mute)", textTransform: "uppercase", marginBottom: 12 }}>{label}</div>
      <div className="grid grid-cols-3 gap-2 text-center">
        <div>
          <div style={{ fontSize: 20, fontWeight: 800, color: "var(--color-navy-700)" }}>{week}</div>
          <div style={{ fontSize: 11, color: "var(--color-navy-mute)", marginTop: 2 }}>This week</div>
        </div>
        <div style={{ borderLeft: "1.5px solid #DBE3EA", borderRight: "1.5px solid #DBE3EA" }}>
          <div style={{ fontSize: 20, fontWeight: 800, color: "var(--color-navy-700)" }}>{month}</div>
          <div style={{ fontSize: 11, color: "var(--color-navy-mute)", marginTop: 2 }}>This month</div>
        </div>
        <div>
          <div style={{ fontSize: 20, fontWeight: 800, color: "var(--color-navy-700)" }}>{year}</div>
          <div style={{ fontSize: 11, color: "var(--color-navy-mute)", marginTop: 2 }}>This year</div>
        </div>
      </div>
    </div>
  );
}

export default async function TripsPage() {
  noStore();

  const [user, boatsData, boatId, supabase] = await Promise.all([
    getUser(),
    getUserBoats(),
    getSelectedBoatId(),
    createClient(),
  ]);

  if (!user) redirect("/login");

  const boats = boatsData as { id: string; name: string }[];
  const boat = boats.find((b) => b.id === boatId) ?? boats[0] ?? null;

  // The chart covers the last 12 months and the stat cards this week, month and year,
  // so only trips since the earlier of those two dates are needed for the summary.
  // The list itself shows the first batch and loads more as you scroll.
  const now = new Date();
  const chartStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11, 1));
  const yearStartForQuery = startOf("year");
  const summarySince = chartStart < yearStartForQuery ? chartStart : yearStartForQuery;

  let trips: TripStatRow[] = [];
  let firstPage: TripListRow[] = [];
  let totalTrips = 0;
  if (boat) {
    const [statsRes, countRes, page] = await Promise.all([
      supabase
        .from("trips")
        .select("started_at, ended_at, engine_hours_delta")
        .eq("boat_id", boat.id)
        .gte("started_at", summarySince.toISOString()),
      supabase
        .from("trips")
        .select("id", { count: "exact", head: true })
        .eq("boat_id", boat.id),
      fetchTripPage(supabase, boat.id, 0, TRIPS_PAGE_SIZE),
    ]);
    trips = (statsRes.data ?? []) as TripStatRow[];
    totalTrips = countRes.count ?? page.length;
    firstPage = page;
  }

  // Build 12-month engine-hours chart data
  const chartBars = Array.from({ length: 12 }, (_, i) => {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11 + i, 1));
    const y = d.getUTCFullYear();
    const m = d.getUTCMonth();
    const hours = trips
      .filter((t) => {
        if (!t.started_at || t.engine_hours_delta == null) return false;
        const td = new Date(t.started_at);
        return td.getUTCFullYear() === y && td.getUTCMonth() === m;
      })
      .reduce((s, t) => s + (t.engine_hours_delta ?? 0), 0);
    return {
      label: d.toLocaleDateString(undefined, { month: "short" }),
      hours: Math.round(hours * 10) / 10,
      isCurrent: y === now.getUTCFullYear() && m === now.getUTCMonth(),
    };
  });

  const weekStart = startOf("week");
  const monthStart = startOf("month");
  const yearStart = startOf("year");

  const engineHours = {
    week: fmtHours(sumEngineHours(trips, weekStart)),
    month: fmtHours(sumEngineHours(trips, monthStart)),
    year: fmtHours(sumEngineHours(trips, yearStart)),
  };

  const timeOnWater = {
    week: fmtHours(sumDurationHours(trips, weekStart)),
    month: fmtHours(sumDurationHours(trips, monthStart)),
    year: fmtHours(sumDurationHours(trips, yearStart)),
  };

  const tripCount = {
    week: String(countTrips(trips, weekStart)),
    month: String(countTrips(trips, monthStart)),
    year: String(countTrips(trips, yearStart)),
  };

  return (
    <main className="space-y-5">
      {/* Navy page hero */}
      <div className="w-full px-4 pt-5 pb-5" style={{ background: "var(--color-navy-700)" }}>
        <div className="flex items-center justify-between gap-3">
          <div>
            <h1 style={{ fontSize: 28, fontWeight: 800, color: "#FFFFFF", lineHeight: 1.1 }}>Trips</h1>
            {boat && <p style={{ fontSize: 13, color: "rgba(255,255,255,0.5)", marginTop: 4 }}>{boat.name} · {totalTrips} total</p>}
          </div>
          {boat && <AddTripButton boatId={boat.id} />}
        </div>
      </div>

      <div className="px-4 space-y-4">
        {/* Engine hours chart */}
        <EngineHoursChart bars={chartBars} />

        {/* Stats */}
        <div className="space-y-3">
          <StatCard
            label="Engine hours"
            week={engineHours.week}
            month={engineHours.month}
            year={engineHours.year}
          />
          <StatCard
            label="Time on water"
            week={timeOnWater.week}
            month={timeOnWater.month}
            year={timeOnWater.year}
          />
          <StatCard
            label="Trips logged"
            week={tripCount.week}
            month={tripCount.month}
            year={tripCount.year}
          />
        </div>

        {/* Trip list: first batch here, more load as you scroll */}
        <TripList key={boat?.id ?? "none"} boatId={boat?.id ?? null} initialTrips={firstPage} total={totalTrips} />
      </div>
    </main>
  );
}
