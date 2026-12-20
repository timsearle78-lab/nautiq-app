"use client";

import { Check, AlertCircle } from "lucide-react";
import type { AutoSaveStatus as Status } from "@/hooks/use-auto-save";

/** Small, quiet save indicator. Shows nothing while typing; "Saved" fades after a moment. */
export default function AutoSaveStatus({
  status,
  error,
  onRetry,
  className = "",
}: {
  status: Status;
  error?: string | null;
  onRetry?: () => void;
  className?: string;
}) {
  if (status === "error") {
    return (
      <span className={`inline-flex items-center gap-1.5 text-xs font-medium text-red-600 ${className}`} role="alert">
        <AlertCircle size={13} />
        {error ?? "Couldn't save"}
        {onRetry && (
          <button type="button" onClick={onRetry} className="underline underline-offset-2 font-semibold">
            Retry
          </button>
        )}
      </span>
    );
  }
  if (status === "invalid") {
    return (
      <span className={`inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 ${className}`}>
        <AlertCircle size={13} />
        Not saved — fill in the required fields
      </span>
    );
  }
  return (
    <span
      aria-live="polite"
      className={`inline-flex items-center gap-1 text-xs font-medium text-slate-400 transition-opacity duration-500 ${
        status === "idle" ? "opacity-0" : "opacity-100"
      } ${className}`}
    >
      {status === "saving" ? (
        "Saving…"
      ) : (
        <>
          <Check size={13} />
          Saved
        </>
      )}
    </span>
  );
}
