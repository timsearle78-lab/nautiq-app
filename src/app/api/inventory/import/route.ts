import { NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import ExcelJS from "exceljs";
import mammoth from "mammoth";
import { createClient } from "@/lib/supabase/server";
import { rateLimit, getClientIp, tooManyRequests } from "@/lib/rate-limit";
import {
  IMPORT_CATEGORIES,
  IMPORT_MAX_FILES,
  IMPORT_UNITS,
  normaliseName,
  type ImportedItem,
} from "@/lib/inventory-import";

// Reading a long boat document can take a few minutes
export const maxDuration = 300;

const BUCKET = "inventory-imports";
const anthropic = new Anthropic();

type FileRef = { path: string; name: string };

function ext(name: string) {
  return name.toLowerCase().split(".").pop() ?? "";
}

/** Plain text for one spreadsheet cell, whatever ExcelJS gives back. */
function cellText(v: ExcelJS.CellValue): string {
  if (v == null) return "";
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === "object") {
    if ("richText" in v) return v.richText.map((r) => r.text).join("");
    if ("text" in v && typeof v.text === "string") return v.text;
    if ("result" in v) return cellText(v.result as ExcelJS.CellValue);
    if ("error" in v) return "";
    return "";
  }
  return String(v);
}

async function spreadsheetToText(buf: Buffer): Promise<string> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buf as unknown as ArrayBuffer);
  const parts: string[] = [];
  wb.eachSheet((sheet) => {
    const rows: string[] = [];
    sheet.eachRow({ includeEmpty: false }, (row) => {
      const values = (row.values as ExcelJS.CellValue[]).slice(1).map(cellText);
      if (values.some((v) => v.trim())) rows.push(values.map((v) => v.replace(/\t|\n/g, " ")).join("\t"));
    });
    if (rows.length) parts.push(`## Sheet: ${sheet.name}\n${rows.join("\n")}`);
  });
  return parts.join("\n\n");
}

const PROMPT = (opts: { categories: string[]; components: string[]; existing: string[] }) => `You are importing a boat owner's inventory into NautIQ, a boat maintenance app. The attached files are the owner's existing inventory list and/or documents that came with the boat (manuals, handover notes, equipment lists, safety gear lists).

Extract every physical item on board that the owner would record in the boat's equipment register: spare parts, safety equipment, consumables, tools, fluids, filters, galley and personal gear, AND installed equipment and electronics (VHF radios and handsets, chartplotters, instruments, stereos, switch panels, meters, chargers, pumps, batteries, sockets).

- If a file is the owner's own inventory or equipment list (a spreadsheet, CSV or table of items), include EVERY item row in it: the owner has already chosen what to track. Leave out only headings, totals, instructions and rows that are not items (for example a "Read me" sheet).
- From manuals and handover documents, leave out the boat's structure (hull, deck, keel, mast) and the main engine itself, which are tracked as maintenance components, plus services and prices-only lines.
- List anything you deliberately left out in "left_out" with a short reason, so the owner can see it.

Rules:
- One entry per distinct item. If the same item appears in several files or rows, merge it into one entry (add quantities only if they are clearly separate stock).
- Keep names short and clear, the way an owner would say them ("Racor 500FG fuel filter", "Lifejacket — adult 150N").
- quantity: the number on board. If not stated, use 1 for a single listed item.
- unit: one of ${IMPORT_UNITS.join(", ")}, or null if unclear.
- category: prefer one of the owner's existing categories (${opts.categories.length ? opts.categories.join(", ") : "none yet"}); otherwise one of ${IMPORT_CATEGORIES.join(", ")}.
- is_critical: true only for safety-critical gear (lifejackets, flares, EPIRB/PLB, fire extinguishers, fire blanket, first aid kit, bilge pump spares, liferaft, harnesses, VHF handheld) and spares without which the boat cannot run (impeller, fuel filter, drive belt).
- expiry_date as YYYY-MM-DD when a date is given (flares, extinguisher service, liferaft service, first aid); null otherwise. If only month and year, use the last day of that month.
- storage_location: where it is kept on the boat, if stated.
- minimum_quantity: only if the source states a minimum/reorder level.
- component_name: if the item clearly belongs to one of these maintenance components, use that exact name; else null. Components: ${opts.components.length ? opts.components.join(" | ") : "none"}.
- source: the file name the item came from.
- manufacturer: the make or brand (a "Make" or "Brand" column), or null.
- sku: the model or part number (a "Model" or "Part no." column), or null.
- notes: short useful detail not captured elsewhere (description, size, spec, service note). Include a serial number as "Serial: …" and anything the list says still needs checking as "To check: …". Null if nothing.
- The owner already has these items (do still include them if found, using the same name so they can be matched): ${opts.existing.length ? opts.existing.slice(0, 400).join(" | ") : "none"}.

Respond with ONLY a JSON object, no markdown fences:
{"items":[{"name":string,"category":string|null,"quantity":number,"unit":string|null,"minimum_quantity":number|null,"is_critical":boolean,"expiry_date":string|null,"storage_location":string|null,"manufacturer":string|null,"sku":string|null,"notes":string|null,"component_name":string|null,"source":string|null}],"left_out":[{"name":string,"reason":string}],"skipped_files":[{"name":string,"reason":string}]}`;

function parseJson(text: string): { items?: unknown[]; left_out?: { name: string; reason: string }[]; skipped_files?: { name: string; reason: string }[] } {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end < start) throw new Error("No JSON in response");
  return JSON.parse(text.slice(start, end + 1));
}

const str = (v: unknown, max = 200) => {
  const s = typeof v === "string" ? v.trim() : v == null ? "" : String(v).trim();
  return s ? s.slice(0, max) : null;
};
const num = (v: unknown) => {
  const n = typeof v === "number" ? v : parseFloat(String(v ?? ""));
  return Number.isFinite(n) && n >= 0 ? n : null;
};

export async function POST(req: Request) {
  if (!rateLimit(`inventory-import:${getClientIp(req)}`, 10, 60 * 60 * 1000)) {
    return tooManyRequests();
  }

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });

  const { boatId, files }: { boatId?: string; files?: FileRef[] } = await req.json().catch(() => ({}));
  if (!boatId || !Array.isArray(files) || files.length === 0) {
    return NextResponse.json({ error: "Choose at least one file." }, { status: 400 });
  }
  if (files.length > IMPORT_MAX_FILES) {
    return NextResponse.json({ error: `Up to ${IMPORT_MAX_FILES} files at a time.` }, { status: 400 });
  }
  // Only the user's own uploads
  if (files.some((f) => !f.path?.startsWith(`${user.id}/`))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const { data: boat } = await supabase.from("boats").select("id").eq("id", boatId).single();
  if (!boat) return NextResponse.json({ error: "Boat not found" }, { status: 404 });

  const [{ data: existingRows }, { data: componentRows }] = await Promise.all([
    supabase.from("inventory_items").select("name, category").eq("boat_id", boatId),
    supabase.from("components").select("id, name").eq("boat_id", boatId),
  ]);
  const existing = (existingRows ?? []).map((r) => r.name as string);
  const categories = [...new Set((existingRows ?? []).map((r) => r.category as string | null).filter((c): c is string => !!c))];
  const components = (componentRows ?? []) as { id: string; name: string }[];

  const content: Anthropic.Beta.BetaContentBlockParam[] = [];
  const skipped: { name: string; reason: string }[] = [];

  try {
    for (const f of files) {
      const { data: blob, error } = await supabase.storage.from(BUCKET).download(f.path);
      if (error || !blob) { skipped.push({ name: f.name, reason: "Couldn't read the upload" }); continue; }
      const buf = Buffer.from(await blob.arrayBuffer());
      const e = ext(f.name);
      try {
        if (e === "pdf") {
          content.push({ type: "text", text: `File: ${f.name}` });
          content.push({ type: "document", title: f.name, source: { type: "base64", media_type: "application/pdf", data: buf.toString("base64") } });
        } else if (e === "xlsx") {
          content.push({ type: "text", text: `File: ${f.name} (spreadsheet, tab-separated)\n${await spreadsheetToText(buf)}` });
        } else if (e === "docx") {
          const { value } = await mammoth.extractRawText({ buffer: buf });
          content.push({ type: "text", text: `File: ${f.name} (Word document)\n${value}` });
        } else if (["csv", "tsv", "txt"].includes(e)) {
          content.push({ type: "text", text: `File: ${f.name}\n${buf.toString("utf8")}` });
        } else if (["jpg", "jpeg", "png", "webp"].includes(e)) {
          const media_type = e === "png" ? "image/png" : e === "webp" ? "image/webp" : "image/jpeg";
          content.push({ type: "text", text: `File: ${f.name} (photo)` });
          content.push({ type: "image", source: { type: "base64", media_type, data: buf.toString("base64") } });
        } else if (e === "xls" || e === "doc") {
          skipped.push({ name: f.name, reason: `Older .${e} files can't be read. Save it as .${e}x or PDF and try again.` });
        } else {
          skipped.push({ name: f.name, reason: "File type not supported" });
        }
      } catch (err) {
        console.error("Import read error", f.name, err);
        skipped.push({ name: f.name, reason: "Couldn't read this file" });
      }
    }

    if (content.length === 0) {
      return NextResponse.json({ items: [], skipped, error: "None of the files could be read." });
    }

    content.push({ type: "text", text: PROMPT({ categories, components: components.map((c) => c.name), existing }) });

    const message = await anthropic.beta.messages
      .stream({
        model: "claude-opus-5-5",
        max_tokens: 64000,
        output_config: { effort: "medium" },
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        messages: [{ role: "user", content }],
      })
      .finalMessage();

    if (message.stop_reason === "refusal") {
      return NextResponse.json({ items: [], skipped, error: "The AI couldn't process these files." });
    }
    const text = message.content.map((b) => (b.type === "text" ? b.text : "")).join("");
    const parsed = parseJson(text);
    for (const s of parsed.skipped_files ?? []) if (s?.name) skipped.push({ name: String(s.name), reason: String(s.reason ?? "") });

    const existingByKey = new Map(existing.map((n) => [normaliseName(n), n]));
    const compByKey = new Map(components.map((c) => [normaliseName(c.name), c]));
    const seen = new Set<string>();
    const items: ImportedItem[] = [];
    for (const raw of (parsed.items ?? []) as Record<string, unknown>[]) {
      const name = str(raw.name, 120);
      if (!name) continue;
      const key = normaliseName(name);
      if (seen.has(key)) continue;
      seen.add(key);
      const compName = str(raw.component_name);
      const comp = compName ? compByKey.get(normaliseName(compName)) ?? null : null;
      const unit = str(raw.unit, 20);
      const expiry = str(raw.expiry_date, 10);
      items.push({
        name,
        category: str(raw.category, 40),
        quantity: num(raw.quantity) ?? 1,
        unit,
        minimum_quantity: num(raw.minimum_quantity),
        is_critical: raw.is_critical === true,
        expiry_date: expiry && /^\d{4}-\d{2}-\d{2}$/.test(expiry) ? expiry : null,
        storage_location: str(raw.storage_location, 100),
        manufacturer: str(raw.manufacturer, 100),
        sku: str(raw.sku, 60),
        notes: str(raw.notes, 500),
        component_id: comp?.id ?? null,
        component_name: comp?.name ?? null,
        source: str(raw.source, 120),
        existing_match: existingByKey.get(key) ?? null,
      });
    }

    const leftOut = (parsed.left_out ?? [])
      .filter((l) => l?.name)
      .slice(0, 50)
      .map((l) => ({ name: String(l.name).slice(0, 120), reason: String(l.reason ?? "").slice(0, 200) }));

    return NextResponse.json({ items, skipped, leftOut });
  } catch (err) {
    console.error("Inventory import error", err);
    const tooBig = err instanceof Anthropic.BadRequestError && /too long|too large|pages/i.test(err.message);
    return NextResponse.json(
      { error: tooBig ? "That document is too large to read in one go. Try splitting it or uploading just the equipment pages." : "Couldn't read the files. Please try again." },
      { status: tooBig ? 400 : 500 },
    );
  } finally {
    // Uploaded files are only needed for this read
    await supabase.storage.from(BUCKET).remove(files.map((f) => f.path)).catch(() => {});
  }
}
