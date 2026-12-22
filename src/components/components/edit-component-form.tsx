"use client";

import { useActionState, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { updateComponent, deleteComponent } from "@/app/(app)/components/[id]/actions";
import { useAutoSave } from "@/hooks/use-auto-save";
import AutoSaveStatus from "@/components/ui/auto-save-status";
import { useEditSheet } from "@/components/ui/edit-sheet";
import { Wrench } from "lucide-react";

const inputCls =
  "w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-ocean-500 focus:ring-2 focus:ring-ocean-100";

type System = { id: string; name: string };

type Props = {
  id: string;
  name: string;
  systemId?: string | null;
  systems: System[];
  installDate?: string | null;
  serviceIntervalYears?: number | null;
  serviceIntervalMonths?: number | null;
  serviceIntervalDays?: number | null;
  serviceIntervalEngineHours?: number | null;
  notes?: string | null;
};

export function EditComponentForm({
  id,
  name,
  systemId,
  systems,
  installDate,
  serviceIntervalYears,
  serviceIntervalMonths,
  serviceIntervalDays,
  serviceIntervalEngineHours,
  notes,
}: Props) {
  const router = useRouter();
  const sheet = useEditSheet();
  const formRef = useRef<HTMLFormElement>(null);
  const autoSave = useAutoSave(formRef, updateComponent);
  const [leaving, setLeaving] = useState(false);
  const [deleteState, deleteAction, deletePending] = useActionState(deleteComponent, {});
  const [confirmDelete, setConfirmDelete] = useState(false);

  return (
    <div className="space-y-4">
      <div className={sheet ? "" : "rounded-2xl border border-slate-200 bg-white shadow-sm p-4"}>
        <div className={`flex items-center gap-2 ${sheet ? "min-h-5" : "mb-4"}`}>
          {!sheet && <Wrench size={16} className="text-ocean-600" />}
          {!sheet && <h2 className="text-base font-semibold text-slate-800">Edit component</h2>}
          <AutoSaveStatus className="ml-auto" status={autoSave.status} error={autoSave.error} onRetry={autoSave.retry} />
        </div>

        <form ref={formRef} className={`${sheet ? "mt-1" : "mt-4"} space-y-4`}>
          <input type="hidden" name="id" value={id} />

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Name <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              name="name"
              required
              defaultValue={name}
              className={inputCls}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              System
            </label>
            <select name="system_id" defaultValue={systemId ?? ""} className="select-field">
              <option value="">None</option>
              {systems.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Install date
            </label>
            <input
              type="date"
              name="install_date"
              defaultValue={installDate ?? ""}
              className={inputCls}
            />
          </div>

          <fieldset>
            <legend className="block text-sm font-medium text-slate-700 mb-2">
              Service interval (time-based)
            </legend>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="mb-1 block text-xs text-slate-500">Years</label>
                <input
                  type="number"
                  name="service_interval_years"
                  defaultValue={serviceIntervalYears ?? ""}
                  min={0}
                  step={1}
                  className={inputCls}
                  placeholder="0"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-500">Months</label>
                <input
                  type="number"
                  name="service_interval_months"
                  defaultValue={serviceIntervalMonths ?? ""}
                  min={0}
                  step={1}
                  className={inputCls}
                  placeholder="0"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-500">Days</label>
                <input
                  type="number"
                  name="service_interval_days"
                  defaultValue={serviceIntervalDays ?? ""}
                  min={0}
                  step={1}
                  className={inputCls}
                  placeholder="0"
                />
              </div>
            </div>
          </fieldset>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Service interval (engine hours)
            </label>
            <input
              type="number"
              name="service_interval_engine_hours"
              defaultValue={serviceIntervalEngineHours ?? ""}
              min={0}
              className={inputCls}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Notes
            </label>
            <textarea
              name="notes"
              defaultValue={notes ?? ""}
              rows={3}
              className={inputCls}
            />
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              disabled={leaving}
              onClick={async () => {
                setLeaving(true);
                const ok = await autoSave.flush();
                if (!ok) { formRef.current?.reportValidity(); setLeaving(false); return; }
                if (sheet) { setLeaving(false); sheet.close(); return; }
                router.push("/maintenance?status=all");
                router.refresh();
              }}
              className="flex min-h-11 items-center gap-1.5 rounded-xl btn-primary px-6 text-sm font-semibold text-white transition disabled:opacity-60"
            >
              {autoSave.status === "saving" ? "Saving…" : "Done"}
            </button>
            <span className="text-xs text-slate-400">Changes save automatically</span>
          </div>
        </form>
      </div>

      <div className="rounded-xl border border-red-200 bg-red-50 p-4">
        <h2 className="text-sm font-semibold text-red-700 mb-1">Danger zone</h2>
        <p className="text-sm text-slate-600 mb-3">
          Permanently delete this component and all its maintenance history. This cannot be undone.
        </p>
        {!confirmDelete ? (
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="rounded-xl border border-red-300 bg-white px-4 py-2 text-sm font-semibold text-red-600 transition hover:bg-red-50"
          >
            Delete component
          </button>
        ) : (
          <div className="mt-3 rounded-xl border border-red-200 bg-white p-3">
            <p className="text-sm font-semibold text-red-700 mb-3">Delete this component permanently?</p>
            {deleteState.error && (
              <p className="text-sm text-red-600 mb-2">{deleteState.error}</p>
            )}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
              >
                Cancel
              </button>
              <form action={deleteAction} className="inline">
                <input type="hidden" name="id" value={id} />
                <button
                  type="submit"
                  disabled={deletePending}
                  className="rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-700 disabled:opacity-60"
                >
                  {deletePending ? "Deleting…" : "Yes, delete"}
                </button>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
