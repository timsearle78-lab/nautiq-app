"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { FileSpreadsheet, FileText, Image as ImageIcon, Trash2, Upload, AlertTriangle, ChevronDown, ChevronUp, Sparkles } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  IMPORT_ACCEPT,
  IMPORT_CATEGORIES,
  IMPORT_MAX_BYTES,
  IMPORT_MAX_FILES,
  IMPORT_UNITS,
  type ImportedItem,
} from "@/lib/inventory-import";
import { sortByName } from "@/lib/sort-by-name";

const inputCls =
  "w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-ocean-500 focus:ring-2 focus:ring-ocean-100";
const smallLabel = "mb-1 block text-xs font-medium text-slate-500";

type Row = ImportedItem & { key: number; selected: boolean; open: boolean };
type Step = "pick" | "reading" | "review" | "saving";

function fileIcon(name: string) {
  const e = name.toLowerCase().split(".").pop() ?? "";
  if (["xlsx", "csv", "tsv"].includes(e)) return <FileSpreadsheet size={18} className="text-green-600" />;
  if (["jpg", "jpeg", "png", "webp"].includes(e)) return <ImageIcon size={18} className="text-ocean-600" />;
  return <FileText size={18} className="text-red-500" />;
}

function sizeLabel(bytes: number) {
  return bytes > 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export function InventoryImport({
  userId,
  boatId,
  components,
  categories,
}: {
  userId: string;
  boatId: string;
  components: { id: string; name: string }[];
  categories: string[];
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [step, setStep] = useState<Step>("pick");
  const [rows, setRows] = useState<Row[]>([]);
  const [skipped, setSkipped] = useState<{ name: string; reason: string }[]>([]);
  const [leftOut, setLeftOut] = useState<{ name: string; reason: string }[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState("");

  const allCategories = [...new Set([...categories, ...IMPORT_CATEGORIES])];

  function addFiles(list: FileList | null) {
    if (!list) return;
    setError(null);
    const next = [...files];
    for (const f of Array.from(list)) {
      if (f.size > IMPORT_MAX_BYTES) { setError(`${f.name} is over 30 MB.`); continue; }
      if (!next.some((x) => x.name === f.name && x.size === f.size)) next.push(f);
    }
    if (next.length > IMPORT_MAX_FILES) setError(`Up to ${IMPORT_MAX_FILES} files at a time.`);
    setFiles(next.slice(0, IMPORT_MAX_FILES));
    if (inputRef.current) inputRef.current.value = "";
  }

  async function readFiles() {
    if (files.length === 0) return;
    setError(null);
    setStep("reading");
    const supabase = createClient();
    const uploaded: { path: string; name: string }[] = [];
    try {
      for (const [i, f] of files.entries()) {
        setProgress(`Uploading ${i + 1} of ${files.length}…`);
        const safe = f.name.replace(/[^\w.\-]+/g, "_").slice(-80);
        const path = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${safe}`;
        const { error: upErr } = await supabase.storage.from("inventory-imports").upload(path, f, {
          contentType: f.type || "application/octet-stream",
          upsert: false,
        });
        if (upErr) throw new Error(`Couldn't upload ${f.name}: ${upErr.message}`);
        uploaded.push({ path, name: f.name });
      }
      setProgress("Reading your files and finding items… long documents can take a couple of minutes.");
      const res = await fetch("/api/inventory/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ boatId, files: uploaded }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok && !data.items) throw new Error(data.error ?? `Server error ${res.status}`);
      const items = (data.items ?? []) as ImportedItem[];
      setSkipped(data.skipped ?? []);
      setLeftOut(data.leftOut ?? []);
      if (items.length === 0) {
        setError(data.error ?? "No inventory items were found in these files.");
        setStep("pick");
        return;
      }
      setRows(items.map((it, i) => ({ ...it, key: i, selected: !it.existing_match, open: false })));
      setStep("review");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Please try again.");
      setStep("pick");
      // Tidy any uploads the server never got to
      if (uploaded.length) void supabase.storage.from("inventory-imports").remove(uploaded.map((u) => u.path));
    }
  }

  function update(key: number, patch: Partial<Row>) {
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  }

  const selected = rows.filter((r) => r.selected && r.name.trim());

  async function importSelected() {
    if (selected.length === 0) return;
    setStep("saving");
    setError(null);
    try {
      const res = await fetch("/api/inventory/bulk-add", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          boatId,
          items: selected.map((r) => ({
            name: r.name,
            category: r.category,
            quantity: r.quantity,
            minimum_quantity: r.minimum_quantity,
            unit: r.unit,
            is_critical: r.is_critical,
            expiry_date: r.expiry_date,
            storage_location: r.storage_location,
            manufacturer: r.manufacturer,
            sku: r.sku,
            notes: r.notes,
            component_id: r.component_id,
          })),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? `Server error ${res.status}`);
      router.push("/inventory");
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Import failed. Please try again.");
      setStep("review");
    }
  }

  if (step === "pick" || step === "reading") {
    const busy = step === "reading";
    return (
      <div className="space-y-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
          <div className="flex items-start gap-2">
            <Sparkles size={18} className="mt-0.5 shrink-0 text-amber-500" />
            <p className="text-sm text-slate-600">
              Add your inventory spreadsheet and any documents that came with the boat. NautIQ&apos;s AI reads them and lists each item it finds for you to check before anything is added.
            </p>
          </div>
          <p className="text-xs text-slate-400">
            Excel (.xlsx), CSV, PDF, Word (.docx) or photos of a list. Up to {IMPORT_MAX_FILES} files, 30 MB each.
          </p>

          {files.length > 0 && (
            <ul className="divide-y divide-slate-100 rounded-xl border border-slate-100">
              {files.map((f, i) => (
                <li key={`${f.name}-${i}`} className="flex items-center gap-3 px-3 py-1.5">
                  {fileIcon(f.name)}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-slate-800">{f.name}</p>
                    <p className="text-xs text-slate-400">{sizeLabel(f.size)}</p>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setFiles((fs) => fs.filter((_, j) => j !== i))}
                    aria-label={`Remove ${f.name}`}
                    className="tap-target rounded-xl text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-40"
                  >
                    <Trash2 size={17} />
                  </button>
                </li>
              ))}
            </ul>
          )}

          <input ref={inputRef} type="file" multiple accept={IMPORT_ACCEPT} className="hidden" onChange={(e) => addFiles(e.target.files)} />
          {files.length < IMPORT_MAX_FILES && (
            <button
              type="button"
              disabled={busy}
              onClick={() => inputRef.current?.click()}
              className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 px-4 py-3 text-sm font-semibold text-slate-600 transition hover:border-ocean-400 hover:text-ocean-700 disabled:opacity-50"
            >
              <Upload size={16} /> {files.length ? "Add another file" : "Choose files"}
            </button>
          )}
        </div>

        {error && <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
        {skipped.length > 0 && <SkippedList skipped={skipped} />}
        {leftOut.length > 0 && <SkippedList skipped={leftOut} title={`Not imported (${leftOut.length})`} />}

        {busy ? (
          <div className="flex items-center gap-3 rounded-2xl border border-ocean-100 bg-ocean-50 px-4 py-4">
            <div className="h-5 w-5 shrink-0 animate-spin rounded-full border-2 border-ocean-500 border-t-transparent" />
            <p className="text-sm text-ocean-800">{progress}</p>
          </div>
        ) : (
          <button
            type="button"
            disabled={files.length === 0}
            onClick={readFiles}
            className="min-h-11 w-full rounded-xl btn-primary px-4 py-3 text-sm font-semibold text-white transition disabled:opacity-50"
          >
            Find items in {files.length === 1 ? "this file" : files.length > 1 ? `these ${files.length} files` : "files"}
          </button>
        )}
      </div>
    );
  }

  const dupes = rows.filter((r) => r.existing_match).length;

  return (
    <div className="space-y-3">
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <p className="text-base font-semibold text-slate-900">Found {rows.length} item{rows.length === 1 ? "" : "s"}</p>
        <p className="mt-1 text-sm text-slate-500">
          Check each one, change anything that&apos;s wrong, and untick anything you don&apos;t want.
          {dupes > 0 && ` ${dupes} already in your inventory ${dupes === 1 ? "is" : "are"} unticked.`}
        </p>
        <div className="mt-3 flex gap-2">
          <button type="button" onClick={() => setRows((rs) => rs.map((r) => ({ ...r, selected: true })))} className="min-h-11 rounded-xl border border-slate-200 px-4 text-sm font-medium text-slate-600">
            Tick all
          </button>
          <button type="button" onClick={() => setRows((rs) => rs.map((r) => ({ ...r, selected: false })))} className="min-h-11 rounded-xl border border-slate-200 px-4 text-sm font-medium text-slate-600">
            Untick all
          </button>
        </div>
      </div>

      {skipped.length > 0 && <SkippedList skipped={skipped} />}
      {leftOut.length > 0 && <SkippedList skipped={leftOut} title={`Not imported (${leftOut.length})`} />}

      <datalist id="import-categories">
        {allCategories.map((c) => <option key={c} value={c} />)}
      </datalist>

      <ul className="space-y-2">
        {rows.map((r) => (
          <li
            key={r.key}
            className={`rounded-2xl border bg-white p-3 shadow-sm transition ${r.selected ? "border-ocean-200" : "border-slate-200 opacity-60"}`}
          >
            <div className="flex items-start gap-2">
              <label className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center">
                <input
                  type="checkbox"
                  checked={r.selected}
                  onChange={(e) => update(r.key, { selected: e.target.checked })}
                  className="h-5 w-5 rounded border-slate-300 accent-ocean-600"
                  aria-label={`Import ${r.name}`}
                />
              </label>
              <div className="min-w-0 flex-1 space-y-2">
                <input value={r.name} onChange={(e) => update(r.key, { name: e.target.value })} className={`${inputCls} font-medium`} aria-label="Name" />
                {r.existing_match && (
                  <p className="flex items-center gap-1 text-xs text-amber-700">
                    <AlertTriangle size={12} /> Already in inventory as &ldquo;{r.existing_match}&rdquo;
                  </p>
                )}
                <div className="flex gap-2">
                  <input
                    type="number"
                    inputMode="decimal"
                    min={0}
                    value={r.quantity}
                    onChange={(e) => update(r.key, { quantity: Number(e.target.value) || 0 })}
                    className={`${inputCls} min-w-0 flex-1 text-base`}
                    aria-label="Quantity"
                  />
                  <select
                    value={r.unit ?? ""}
                    onChange={(e) => update(r.key, { unit: e.target.value || null })}
                    className="select-field shrink-0"
                    style={{ width: "6.5rem" }}
                    aria-label="Unit"
                  >
                    <option value="">unit</option>
                    {[...new Set([...(r.unit ? [r.unit] : []), ...IMPORT_UNITS])].map((u) => <option key={u} value={u}>{u}</option>)}
                  </select>
                </div>
                <div className="flex gap-2">
                  <input
                    list="import-categories"
                    value={r.category ?? ""}
                    onChange={(e) => update(r.key, { category: e.target.value || null })}
                    placeholder="Category"
                    className={`${inputCls} min-w-0 flex-1`}
                    aria-label="Category"
                  />
                  <label className={`flex min-h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border px-3 text-sm font-medium ${r.is_critical ? "border-red-200 bg-red-50 text-red-700" : "border-slate-200 text-slate-500"}`}>
                    <input type="checkbox" checked={r.is_critical} onChange={(e) => update(r.key, { is_critical: e.target.checked })} className="accent-red-600" />
                    Critical
                  </label>
                </div>

                <button
                  type="button"
                  onClick={() => update(r.key, { open: !r.open })}
                  className="flex min-h-9 items-center gap-1 text-xs font-medium text-ocean-600"
                >
                  {r.open ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                  {r.open ? "Fewer details" : [
                    r.storage_location,
                    r.expiry_date ? `exp ${r.expiry_date}` : null,
                    r.component_name,
                    r.source ? `from ${r.source}` : null,
                  ].filter(Boolean).join(" · ") || "More details"}
                </button>

                {r.open && (
                  <div className="grid gap-2 rounded-xl bg-slate-50 p-2.5 sm:grid-cols-2">
                    <div>
                      <label className={smallLabel}>Storage location</label>
                      <input value={r.storage_location ?? ""} onChange={(e) => update(r.key, { storage_location: e.target.value || null })} className={inputCls} />
                    </div>
                    <div>
                      <label className={smallLabel}>Expiry date</label>
                      <input type="date" value={r.expiry_date ?? ""} onChange={(e) => update(r.key, { expiry_date: e.target.value || null })} className={inputCls} />
                    </div>
                    <div>
                      <label className={smallLabel}>Component</label>
                      <select
                        value={r.component_id ?? ""}
                        onChange={(e) => {
                          const c = components.find((x) => x.id === e.target.value);
                          update(r.key, { component_id: c?.id ?? null, component_name: c?.name ?? null });
                        }}
                        className="select-field"
                      >
                        <option value="">None</option>
                        {sortByName(components).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className={smallLabel}>Minimum quantity</label>
                      <input type="number" min={0} inputMode="decimal" value={r.minimum_quantity ?? ""} onChange={(e) => update(r.key, { minimum_quantity: e.target.value === "" ? null : Number(e.target.value) })} className={inputCls} />
                    </div>
                    <div>
                      <label className={smallLabel}>Manufacturer</label>
                      <input value={r.manufacturer ?? ""} onChange={(e) => update(r.key, { manufacturer: e.target.value || null })} className={inputCls} />
                    </div>
                    <div>
                      <label className={smallLabel}>Part number</label>
                      <input value={r.sku ?? ""} onChange={(e) => update(r.key, { sku: e.target.value || null })} className={inputCls} />
                    </div>
                    <div className="sm:col-span-2">
                      <label className={smallLabel}>Notes</label>
                      <textarea rows={2} value={r.notes ?? ""} onChange={(e) => update(r.key, { notes: e.target.value || null })} className={`${inputCls} resize-none`} />
                    </div>
                  </div>
                )}
              </div>
            </div>
          </li>
        ))}
      </ul>

      {error && <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

      <div className="sticky bottom-20 z-10 flex gap-2 rounded-2xl bg-white/95 p-2 shadow-lg backdrop-blur">
        <button
          type="button"
          onClick={() => { setRows([]); setSkipped([]); setLeftOut([]); setFiles([]); setStep("pick"); }}
          disabled={step === "saving"}
          className="min-h-11 rounded-xl border border-slate-200 px-4 text-sm font-medium text-slate-600 disabled:opacity-50"
        >
          Start again
        </button>
        <button
          type="button"
          onClick={importSelected}
          disabled={selected.length === 0 || step === "saving"}
          className="min-h-11 flex-1 rounded-xl btn-primary px-4 text-sm font-semibold text-white transition disabled:opacity-50"
        >
          {step === "saving" ? "Importing…" : `Import ${selected.length} item${selected.length === 1 ? "" : "s"}`}
        </button>
      </div>
    </div>
  );
}

function SkippedList({ skipped, title = "Some files were skipped" }: { skipped: { name: string; reason: string }[]; title?: string }) {
  return (
    <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
      <p className="font-semibold">{title}</p>
      <ul className="mt-1 list-disc pl-5">
        {skipped.map((s, i) => <li key={i}><span className="font-medium">{s.name}</span>{s.reason ? `: ${s.reason}` : ""}</li>)}
      </ul>
    </div>
  );
}
