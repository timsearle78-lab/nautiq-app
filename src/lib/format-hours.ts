/**
 * Format a decimal number of hours as "Dd Hh Mm" — e.g. 14.9 → "14h 54m",
 * 0.25 → "15m", 3 → "3h", 30.5 → "1d 6h 30m", 48 → "2d".
 * Zero parts are left out. A day is 24 hours.
 * Use for every hours value shown to users (trip time, engine hours,
 * hours since service, meter readings). Inputs still accept decimals.
 */
export function formatHours(hours: number | string | null | undefined, empty = "—"): string {
  if (hours == null || hours === "") return empty;
  const n = typeof hours === "string" ? parseFloat(hours) : hours;
  if (!Number.isFinite(n)) return empty;
  const totalMinutes = Math.round(Math.abs(n) * 60);
  if (totalMinutes === 0) return "0h";
  const d = Math.floor(totalMinutes / 1440);
  const h = Math.floor((totalMinutes % 1440) / 60);
  const m = totalMinutes % 60;
  const parts: string[] = [];
  if (d) parts.push(`${d.toLocaleString("en-NZ")}d`);
  if (h) parts.push(`${h}h`);
  if (m) parts.push(`${m}m`);
  return (n < 0 ? "-" : "") + parts.join(" ");
}
