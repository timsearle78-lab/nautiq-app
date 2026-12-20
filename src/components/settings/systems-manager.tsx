"use client";

import { useActionState } from "react";
import SwipeRow from "@/components/ui/swipe-row";
import { DeleteRowButton } from "@/components/ui/row-actions";
import { addSystem, deleteSystem } from "@/app/(app)/settings/actions";

type SystemRow = { id: string; name: string };

type AddProps = { boatId: string };

function AddSystemForm({ boatId }: AddProps) {
  const [state, action, pending] = useActionState(addSystem, {});

  return (
    <form action={action} className="flex gap-2 mt-3">
      <input type="hidden" name="boat_id" value={boatId} />
      <input
        name="name"
        required
        placeholder="e.g. Engine, Electrical, Deck"
        className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-ocean-500 focus:ring-2 focus:ring-ocean-100"
      />
      <button
        type="submit"
        disabled={pending}
        className="rounded-xl btn-primary px-4 py-2 text-sm font-medium text-white transition disabled:opacity-60 whitespace-nowrap"
      >
        {pending ? "Adding…" : "Add"}
      </button>
      {state.error && <span className="text-sm text-red-600 self-center">{state.error}</span>}
    </form>
  );
}

export function SystemsManager({ boatId, systems }: { boatId: string; systems: SystemRow[] }) {
  return (
    <div>
      {systems.length === 0 ? (
        <p className="text-sm text-slate-500">No systems yet. Add one below.</p>
      ) : (
        <ul className="space-y-1">
          {systems.map((s) => (
            <li key={s.id}>
              <SwipeRow canEdit={false} className="rounded-lg">
                <div className="flex items-center justify-between gap-3 rounded-lg border border-slate-100 bg-slate-50 pl-3 pr-1 py-0.5">
                  <span className="text-sm text-slate-800">{s.name}</span>
                  <DeleteRowButton label={`Delete ${s.name}`} action={deleteSystem} fields={{ system_id: s.id }} />
                </div>
              </SwipeRow>
            </li>
          ))}
        </ul>
      )}
      <AddSystemForm boatId={boatId} />
    </div>
  );
}
