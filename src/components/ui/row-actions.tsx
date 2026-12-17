"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Pencil, Trash2 } from "lucide-react";

/**
 * Standard list-row actions (44px touch targets, 8px apart).
 * Both carry data-swipe-action so <SwipeRow> can trigger them:
 *   swipe right → edit, swipe left → delete (shows the confirmation).
 */

export function EditRowButton({
  href,
  onClick,
  label,
  tone = "light",
}: {
  href?: string;
  onClick?: () => void;
  label: string;
  tone?: "light" | "dark";
}) {
  const cls =
    tone === "dark"
      ? "tap-target rounded-xl text-white/60 transition hover:bg-white/10 hover:text-white active:bg-white/10"
      : "tap-target rounded-xl text-slate-400 transition hover:bg-ocean-50 hover:text-ocean-600 active:bg-ocean-50";
  if (href) {
    return (
      <Link href={href} onClick={onClick} className={cls} aria-label={label} title={label} data-swipe-action="edit">
        <Pencil size={18} />
      </Link>
    );
  }
  return (
    <button type="button" onClick={onClick} className={cls} aria-label={label} title={label} data-swipe-action="edit">
      <Pencil size={18} />
    </button>
  );
}

type ActionResult = { error?: string } | void | undefined;

export function DeleteRowButton({
  label,
  action,
  fields,
  onConfirm,
  confirmText = "Delete?",
}: {
  label: string;
  /** A server action with the (prevState, formData) signature */
  action?: (prev: { error?: string; success?: string }, formData: FormData) => Promise<ActionResult | { success?: string }>;
  /** Form fields sent to `action` */
  fields?: Record<string, string>;
  /** Alternative to `action` for client-side deletes */
  onConfirm?: () => Promise<ActionResult>;
  confirmText?: string;
}) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function handleDelete() {
    setError(null);
    startTransition(async () => {
      let res: ActionResult | { success?: string };
      if (action) {
        const fd = new FormData();
        for (const [k, v] of Object.entries(fields ?? {})) fd.set(k, v);
        res = await action({}, fd);
      } else if (onConfirm) {
        res = await onConfirm();
      }
      if (res && "error" in res && res.error) {
        setError(res.error);
        return;
      }
      setConfirming(false);
      router.refresh();
    });
  }

  if (confirming) {
    return (
      <div className="flex items-center gap-2 shrink-0">
        <span className="text-xs font-semibold text-red-600">{error ?? confirmText}</span>
        <button
          type="button"
          onClick={handleDelete}
          disabled={pending}
          className="tap-confirm rounded-xl bg-red-600 font-semibold text-white transition hover:bg-red-700 disabled:opacity-60"
        >
          {pending ? "…" : "Yes"}
        </button>
        <button
          type="button"
          onClick={() => { setConfirming(false); setError(null); }}
          disabled={pending}
          className="tap-confirm rounded-xl border border-slate-200 bg-white font-medium text-slate-600 transition hover:bg-slate-50"
        >
          No
        </button>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={() => setConfirming(true)}
      className="tap-target rounded-xl text-slate-400 transition hover:bg-red-50 hover:text-red-500 active:bg-red-50"
      aria-label={label}
      title={label}
      data-swipe-action="delete"
    >
      <Trash2 size={18} />
    </button>
  );
}
