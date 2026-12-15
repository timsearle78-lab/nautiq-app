import { z } from "zod";

/**
 * A race sent from the NautIQ-Race Android app. The app opens
 * /trips/import-race#r=<base64url JSON>; the fragment never reaches the
 * server, survives the login redirect, and is read in the browser.
 */
export const raceImportSchema = z.object({
  v: z.literal(1),
  boat: z.string().max(80).optional(),
  club: z.string().max(80),
  course: z.string().max(120).nullish(),
  division: z.string().max(20).nullish(),
  start: z.iso.datetime({ offset: true }),
  finish: z.iso.datetime({ offset: true }),
  elapsed_s: z.number().int().nonnegative(),
  corrected_s: z.number().int().nonnegative().nullish(),
  distance_nm: z.number().nonnegative().max(1000),
  avg_kn: z.number().nonnegative().max(100).nullish(),
  max_kn: z.number().nonnegative().max(100).nullish(),
  manoeuvres: z.number().int().nonnegative().nullish(),
  legs: z
    .array(z.object({ to: z.string().max(60), s: z.number().int().nonnegative(), nm: z.number().nonnegative() }))
    .max(40)
    .default([]),
  crew: z.array(z.string().max(60)).max(20).default([]),
  track: z
    .array(z.tuple([z.number().min(-90).max(90), z.number().min(-180).max(180)]))
    .max(2000)
    .default([]),
});

export type RaceImport = z.infer<typeof raceImportSchema>;

/** Decode the `r` value of the import link. Null if it isn't a valid race. */
export function decodeRaceImport(encoded: string): RaceImport | null {
  try {
    const b64 = encoded.replace(/-/g, "+").replace(/_/g, "/");
    const padded = b64 + "=".repeat((4 - (b64.length % 4)) % 4);
    const bytes = Uint8Array.from(atob(padded), (c) => c.charCodeAt(0));
    const json = JSON.parse(new TextDecoder().decode(bytes));
    const parsed = raceImportSchema.safeParse(json);
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

/** 1:02:03 or 58:10. */
export function fmtRaceDuration(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  const two = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${two(m)}:${two(s)}` : `${m}:${two(s)}`;
}

/** "TYPBC · Course 12 · Div 3" */
export function raceTitle(r: Pick<RaceImport, "club" | "course" | "division">): string {
  return [r.club, r.course, r.division ? `Div ${r.division}` : null].filter(Boolean).join(" · ");
}

/** The trip notes written for an imported race. */
export function raceNotes(r: RaceImport): string {
  const parts = [
    `Race: ${raceTitle(r)}.`,
    `Elapsed ${fmtRaceDuration(r.elapsed_s)}${r.corrected_s != null ? `, corrected ${fmtRaceDuration(r.corrected_s)}` : ""}.`,
    `${r.distance_nm.toFixed(2)} nm sailed` +
      (r.avg_kn != null ? `, avg ${r.avg_kn.toFixed(1)} kn` : "") +
      (r.max_kn != null ? `, max ${r.max_kn.toFixed(1)} kn` : "") +
      (r.manoeuvres != null ? `, ${r.manoeuvres} tacks and gybes` : "") +
      ".",
  ];
  return parts.join(" ");
}
