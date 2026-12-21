/**
 * Format a decimal number of hours as whole hours, the way engine hours are
 * read off an hour meter: 14.9 → "15h", 1240.2 → "1,240h", 3 → "3h".
 * Rounded to the nearest hour; anything above zero but under half an hour
 * shows as "<1h" so a short run doesn't look like nothing was logged.
 * Use for every hours value shown to users (trip time, engine hours,
 * hours since service, meter readings). Inputs still accept decimals.
 */
export function formatHours(hours: number | string | null | undefined, empty = "—"): string {
  if (hours == null || hours === "") return empty;
  const n = typeof hours === "string" ? parseFloat(hours) : hours;
  if (!Number.isFinite(n)) return empty;
  const abs = Math.abs(n);
  if (abs === 0) return "0h";
  const sign = n < 0 ? "-" : "";
  if (abs < 0.5) return `${sign}<1h`;
  return `${sign}${Math.round(abs).toLocaleString("en-NZ")}h`;
}

/** Whole hours as a bare number for "N engine hours" phrases: 1240.2 → "1,240". */
export function roundHours(hours: number | null | undefined): string {
  if (hours == null || !Number.isFinite(hours)) return "—";
  return Math.round(hours).toLocaleString("en-NZ");
}
