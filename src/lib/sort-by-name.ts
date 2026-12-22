/** A copy of the list sorted A–Z by name, ignoring case and accents ("anchor" sits with "Anchor"). */
export function sortByName<T extends { name: string | null }>(items: readonly T[]): T[] {
  return [...items].sort((a, b) =>
    (a.name ?? "").localeCompare(b.name ?? "", "en", { sensitivity: "base", numeric: true }),
  );
}
