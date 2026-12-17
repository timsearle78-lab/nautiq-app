/**
 * Format a decimal number of hours as "Hh Mm" — e.g. 14.9 → "14h 54m",
 * 0.25 → "15m", 3 → "3h", 1234.5 → "1,234h 30m".
 * Use for every hours value shown to users (trip time, engine hours,
 * hours since service, meter readings). Inputs still accept decimals.
 */
export function formatHours(hours: number | string | null | undefined, empty = "—"): string {
  if (hours == null || hours === "") return empty;
  const n = typeof hours === "string" ? parseFloat(hours) : hours;
  if (!Number.isFinite(n)) return empty;
  const sign = n < 0 ? "-" : "";
  const totalMinutes = Math.round(Math.abs(n) * 60);
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  if (h === 0 && m === 0) return "0h";
  if (h === 0) return `${sign}${m}m`;
  const hStr = h.toLocaleString("en-NZ");
  return m === 0 ? `${sign}${hStr}h` : `${sign}${hStr}h ${m}m`;
}
