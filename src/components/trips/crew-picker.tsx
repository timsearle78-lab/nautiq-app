"use client";

import { useEffect, useState } from "react";
import { Plus, X, Users } from "lucide-react";

const inputCls =
  "w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-ocean-500 focus:ring-2 focus:ring-ocean-100";

/**
 * Pick crew for a trip. Names used on this boat before are offered as chips;
 * type a first name and tap Add for someone new (they'll be offered next time).
 * Also holds the POB (people on board) number, which follows crew + 1 (you)
 * until it is changed by hand.
 */
export function CrewPicker({
  boatId,
  crew,
  onCrewChange,
  pob,
  onPobChange,
  formNames = false,
}: {
  boatId: string;
  crew: string[];
  onCrewChange: (crew: string[]) => void;
  pob: string;
  onPobChange: (pob: string) => void;
  /** Render hidden inputs named crew / pob for plain form submits */
  formNames?: boolean;
}) {
  const [known, setKnown] = useState<string[]>([]);
  const [newName, setNewName] = useState("");
  const [pobTouched, setPobTouched] = useState(pob !== "");

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/boats/crew-names?boatId=${encodeURIComponent(boatId)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (!cancelled && Array.isArray(d?.names)) setKnown(d.names); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [boatId]);

  const has = (name: string) => crew.some((c) => c.toLowerCase() === name.toLowerCase());

  function setCrew(next: string[]) {
    onCrewChange(next);
    if (!pobTouched) onPobChange(next.length > 0 ? String(next.length + 1) : "");
  }

  function addNew() {
    const name = newName.trim().replace(/\s+/g, " ").slice(0, 60);
    if (!name) return;
    if (!has(name)) setCrew([...crew, name]);
    if (!known.some((k) => k.toLowerCase() === name.toLowerCase())) setKnown((k) => [...k, name]);
    setNewName("");
  }

  const suggestions = known.filter((k) => !has(k));

  return (
    <div className="space-y-3">
      <div>
        <label className="flex items-center gap-1.5 text-sm font-medium text-slate-700 mb-1.5">
          <Users size={14} className="text-ocean-600" /> Crew <span className="font-normal text-slate-400">(optional)</span>
        </label>

        {crew.length > 0 && (
          <div className="flex flex-wrap gap-2 mb-2">
            {crew.map((name) => (
              <span key={name} className="inline-flex min-h-11 items-center gap-1 rounded-full bg-ocean-600 pl-3.5 pr-1 text-sm font-medium text-white">
                {name}
                <button
                  type="button"
                  onClick={() => setCrew(crew.filter((c) => c !== name))}
                  aria-label={`Remove ${name}`}
                  className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-white/20"
                >
                  <X size={14} />
                </button>
              </span>
            ))}
          </div>
        )}

        {suggestions.length > 0 && (
          <div className="flex flex-wrap gap-2 mb-2">
            {suggestions.map((name) => (
              <button
                key={name}
                type="button"
                onClick={() => setCrew([...crew, name])}
                className="inline-flex min-h-11 items-center gap-1 rounded-full border border-slate-200 bg-white px-3.5 text-sm text-slate-700 transition hover:border-ocean-300 hover:text-ocean-700"
              >
                <Plus size={13} /> {name}
              </button>
            ))}
          </div>
        )}

        <div className="flex gap-2">
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addNew(); } }}
            placeholder={known.length ? "Someone new? Type a first name" : "Type a first name"}
            autoCapitalize="words"
            maxLength={60}
            data-no-autosave
            className={inputCls}
          />
          <button
            type="button"
            onClick={addNew}
            disabled={!newName.trim()}
            className="min-h-11 shrink-0 rounded-xl border border-ocean-200 bg-ocean-50 px-4 text-sm font-semibold text-ocean-700 transition disabled:opacity-40"
          >
            Add
          </button>
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium text-slate-700 mb-1.5">
          POB <span className="font-normal text-slate-400">(people on board, including you)</span>
        </label>
        <input
          type="number"
          inputMode="numeric"
          min={0}
          max={999}
          step={1}
          value={pob}
          onChange={(e) => { setPobTouched(true); onPobChange(e.target.value); }}
          placeholder="e.g. 3"
          className={`${inputCls} max-w-[8rem]`}
        />
      </div>

      {formNames && (
        <>
          <input type="hidden" name="crew_present" value="1" />
          {crew.map((name) => <input key={name} type="hidden" name="crew" value={name} />)}
          <input type="hidden" name="pob" value={pob} />
        </>
      )}
    </div>
  );
}
