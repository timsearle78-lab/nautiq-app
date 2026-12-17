"use client";

import { useActionState, useRef, useState } from "react";
import { X, Eye, Camera, ImagePlus, Trash2 } from "lucide-react";
import { updateWatchItem } from "@/app/(app)/maintenance/watch-items/actions";
import NautiqSpinner from "@/components/ui/nautiq-spinner";
import SaveSuccessSheet from "@/components/ui/save-success-sheet";
import { uploadWithProgress } from "@/lib/upload-with-progress";
import { UploadProgressBar } from "@/components/ui/upload-progress-bar";
import type { WatchItem } from "./watch-item-card";

type ComponentOption = { id: string; name: string };

interface Props {
  item: WatchItem;
  components: ComponentOption[];
  onClose: () => void;
  onSaved: () => void;
}

const MAX_PHOTOS = 3;

const inputCls =
  "w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-ocean-500 focus:ring-2 focus:ring-ocean-100";

export default function EditWatchItemSheet({ item, components, onClose, onSaved }: Props) {
  // Existing saved photos (can be deleted)
  const [existingPhotos, setExistingPhotos] = useState<string[]>(
    item.photo_urls?.filter(Boolean) ?? []
  );
  // New photos staged for upload
  const [newPhotos, setNewPhotos] = useState<File[]>([]);
  const [newPreviews, setNewPreviews] = useState<string[]>([]);
  const [uploadPct, setUploadPct] = useState<number | null>(null);
  const [saved, setSaved] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const totalPhotos = existingPhotos.length + newPhotos.length;

  const [state, formAction, pending] = useActionState(
    async (prev: { error?: string; success?: string; id?: string }, fd: FormData) => {
      const result = await updateWatchItem(prev, fd);

      if (result.success && result.id && newPhotos.length > 0) {
        setUploadPct(0);
        try {
          await uploadWithProgress(
            `/api/watch-items/${result.id}/photos`,
            newPhotos,
            "photos",
            setUploadPct
          );
        } catch (e) {
          console.error("Photo upload error:", e);
        } finally {
          setUploadPct(null);
        }
      }

      if (result.success) {
        setSaved(true);
        setTimeout(onSaved, 1400);
      }
      return result;
    },
    {}
  );

  function addFiles(files: FileList | null) {
    if (!files) return;
    const toAdd = Array.from(files).slice(0, MAX_PHOTOS - totalPhotos);
    setNewPreviews((p) => [...p, ...toAdd.map((f) => URL.createObjectURL(f))]);
    setNewPhotos((p) => [...p, ...toAdd]);
  }

  function removeNew(i: number) {
    URL.revokeObjectURL(newPreviews[i]);
    setNewPhotos((p) => p.filter((_, j) => j !== i));
    setNewPreviews((p) => p.filter((_, j) => j !== i));
  }

  async function removeExisting(url: string) {
    try {
      await fetch(`/api/watch-items/${item.id}/photos`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url }),
      });
      setExistingPhotos((p) => p.filter((u) => u !== url));
    } catch (e) {
      console.error("Delete photo error:", e);
    }
  }

  const isBusy = pending || uploadPct !== null;
  if (saved) return <SaveSuccessSheet message="Watch item updated!" />;

  return (
    <>
      {isBusy && <NautiqSpinner overlay />}
      <div className="fixed inset-0 z-40 bg-black/30" onClick={onClose} />
      <div className="fixed bottom-16 left-1/2 -translate-x-1/2 w-full max-w-[1040px] z-50 rounded-t-2xl bg-white shadow-xl animate-in slide-in-from-bottom duration-200 max-h-[calc(100dvh-4rem)] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 sticky top-0 bg-white z-10">
          <div className="flex items-center gap-2">
            <Eye size={16} className="text-amber-500" />
            <h2 className="text-base font-semibold text-slate-900">Edit watch item</h2>
          </div>
          <button onClick={onClose} className="flex h-8 w-8 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100">
            <X size={18} />
          </button>
        </div>

        <form action={formAction} className="p-4 pb-8 space-y-4">
          <input type="hidden" name="id" value={item.id} />

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">
              What needs attention? <span className="text-red-500">*</span>
            </label>
            <input
              name="title"
              defaultValue={item.title}
              required
              className={inputCls}
              placeholder="e.g. Safety line lashing wearing thin"
            />
          </div>

          {components.length > 0 && (
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Component (optional)</label>
              <select name="component_id" defaultValue={item.component_id ?? ""} className="select-field">
                <option value="">None — general observation</option>
                {components.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">Target period (optional)</label>
            <div className="grid grid-cols-2 gap-2">
              {[
                { value: "this_week", label: "This week" },
                { value: "this_month", label: "This month" },
                { value: "soon", label: "Soon" },
                { value: "future", label: "Future" },
              ].map(({ value, label }) => (
                <label key={value} className="flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2.5 cursor-pointer has-[:checked]:border-ocean-400 has-[:checked]:bg-ocean-50 transition">
                  <input type="radio" name="target_period" value={value} defaultChecked={item.target_period === value} className="accent-ocean-500" />
                  <span className="text-sm font-medium text-slate-700">{label}</span>
                </label>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">Notes (optional)</label>
            <textarea
              name="notes"
              defaultValue={item.notes ?? ""}
              rows={3}
              className={inputCls + " resize-none"}
              placeholder="Any extra detail…"
            />
          </div>

          {/* Photos */}
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">
              Photos <span className="text-xs font-normal text-slate-400">up to {MAX_PHOTOS}</span>
            </label>

            {(existingPhotos.length > 0 || newPreviews.length > 0) && (
              <div className="flex gap-2 mb-2 flex-wrap">
                {existingPhotos.map((url) => (
                  <div key={url} className="relative">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={url} alt="" className="w-20 h-20 object-cover rounded-xl border border-slate-200" />
                    <button
                      type="button"
                      onClick={() => removeExisting(url)}
                      className="tap-badge absolute -top-2 -right-2 flex h-6 w-6 items-center justify-center rounded-full bg-red-500 text-white shadow"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                ))}
                {newPreviews.map((src, i) => (
                  <div key={i} className="relative">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={src} alt="" className="w-20 h-20 object-cover rounded-xl border border-slate-200 opacity-80" />
                    <button
                      type="button"
                      onClick={() => removeNew(i)}
                      className="tap-badge absolute -top-2 -right-2 flex h-6 w-6 items-center justify-center rounded-full bg-red-500 text-white shadow"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {totalPhotos < MAX_PHOTOS && (
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => cameraInputRef.current?.click()}
                  className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-600 transition hover:border-ocean-300 hover:text-ocean-600"
                >
                  <Camera size={15} /> Camera
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-600 transition hover:border-ocean-300 hover:text-ocean-600"
                >
                  <ImagePlus size={15} /> Choose
                </button>
                <input ref={cameraInputRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => addFiles(e.target.files)} />
                <input ref={fileInputRef} type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif" multiple className="hidden" onChange={(e) => addFiles(e.target.files)} />
              </div>
            )}
          </div>

          {state.error && <p className="text-sm text-red-600">{state.error}</p>}
          <UploadProgressBar pct={uploadPct} />

          <button
            type="submit"
            disabled={isBusy}
            className="w-full rounded-xl py-3.5 text-base font-semibold text-white transition disabled:opacity-50"
            style={{ background: "#0B7EB8" }}
          >
            {uploadPct !== null ? (uploadPct < 100 ? `Uploading… ${uploadPct}%` : "Uploading…") : pending ? "Saving…" : "Save changes"}
          </button>
        </form>
      </div>
    </>
  );
}
