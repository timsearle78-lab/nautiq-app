"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { deleteMaintenanceEvent } from "@/app/(app)/components/[id]/actions";

export function DeleteMaintenanceEventButton({
  eventId,
  componentId,
}: {
  eventId: string;
  componentId: string;
}) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleDelete() {
    setError(null);
    startTransition(async () => {
      try {
        await deleteMaintenanceEvent(eventId, componentId);
        router.refresh();
        setConfirming(false);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Delete failed");
      }
    });
  }

  return (
    <div className="relative flex justify-end">
      <button
        type="button"
        onClick={() => { setConfirming((v) => !v); setError(null); }}
        className="tap-target rounded-xl text-slate-400 transition hover:bg-red-50 hover:text-red-500 active:bg-red-50"
        aria-label="Delete maintenance record"
      >
        <Trash2 size={18} />
      </button>

      {confirming && (
        <div className="absolute right-0 bottom-full z-10 mb-1 w-44 rounded-xl border border-slate-200 bg-white p-2 shadow-lg">
          {error ? (
            <p className="mb-1.5 text-center text-xs text-red-500">{error}</p>
          ) : (
            <p className="mb-2 text-center text-xs text-slate-500">Delete?</p>
          )}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleDelete}
              disabled={isPending}
              className="tap-confirm flex-1 rounded-xl bg-red-600 font-semibold text-white transition hover:bg-red-700 disabled:opacity-60"
            >
              {isPending ? "…" : "Yes"}
            </button>
            <button
              type="button"
              onClick={() => { setConfirming(false); setError(null); }}
              disabled={isPending}
              className="tap-confirm flex-1 rounded-xl border border-slate-200 font-medium text-slate-600 transition hover:bg-slate-50"
            >
              No
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
