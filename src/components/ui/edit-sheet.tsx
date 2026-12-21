"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Pencil, X } from "lucide-react";

/**
 * The standard edit pop-up: a bottom sheet on phones, a right-hand drawer on
 * desktop (via .sheet-panel), with the title and a close ✕ at the top.
 * Opened by its Pencil button, or automatically when the page URL has ?edit=1
 * (list pencils link that way). Closing an ?edit=1 pop-up goes back to where
 * you came from, so editing from a list returns you to the list.
 * Forms inside can call useEditSheet()?.close() for their Done button.
 */

type EditSheetCtx = { close: () => void };
const Ctx = createContext<EditSheetCtx | null>(null);
export const useEditSheet = () => useContext(Ctx);

export default function EditSheet({
  title,
  icon,
  label = "Edit",
  children,
}: {
  title: string;
  icon?: ReactNode;
  label?: string;
  children: ReactNode;
}) {
  const params = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const fromLink = params.get("edit") === "1";
  const [open, setOpen] = useState(fromLink);

  const close = useCallback(() => {
    setOpen(false);
    if (fromLink) {
      // Came here from a list's pencil: go back to it. Otherwise just drop ?edit=1.
      if (window.history.length > 1) router.back();
      else router.replace(pathname, { scroll: false });
    }
    router.refresh();
  }, [fromLink, pathname, router]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, close]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:border-ocean-500 hover:text-ocean-600"
        aria-label={title}
      >
        <Pencil size={16} />
        {label}
      </button>
      {open && createPortal(
        <Ctx.Provider value={{ close }}>
          <div className="fixed inset-0 z-40 bg-black/30" onClick={close} />
          <div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            className="sheet-panel fixed bottom-16 left-1/2 -translate-x-1/2 w-full max-w-[1040px] z-50 rounded-t-2xl bg-white shadow-xl animate-in slide-in-from-bottom duration-200 max-h-[calc(100dvh-4rem)] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 sticky top-0 bg-white z-10">
              <div className="flex items-center gap-2 min-w-0">
                {icon}
                <h2 className="text-base font-semibold text-slate-900 truncate">{title}</h2>
              </div>
              <button type="button" onClick={close} className="tap-target rounded-full text-slate-400 hover:text-slate-700" aria-label="Close">
                <X size={18} />
              </button>
            </div>
            <div className="p-4">{children}</div>
          </div>
        </Ctx.Provider>,
        document.body
      )}
    </>
  );
}
