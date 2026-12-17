/** Tidy a list of crew names: trimmed, no blanks or duplicates (ignoring case), max 20 names of 60 chars. */
export function cleanCrew(input: unknown): string[] {
  // Offline-queued trips send names as one newline-separated string
  if (typeof input === "string") input = input.split("\n");
  if (!Array.isArray(input)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of input) {
    const name = String(raw ?? "").trim().replace(/\s+/g, " ").slice(0, 60);
    if (!name) continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(name);
    if (out.length >= 20) break;
  }
  return out;
}

/** People on board: a whole number 0–999, or null when left blank. */
export function parsePob(input: unknown): number | null {
  if (input == null || String(input).trim() === "") return null;
  const n = Math.round(Number(input));
  if (!Number.isFinite(n) || n < 0) return null;
  return Math.min(n, 999);
}
