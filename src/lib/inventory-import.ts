// Shared types for "Import from file" on the Inventory page.

export const IMPORT_UNITS = ["ea", "L", "mL", "kg", "g", "m", "pair", "set", "roll", "box", "can", "tube", "bottle", "pack"] as const;

export const IMPORT_CATEGORIES = [
  "Engine", "Safety", "Electrical", "Plumbing", "Rigging", "Navigation",
  "Deck", "Consumables", "Personal", "Tools", "Galley", "Spares", "Other",
] as const;

export type ImportedItem = {
  name: string;
  category: string | null;
  quantity: number;
  unit: string | null;
  minimum_quantity: number | null;
  is_critical: boolean;
  expiry_date: string | null; // YYYY-MM-DD
  storage_location: string | null;
  manufacturer: string | null;
  sku: string | null;
  notes: string | null;
  component_id: string | null;
  component_name: string | null;
  /** Name of the file it came from */
  source: string | null;
  /** Matches something already in this boat's inventory */
  existing_match: string | null;
};

export function normaliseName(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

/** Accepted file types, by extension */
export const IMPORT_ACCEPT = ".xlsx,.csv,.tsv,.txt,.pdf,.docx,.jpg,.jpeg,.png,.webp";
export const IMPORT_MAX_FILES = 5;
export const IMPORT_MAX_BYTES = 30 * 1024 * 1024;
