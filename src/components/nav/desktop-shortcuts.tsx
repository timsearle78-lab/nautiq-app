"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";

function typingInField(t: EventTarget | null) {
  const el = t as HTMLElement | null;
  if (!el) return false;
  const tag = el.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || el.isContentEditable;
}

/** Closes the top-most drawer by clicking its backdrop, the same as a click outside it. */
function closeTopDrawer(): boolean {
  const panels = Array.from(document.querySelectorAll<HTMLElement>(".sheet-panel, .sheet-side"));
  const top = panels[panels.length - 1];
  if (!top) return false;
  if (top.classList.contains("sheet-side")) {
    top.closest<HTMLElement>(".sheet-host")?.click();
    return true;
  }
  const prev = top.previousElementSibling as HTMLElement | null;
  if (prev && prev.classList.contains("fixed") && prev.classList.contains("inset-0")) {
    prev.click();
    return true;
  }
  return false;
}

/**
 * Desktop keyboard shortcuts (1024px and up only):
 *   T  log a trip      M  log maintenance      /  ask the assistant      Esc  close a drawer
 */
export default function DesktopShortcuts() {
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (!window.matchMedia("(min-width: 1024px)").matches) return;
      if (e.key === "Escape") {
        if (closeTopDrawer()) e.preventDefault();
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey || typingInField(e.target)) return;
      if (document.querySelector(".sheet-panel, .sheet-side")) return;
      const k = e.key.toLowerCase();
      if (k === "t") {
        e.preventDefault();
        window.dispatchEvent(new CustomEvent("nautiq:open-log-trip"));
      } else if (k === "m") {
        e.preventDefault();
        window.dispatchEvent(new CustomEvent("nautiq:open-log-maintenance"));
      } else if (e.key === "/") {
        e.preventDefault();
        if (pathname === "/chat" || pathname === "/") window.dispatchEvent(new CustomEvent("nautiq:focus-chat"));
        else { sessionStorage.setItem("nautiq_focus_chat", "1"); router.push("/chat"); }
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [pathname, router]);

  return null;
}
