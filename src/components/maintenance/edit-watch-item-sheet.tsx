"use client";

import { useActionState } from "react";
import { X, Eye } from "lucide-react";
import { updateWatchItem } from "@/app/(app)/maintenance/watch-items/actions";
import type { WatchItem } from "./watch-item-card";

type ComponentOption = { id: string; name: string };

interface Props {
  item: WatchItem;
  components: ComponentOption[];
  onClose: () => void;
  onSaved: () => void;
}

const inputCls =
  "w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-ocean-500 focus:ring-2 focus:ring-ocean-100";

export default function EditWatchItemSheet({ item, components, onClose, onSaved }: Props) {
  const [state, formAction, pending] = useActionState(
    async (prev: { error?: string; success?: string; id?: string }, fd: FormData) => {
      const result = await updateWatchItem(prev, fd);
      if (result.success) onSaved();
      return result;
    },
    {}
  );

  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-end bg-black/40" onClick={onClose}>
      <div
        className="rounded-t-[24px] bg-white p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]"
        style={{ maxHeight: "90dvh", overflowY: "auto" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Eye size={16} className="text-amber-500" />
            <h2 className="font-bold text-slate-900" style={{ fontSize: 16 }}>Edit watch item</h2>
          </div>
          <button onClick={onClose} className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200 transition">
            <X size={16} />
          </button>
        </div>

        <form action={formAction} className="space-y-4">
          <input type="hidden" name="id" value={item.id} />

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-600">What to watch <span className="text-red-500">*</span></label>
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
              <label className="mb-1.5 block text-xs font-semibold text-slate-600">Component (optional)</label>
              <select name="component_id" defaultValue={item.component_id ?? ""} className={inputCls}>
                <option value="">No component</option>
                {components.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-600">Notes (optional)</label>
            <textarea
              name="notes"
              defaultValue={item.notes ?? ""}
              rows={3}
              className={inputCls + " resize-none"}
              placeholder="Any extra detail…"
            />
          </div>

          {state.error && (
            <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-600">{state.error}</p>
          )}

          <button
            type="submit"
            disabled={pending}
            className="btn-primary w-full rounded-xl py-3 text-sm font-semibold text-white disabled:opacity-50"
          >
            {pending ? "Saving…" : "Save changes"}
          </button>
        </form>
      </div>
    </div>
  );
}
