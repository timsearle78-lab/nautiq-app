"use client";

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";

export type AutoSaveStatus = "idle" | "saving" | "saved" | "error" | "invalid";

type Result = { error?: string } | void | undefined | Record<string, unknown>;

/**
 * Auto-save a form in the background.
 *  - Text typing: saves ~1.2s after the user stops typing (never per keystroke)
 *  - Selects, checkboxes, radios, dates: save almost immediately
 *  - Leaving a field (blur) or calling flush(): saves straight away if anything changed
 *  - Skips saving while the form is invalid (e.g. a required field is empty)
 * Pass any server action with the (prevState, formData) signature.
 */
export function useAutoSave(
  formRef: RefObject<HTMLFormElement | null>,
  action: (prev: never, formData: FormData) => Promise<Result>,
  { delay = 1200, enabled = true }: { delay?: number; enabled?: boolean } = {},
) {
  const [status, setStatus] = useState<AutoSaveStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dirty = useRef(false);
  const inFlight = useRef<Promise<void> | null>(null);
  const actionRef = useRef(action);
  actionRef.current = action;

  /** Saves now if anything changed. Resolves true when everything is saved. */
  const save = useCallback(async (formOverride?: HTMLFormElement): Promise<boolean> => {
    if (timer.current) { clearTimeout(timer.current); timer.current = null; }
    const form = formOverride ?? formRef.current;
    if (!form) return false;
    if (!dirty.current && !inFlight.current) return true;
    if (inFlight.current) {
      // Wait for the current save, then save again with the latest values
      await inFlight.current;
      return save(form);
    }
    if (!form.checkValidity()) {
      setStatus("invalid");
      return false;
    }
    dirty.current = false;
    setStatus("saving");
    const run = (async (): Promise<void> => {
      try {
        const res = (await actionRef.current({} as never, new FormData(form))) as Result;
        const err = res && typeof res === "object" && "error" in res ? (res.error as string | undefined) : undefined;
        if (err) {
          dirty.current = true;
          setError(err);
          setStatus("error");
        } else {
          setError(null);
          setStatus(dirty.current ? "saving" : "saved");
        }
      } catch {
        dirty.current = true;
        setError("Couldn't save — check your connection");
        setStatus("error");
      }
    })();
    inFlight.current = run;
    await run;
    inFlight.current = null;
    return !dirty.current;
  }, [formRef]);

  const schedule = useCallback((ms: number) => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => { void save(); }, ms);
  }, [save]);

  useEffect(() => {
    const form = formRef.current;
    if (!enabled || !form) return;
    function onChange(e: Event) {
      const t = e.target as HTMLInputElement;
      if (!t?.name || t.dataset.noAutosave !== undefined) return;
      dirty.current = true;
      const typing = e.type === "input" && (t.tagName === "TEXTAREA" || ["text", "search", "email", "number", "tel", "url"].includes(t.type));
      if (e.type === "input" && !typing) return; // non-text inputs handled by "change"
      schedule(typing ? delay : 150);
    }
    function onBlur(e: FocusEvent) {
      const t = e.target as HTMLElement;
      if (dirty.current && t && form!.contains(t)) void save();
    }
    function onHide() {
      if (document.visibilityState === "hidden" && dirty.current) void save();
    }
    form.addEventListener("input", onChange);
    form.addEventListener("change", onChange);
    form.addEventListener("focusout", onBlur);
    document.addEventListener("visibilitychange", onHide);
    // Stop Enter from doing a full form submit; just save
    function onSubmit(e: Event) { e.preventDefault(); dirty.current = true; void save(); }
    form.addEventListener("submit", onSubmit);
    return () => {
      form.removeEventListener("input", onChange);
      form.removeEventListener("change", onChange);
      form.removeEventListener("focusout", onBlur);
      form.removeEventListener("submit", onSubmit);
      document.removeEventListener("visibilitychange", onHide);
      // The ref is already cleared on unmount, so save the form we captured
      if (dirty.current) void save(form);
    };
  }, [formRef, schedule, save, delay, enabled]);

  // "Saved" fades back to idle after a moment
  useEffect(() => {
    if (status !== "saved") return;
    const t = setTimeout(() => setStatus("idle"), 2500);
    return () => clearTimeout(t);
  }, [status]);

  /** Mark the form changed (for values set programmatically, e.g. photo uploads). */
  const markDirty = useCallback(() => { dirty.current = true; schedule(150); }, [schedule]);

  return { status, error, flush: () => save(), markDirty, retry: () => { dirty.current = true; void save(); } };
}
