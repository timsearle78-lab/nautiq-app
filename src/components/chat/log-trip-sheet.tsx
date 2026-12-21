"use client";

import { useState, useEffect, useRef } from "react";
import { X, MapPin, Fuel, Camera, ImagePlus, Trash2 } from "lucide-react";
import { uploadWithProgress } from "@/lib/upload-with-progress";
import { UploadProgressBar } from "@/components/ui/upload-progress-bar";
import type { GpsCoords } from "@/hooks/use-trip-timer";
import NautiqLogo from "@/components/ui/nautiq-logo";
import VoiceTextarea from "@/components/ui/voice-textarea";
import { CrewPicker } from "@/components/trips/crew-picker";
import SaveSuccessSheet from "@/components/ui/save-success-sheet";
import NautiqSpinner from "@/components/ui/nautiq-spinner";
import { todayLocal } from "@/lib/format-date";
import { useOnlineStatus } from "@/hooks/use-online-status";
import { enqueue } from "@/lib/offline-queue";
import { useOfflineSync } from "@/components/providers/offline-sync-provider";
import { formatHours } from "@/lib/format-hours";

interface LogTripSheetProps {
  boatId: string;
  prefillEngineHours?: number | null;
  prefillStartedAt?: string | null;
  prefillEndedAt?: string | null;
  prefillFuelLitres?: number | null;
  prefillNotes?: string | null;
  prefillSource?: string;
  prefillStartCoords?: GpsCoords | null;
  prefillEndCoords?: GpsCoords | null;
  onClose: () => void;
  onSaved: () => void;
}

function toLocalDate(iso: string) {
  // Read the date portion directly from the ISO string — the AI stores
  // the user's intended local time as-if-UTC in timestamptz columns,
  // so the UTC date/time IS the intended local date/time.
  return iso.slice(0, 10);
}

function toLocalTime(iso: string) {
  return iso.slice(11, 16); // "HH:MM" — UTC portion = intended local time
}

function nowLocalTime() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

function buildIso(date: string, time: string) {
  if (!date) return null;
  // Store as local datetime string — no UTC conversion so times display correctly
  return time ? `${date}T${time}:00` : `${date}T00:00:00`;
}

function coordsLink(coords: GpsCoords) {
  return `https://www.google.com/maps?q=${coords.latitude.toFixed(6)},${coords.longitude.toFixed(6)}`;
}

function coordsLabel(coords: GpsCoords) {
  return `${coords.latitude.toFixed(4)}°, ${coords.longitude.toFixed(4)}°`;
}

export default function LogTripSheet({
  boatId,
  prefillEngineHours,
  prefillStartedAt,
  prefillEndedAt,
  prefillFuelLitres,
  prefillNotes,
  prefillSource,
  prefillStartCoords,
  prefillEndCoords,
  onClose,
  onSaved,
}: LogTripSheetProps) {
  const hasTimer = !!prefillStartedAt && !prefillSource;

  const [startDate, setStartDate] = useState(
    prefillStartedAt ? toLocalDate(prefillStartedAt) : todayLocal()
  );
  const [startTime, setStartTime] = useState(
    prefillStartedAt ? toLocalTime(prefillStartedAt) : ""
  );
  const [endDate, setEndDate] = useState(
    prefillEndedAt ? toLocalDate(prefillEndedAt) : prefillStartedAt ? toLocalDate(prefillStartedAt) : todayLocal()
  );
  const [endTime, setEndTime] = useState(
    prefillEndedAt ? toLocalTime(prefillEndedAt) : hasTimer ? nowLocalTime() : ""
  );
  const [engineHoursMode, setEngineHoursMode] = useState<"delta" | "meter">("delta");
  const [engineHours, setEngineHours] = useState(
    prefillEngineHours?.toString() ?? ""
  );
  const [meterReading, setMeterReading] = useState("");
  const [prevMeterTotal, setPrevMeterTotal] = useState<number | null>(null);
  const [engineInitialSet, setEngineInitialSet] = useState<boolean | null>(null);
  const [fuelLitres, setFuelLitres] = useState(prefillFuelLitres?.toString() ?? "");
  const [fuelAutoCalc, setFuelAutoCalc] = useState(!prefillFuelLitres);
  const [notes, setNotes] = useState(prefillNotes ?? "");
  const [crew, setCrew] = useState<string[]>([]);
  const [pob, setPob] = useState("");
  const [photos, setPhotos] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [photoUploadPct, setPhotoUploadPct] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const isOnline = useOnlineStatus();
  const { refreshPendingCount } = useOfflineSync();
  const MAX_PHOTOS = 3;

  function addFiles(files: FileList | null) {
    if (!files) return;
    const toAdd = Array.from(files).slice(0, MAX_PHOTOS - photos.length);
    setPreviews((p) => [...p, ...toAdd.map((f) => URL.createObjectURL(f))]);
    setPhotos((p) => [...p, ...toAdd]);
  }

  function removePhoto(i: number) {
    URL.revokeObjectURL(previews[i]);
    setPhotos((p) => p.filter((_, j) => j !== i));
    setPreviews((p) => p.filter((_, j) => j !== i));
  }

  type FuelPreview = { rate: number; fuelItem: { name: string; quantity: number; unit: string | null } | null } | null;
  const [fuelPreview, setFuelPreview] = useState<FuelPreview>(null);
  const fuelPreviewRef = useRef<FuelPreview>(null);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/boats/fuel-preview?boatId=${boatId}`)
      .then((r) => r.ok ? r.json() : null)
      .then((data) => {
        if (!cancelled && data?.rate) {
          fuelPreviewRef.current = data;
          setFuelPreview(data);
        }
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [boatId]);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/boats/engine-hours?boatId=${boatId}`)
      .then((r) => r.ok ? r.json() : null)
      .then((data) => {
        if (!cancelled && data != null) {
          setPrevMeterTotal(data.total ?? 0);
          setEngineInitialSet(data.initialSet ?? false);
        }
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [boatId]);

  const meterDelta = engineHoursMode === "meter" && meterReading && prevMeterTotal != null
    ? Math.round((parseFloat(meterReading) - prevMeterTotal) * 10) / 10
    : null;

  useEffect(() => {
    if (!fuelAutoCalc || !fuelPreview?.rate) return;
    const hours = engineHoursMode === "meter" ? (meterDelta ?? 0) : parseFloat(engineHours);
    if (!hours || hours <= 0) return;
    const estimated = Math.round(hours * fuelPreview.rate * 10) / 10;
    setFuelLitres(estimated.toString());
  }, [engineHours, meterDelta, engineHoursMode, fuelAutoCalc, fuelPreview]);

  async function handleSave() {
    if (!startDate) { setError("Enter a start date for this trip"); return; }
    let hours: number;
    if (engineHoursMode === "meter") {
      const reading = parseFloat(meterReading);
      if (!meterReading || isNaN(reading) || reading <= 0) { setError("Enter your current engine meter reading"); return; }
      if (prevMeterTotal != null && reading <= prevMeterTotal) { setError(`Engine meter reading must be greater than your previous total (${formatHours(prevMeterTotal)})`); return; }
      hours = meterDelta ?? 0;
    } else {
      hours = parseFloat(engineHours);
      if (!hours || hours <= 0) { setError("Enter engine hours for this trip"); return; }
    }

    if (!isOnline) {
      enqueue({
        type: "trip",
        payload: {
          boat_id: boatId,
          started_at: buildIso(startDate, startTime),
          ended_at: endTime ? buildIso(endDate, endTime) : null,
          engine_hours_delta: hours,
          fuel_added_litres: fuelLitres ? parseFloat(fuelLitres) : null,
          notes: notes || null,
          source: prefillSource ?? "manual",
          crew: crew.join("\n"),
          pob: pob || null,
        },
      });
      refreshPendingCount();
      setSaved(true);
      setTimeout(() => onSaved(), 1500);
      return;
    }

    setSaving(true);
    setError("");
    try {
      const res = await fetch("/api/trips/save", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(15000),
        body: JSON.stringify({
          boatId,
          started_at: buildIso(startDate, startTime),
          ended_at: endTime ? buildIso(endDate, endTime) : null,
          engine_hours_delta: hours,
          fuel_added_litres: fuelLitres ? parseFloat(fuelLitres) : null,
          notes: notes || null,
          source: prefillSource ?? "manual",
          crew,
          pob: pob || null,
          start_latitude: prefillStartCoords?.latitude ?? null,
          start_longitude: prefillStartCoords?.longitude ?? null,
          end_latitude: prefillEndCoords?.latitude ?? null,
          end_longitude: prefillEndCoords?.longitude ?? null,
        }),
      });
      if (res.ok) {
        const data = await res.json().catch(() => ({}));
        if (photos.length > 0 && data.id) {
          setPhotoUploadPct(0);
          try {
            await uploadWithProgress(`/api/trips/${data.id}/photos`, photos, "photos", setPhotoUploadPct);
          } catch (e) {
            console.error("Photo upload error:", e);
          } finally {
            setPhotoUploadPct(null);
          }
        }
        setSaved(true);
        setTimeout(() => onSaved(), 1500);
      } else {
        const data = await res.json().catch(() => ({}));
        setError(data.error ?? `Server error ${res.status}. Try again.`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error. Try again.");
    } finally {
      setSaving(false);
    }
  }

  const isBusy = saving || photoUploadPct !== null;
  if (saved) return <SaveSuccessSheet message="Trip saved!" />;

  return (
    <>
      {isBusy && <NautiqSpinner overlay />}
      <div className="fixed inset-0 z-40 bg-black/30" onClick={onClose} />
      <div className="sheet-panel fixed bottom-16 left-1/2 -translate-x-1/2 w-full max-w-[1040px] z-50 rounded-t-2xl bg-white shadow-xl animate-in slide-in-from-bottom duration-200 max-h-[calc(100dvh-4rem)] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
          <div>
            <div className="flex items-center gap-2">
              <NautiqLogo size={16} variant="icon" />
              <h2 className="text-base font-semibold text-slate-900">Log Trip</h2>
            </div>
            {hasTimer && (
              <p className="text-xs text-ocean-600 mt-0.5">Trip timer stopped — date and times pre-filled</p>
            )}
          </div>
          <button onClick={onClose} className="flex h-8 w-8 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100">
            <X size={18} />
          </button>
        </div>

        <div className="p-4 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Departure date <span className="text-red-500">*</span></label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => {
                  const val = e.target.value;
                  setStartDate(val);
                  // Keep end date in sync if it matched the old start date
                  if (endDate === startDate) setEndDate(val);
                }}
                className="w-full rounded-xl border border-slate-200 px-4 py-3 text-base focus:border-ocean-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Departure time</label>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-4 py-3 text-base focus:border-ocean-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Return date</label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-4 py-3 text-base focus:border-ocean-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Return time</label>
              <input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-4 py-3 text-base focus:border-ocean-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-sm font-medium text-slate-700">
                Engine hours <span className="text-red-500">*</span>
              </label>
              <div className="flex rounded-lg border border-slate-200 overflow-hidden text-xs">
                <button
                  type="button"
                  onClick={() => setEngineHoursMode("delta")}
                  className={`px-2.5 py-1 transition ${engineHoursMode === "delta" ? "bg-ocean-600 text-white font-medium" : "bg-white text-slate-500 hover:bg-slate-50"}`}
                >
                  Hours on trip
                </button>
                <button
                  type="button"
                  onClick={() => setEngineHoursMode("meter")}
                  className={`px-2.5 py-1 transition border-l border-slate-200 ${engineHoursMode === "meter" ? "bg-ocean-600 text-white font-medium" : "bg-white text-slate-500 hover:bg-slate-50"}`}
                >
                  Engine meter
                </button>
              </div>
            </div>
            {engineHoursMode === "delta" ? (
              <input
                type="number"
                min="0"
                step="0.1"
                value={engineHours}
                onChange={(e) => setEngineHours(e.target.value)}
                onBlur={(e) => { const v = parseFloat(e.target.value); if (!isNaN(v)) setEngineHours(String(Math.round(v * 10) / 10)); }}
                placeholder="e.g. 2.5 — hours you ran the engine on this trip"
                className="w-full rounded-xl border border-slate-200 px-4 py-3 text-base focus:border-ocean-500 focus:outline-none"
              />
            ) : (
              <div>
                {prevMeterTotal != null && (
                  <p className="mb-1.5 text-xs text-slate-500">
                    Previous reading: <span className="font-semibold text-slate-700">{formatHours(prevMeterTotal)}</span>
                  </p>
                )}
                <input
                  type="number"
                  min="0"
                  step="0.1"
                  value={meterReading}
                  onChange={(e) => setMeterReading(e.target.value)}
                  onBlur={(e) => { const v = parseFloat(e.target.value); if (!isNaN(v)) setMeterReading(String(Math.round(v * 10) / 10)); }}
                  placeholder="Enter current meter reading"
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 text-base focus:border-ocean-500 focus:outline-none"
                />
                {meterDelta != null && meterDelta > 0 && (
                  <p className="mt-1.5 text-xs text-ocean-700">
                    Hours on this trip: <span className="font-semibold">{formatHours(meterDelta)}</span>
                    {prevMeterTotal != null && <span className="text-slate-500"> ({formatHours(prevMeterTotal)} → {formatHours(meterReading)})</span>}
                  </p>
                )}
                {meterDelta != null && meterDelta <= 0 && meterReading && (
                  <p className="mt-1.5 text-xs text-red-600">Reading must be higher than your previous total ({formatHours(prevMeterTotal)})</p>
                )}
              </div>
            )}
            {engineInitialSet === false && (engineHours || meterReading) && (
              <div className="mt-2 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5">
                <span className="text-amber-500 mt-0.5 flex-shrink-0 text-base leading-none">⚠</span>
                <p className="text-xs text-amber-800 leading-snug">
                  No engine meter starting point set.{" "}
                  <a href="/settings" className="font-medium underline">
                    Set it in Settings
                  </a>{" "}
                  so your running total and fuel estimates stay accurate.
                </p>
              </div>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">Fuel used (litres)</label>
            <input
              type="number"
              min="0"
              step="1"
              value={fuelLitres}
              onChange={(e) => { setFuelAutoCalc(false); setFuelLitres(e.target.value); }}
              placeholder="Optional — leave blank to estimate automatically"
              className="w-full rounded-xl border border-slate-200 px-4 py-3 text-base focus:border-ocean-500 focus:outline-none"
            />
            {fuelAutoCalc && fuelLitres && fuelPreview?.rate && (
              <p className="mt-1 text-xs text-ocean-600">Estimated from engine hours</p>
            )}
            {!fuelAutoCalc && fuelPreview?.rate && (
              <button
                type="button"
                onClick={() => setFuelAutoCalc(true)}
                className="mt-1 text-xs text-ocean-600 underline"
              >
                Recalculate from engine hours
              </button>
            )}
            {(() => {
              const hours = engineHoursMode === "meter" ? (meterDelta ?? 0) : parseFloat(engineHours);
              const fp = fuelPreview;
              if (!fp || !hours || hours <= 0 || fuelLitres) return null;
              const estimated = Math.round(hours * fp.rate * 10) / 10;
              const itemName = fp.fuelItem?.name ?? "fuel";
              const currentStock = fp.fuelItem ? fp.fuelItem.quantity : null;
              const unit = fp.fuelItem?.unit ?? "L";
              return (
                <div className="mt-2 flex items-start gap-2 rounded-xl border border-ocean-200 bg-ocean-50 px-3 py-2.5">
                  <Fuel size={15} className="text-ocean-500 mt-0.5 flex-shrink-0" />
                  <div className="text-sm text-ocean-800 leading-snug">
                    <span className="font-semibold">~{estimated} L</span> of <span className="font-medium">{itemName}</span> will be estimated and deducted from inventory
                    {currentStock != null && (
                      <span className="text-ocean-600"> (currently {currentStock} {unit})</span>
                    )}
                  </div>
                </div>
              );
            })()}
          </div>

          <CrewPicker boatId={boatId} crew={crew} onCrewChange={setCrew} pob={pob} onPobChange={setPob} />

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">Notes</label>
            <VoiceTextarea
              value={notes}
              onChange={setNotes}
              placeholder="Where you went, any issues…"
              rows={3}
            />
          </div>

          {/* Photos */}
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">
              Photos <span className="text-xs font-normal text-slate-400">up to {MAX_PHOTOS}</span>
            </label>
            {previews.length > 0 && (
              <div className="flex gap-2 mb-2 flex-wrap">
                {previews.map((src, i) => (
                  <div key={i} className="relative">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={src} alt="" className="w-20 h-20 object-cover rounded-xl border border-slate-200" />
                    <button
                      type="button"
                      onClick={() => removePhoto(i)}
                      className="tap-badge absolute -top-2 -right-2 flex h-6 w-6 items-center justify-center rounded-full bg-red-500 text-white shadow"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                ))}
              </div>
            )}
            {photos.length < MAX_PHOTOS && (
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

          {(prefillStartCoords || prefillEndCoords) && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 space-y-2">
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide flex items-center gap-1.5">
                <MapPin size={12} /> GPS locations
              </p>
              {prefillStartCoords && (
                <div className="flex items-center justify-between">
                  <span className="text-sm text-slate-600">Departure</span>
                  <a
                    href={coordsLink(prefillStartCoords)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm font-medium text-ocean-600 hover:underline"
                  >
                    {coordsLabel(prefillStartCoords)}
                  </a>
                </div>
              )}
              {prefillEndCoords && (
                <div className="flex items-center justify-between">
                  <span className="text-sm text-slate-600">Return</span>
                  <a
                    href={coordsLink(prefillEndCoords)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm font-medium text-ocean-600 hover:underline"
                  >
                    {coordsLabel(prefillEndCoords)}
                  </a>
                </div>
              )}
            </div>
          )}

          {error && <p className="text-sm text-red-600">{error}</p>}
        </div>

        <div className="px-4 pb-6 pt-2">
          <UploadProgressBar pct={photoUploadPct} />
          <button
            onClick={handleSave}
            disabled={isBusy}
            className="w-full rounded-xl btn-primary py-3.5 text-base font-semibold text-white transition disabled:opacity-50 mt-2"
          >
            {photoUploadPct !== null ? (photoUploadPct < 100 ? `Uploading… ${photoUploadPct}%` : "Uploading…") : saving ? "Saving…" : "Save Trip"}
          </button>
        </div>
      </div>
    </>
  );
}
