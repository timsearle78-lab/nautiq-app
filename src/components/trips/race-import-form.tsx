"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { decodeRaceImport, fmtRaceDuration, raceNotes, raceTitle, type RaceImport } from "@/lib/race-import";
import { saveRaceTrip } from "@/app/(app)/trips/import-race/actions";
import { TrackSketch } from "./track-sketch";

type Boat = { id: string; name: string };

const inputClass = "w-full rounded-xl border border-slate-200 px-4 py-3 text-base focus:border-ocean-500 focus:outline-none";
const labelClass = "block text-sm font-medium text-slate-700 mb-1.5";

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div style={{ fontSize: 20, fontWeight: 800, color: "var(--color-navy-700)" }}>{value}</div>
      <div style={{ fontSize: 11, color: "var(--color-navy-mute)", marginTop: 2 }}>{label}</div>
    </div>
  );
}

function subscribeHash(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}

export function RaceImportForm({ boats, selectedBoatId }: { boats: Boat[]; selectedBoatId: string | null }) {
  // The race is in the link's #fragment, which only the browser sees (null while rendering on the server).
  const hash = useSyncExternalStore(subscribeHash, () => window.location.hash, () => null);
  const race = useMemo(() => {
    if (hash === null) return undefined;
    const encoded = new URLSearchParams(hash.slice(1)).get("r");
    return encoded ? decodeRaceImport(encoded) : null;
  }, [hash]);

  if (race === undefined) return <div className="card p-6 text-center text-slate-500">Reading the race…</div>;
  if (race === null) {
    return (
      <div className="card p-6 space-y-2">
        <div style={{ fontWeight: 800, color: "var(--color-navy-700)" }}>No race to log</div>
        <p className="text-sm text-slate-600">
          Open this page from NautIQ-Race: finish a race, then tap <b>Send to NautIQ</b> on the after-race screen.
        </p>
      </div>
    );
  }
  if (boats.length === 0) {
    return <div className="card p-6 text-sm text-slate-600">Add your boat in NautIQ first, then send the race again.</div>;
  }
  return <RaceImportFields race={race} boats={boats} selectedBoatId={selectedBoatId} />;
}

function RaceImportFields({ race, boats, selectedBoatId }: { race: RaceImport; boats: Boat[]; selectedBoatId: string | null }) {
  const router = useRouter();
  const [boatId, setBoatId] = useState(() => {
    const byName = boats.find((b) => race.boat && b.name.trim().toLowerCase() === race.boat.trim().toLowerCase());
    return byName?.id ?? boats.find((b) => b.id === selectedBoatId)?.id ?? boats[0]?.id ?? "";
  });
  const [crew, setCrew] = useState(() => race.crew.join(", "));
  const [engineHours, setEngineHours] = useState("0");
  const [notes, setNotes] = useState(() => raceNotes(race));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    setSaving(true);
    setError(null);
    const hours = engineHours.trim() === "" ? null : Number(engineHours);
    const res = await saveRaceTrip({
      race,
      boatId,
      crew: crew.split(","),
      engineHours: hours != null && Number.isFinite(hours) ? hours : null,
      notes,
    });
    setSaving(false);
    if (res.ok) {
      // Drop the race from the address so a refresh can't send it again.
      history.replaceState(null, "", window.location.pathname);
      router.push("/trips");
    } else {
      setError(res.error);
    }
  }

  const start = new Date(race.start);
  return (
    <div className="space-y-4 pb-8">
      <div className="card p-4 space-y-3">
        <div>
          <div style={{ fontSize: 16, fontWeight: 800, color: "var(--color-navy-700)" }}>{raceTitle(race)}</div>
          <div style={{ fontSize: 13, color: "var(--color-navy-mute)" }}>
            {start.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short", year: "numeric" })} · start{" "}
            {start.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}
          </div>
        </div>
        <div className="flex gap-4 items-start">
          <TrackSketch track={race.track} height={110} />
          <div className="grid grid-cols-2 gap-3 flex-1">
            <Stat label="Elapsed" value={fmtRaceDuration(race.elapsed_s)} />
            <Stat label="Corrected" value={race.corrected_s != null ? fmtRaceDuration(race.corrected_s) : "—"} />
            <Stat label="Sailed" value={`${race.distance_nm.toFixed(1)} nm`} />
            <Stat label="Avg / max" value={`${race.avg_kn?.toFixed(1) ?? "—"} / ${race.max_kn?.toFixed(1) ?? "—"} kn`} />
          </div>
        </div>
        {race.legs.length > 0 && (
          <table className="w-full text-sm" style={{ color: "var(--color-navy-700)" }}>
            <tbody>
              {race.legs.map((l, i) => (
                <tr key={i} style={{ borderTop: "1px solid #DBE3EA" }}>
                  <td className="py-1">{i + 1}. {l.to}</td>
                  <td className="py-1 text-right tabular-nums">{fmtRaceDuration(l.s)}</td>
                  <td className="py-1 text-right tabular-nums">{l.nm.toFixed(2)} nm</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="card p-4 space-y-4">
        <div>
          <label className={labelClass} htmlFor="boat">Boat</label>
          <select id="boat" className={inputClass} value={boatId} onChange={(e) => setBoatId(e.target.value)}>
            {boats.map((b) => (
              <option key={b.id} value={b.id}>{b.name}</option>
            ))}
          </select>
        </div>
        <div>
          <label className={labelClass} htmlFor="crew">Crew</label>
          <input id="crew" className={inputClass} value={crew} onChange={(e) => setCrew(e.target.value)} placeholder="Names, separated by commas" />
        </div>
        <div>
          <label className={labelClass} htmlFor="hours">Engine hours on this trip</label>
          <input id="hours" className={inputClass} inputMode="decimal" value={engineHours} onChange={(e) => setEngineHours(e.target.value)} />
          <p className="text-xs text-slate-500 mt-1">0 if you sailed off the mooring. Used for maintenance due dates.</p>
        </div>
        <div>
          <label className={labelClass} htmlFor="notes">Notes</label>
          <textarea id="notes" className={inputClass} rows={4} value={notes} onChange={(e) => setNotes(e.target.value)} />
        </div>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button
          onClick={save}
          disabled={saving || !boatId}
          className="w-full rounded-xl btn-primary py-3.5 text-base font-semibold text-white transition disabled:opacity-50"
        >
          {saving ? "Saving…" : "Save race as trip"}
        </button>
      </div>
    </div>
  );
}
