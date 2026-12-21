/**
 * Loose matching for inventory questions such as "how many lifejackets do I have".
 * Ignores case, spaces, hyphens and plural endings, and knows a few common boating
 * synonyms, so "life jackets", "lifejacket" and "PFD" all find the same items.
 */

const SYNONYMS: string[][] = [
  ["lifejacket", "pfd", "lifevest", "buoyancyaid"],
  ["flare", "pyrotechnic", "parachuterocket", "handheldflare", "smokesignal"],
  ["fireextinguisher", "extinguisher"],
  ["firstaidkit", "firstaid", "medicalkit"],
  ["epirb", "plb", "beacon"],
  ["vhf", "radio", "handheldradio"],
  ["impeller", "pumpimpeller"],
  ["fuelfilter", "dieselfilter", "waterseparator"],
  ["oil", "engineoil", "lubeoil"],
  ["anode", "zinc", "sacrificialanode"],
  ["fender", "bumper"],
  ["dockline", "mooringline", "warp"],
  ["bilgepump", "pump"],
  ["torch", "flashlight", "spotlight"],
  ["harness", "tether", "jackstay"],
];

function squash(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]/g, "");
}

/** Singular-ish form: lifejackets -> lifejacket, batteries -> battery, boxes -> box. */
function stem(word: string): string {
  if (word.length > 4 && word.endsWith("ies")) return word.slice(0, -3) + "y";
  if (word.length > 4 && /(ches|shes|xes|sses)$/.test(word)) return word.slice(0, -2);
  if (word.length > 3 && word.endsWith("s") && !word.endsWith("ss")) return word.slice(0, -1);
  return word;
}

const STOP = new Set(["my", "the", "a", "an", "any", "spare", "spares", "on", "board", "onboard", "do", "i", "have", "of", "how", "many", "much", "where", "are", "is", "for"]);

function withSynonyms(terms: Set<string>): string[] {
  for (const group of SYNONYMS) {
    if ([...terms].some((t) => group.includes(t))) group.forEach((g) => terms.add(g));
  }
  return [...terms];
}

function words(search: string): string[] {
  return search.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w && !STOP.has(w));
}

/** The whole phrase (spaces removed, singular) plus its synonyms: "life jackets" -> lifejacket, pfd, ... */
export function phraseTerms(search: string): string[] {
  const whole = stem(squash(words(search).join("")));
  return whole.length >= 2 ? withSynonyms(new Set([whole])) : [];
}

/** Each word on its own, for a fallback when the whole phrase finds nothing. */
export function wordTerms(search: string): string[] {
  return withSynonyms(new Set(words(search).map((w) => stem(squash(w))).filter((t) => t.length >= 3)));
}

type Searchable = { name: string; category?: string | null; storage_location?: string | null; notes?: string | null };

function matches(item: Searchable, terms: string[]): boolean {
  // Name and category match on any term; location and notes only on longer terms, to avoid noise.
  const nameAndCat = squash(`${item.name} ${item.category ?? ""}`);
  const rest = squash(`${item.storage_location ?? ""} ${item.notes ?? ""}`);
  return terms.some((t) => nameAndCat.includes(t) || (t.length >= 6 && rest.includes(t)));
}

/** Items that match the search: the whole phrase first, then any single word if that found nothing. */
export function filterInventory<T extends Searchable>(items: T[], search: string): T[] {
  const phrase = phraseTerms(search);
  if (phrase.length === 0) return items;
  const byPhrase = items.filter((i) => matches(i, phrase));
  if (byPhrase.length > 0 || words(search).length < 2) return byPhrase;
  const byWord = wordTerms(search);
  return items.filter((i) => matches(i, byWord));
}
