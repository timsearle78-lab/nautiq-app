"use client";

import { useRef, useState, type ReactNode } from "react";
import { Pencil, Trash2 } from "lucide-react";

/**
 * Touch swipe actions for a list row.
 *   Swipe left  → delete (clicks the row's [data-swipe-action="delete"] button,
 *                 so the row's existing confirmation still shows)
 *   Swipe right → edit   (clicks the row's [data-swipe-action="edit"] button/link)
 *
 * Touch only — mouse and pen users keep using the on-row buttons.
 * Vertical scrolling is unaffected (touch-action: pan-y).
 */
const THRESHOLD = 80; // px the row must travel to trigger an action
const MAX_TRAVEL = 120;

export default function SwipeRow({
  children,
  className = "",
  canEdit = true,
  canDelete = true,
}: {
  children: ReactNode;
  className?: string;
  canEdit?: boolean;
  canDelete?: boolean;
}) {
  const rowRef = useRef<HTMLDivElement>(null);
  const start = useRef<{ x: number; y: number; id: number } | null>(null);
  const axis = useRef<"x" | "y" | null>(null);
  const justSwiped = useRef(false);
  const [dx, setDx] = useState(0);
  const [dragging, setDragging] = useState(false);

  function reset() {
    start.current = null;
    axis.current = null;
    setDragging(false);
    setDx(0);
  }

  function onPointerDown(e: React.PointerEvent) {
    if (e.pointerType !== "touch") return;
    // Leave text fields, selects and sliders alone
    if ((e.target as HTMLElement).closest("input, textarea, select")) return;
    start.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
    axis.current = null;
  }

  function onPointerMove(e: React.PointerEvent) {
    const s = start.current;
    if (!s || e.pointerId !== s.id) return;
    const mx = e.clientX - s.x;
    const my = e.clientY - s.y;
    if (!axis.current) {
      if (Math.abs(mx) < 10 && Math.abs(my) < 10) return;
      axis.current = Math.abs(mx) > Math.abs(my) ? "x" : "y";
      if (axis.current === "x") {
        setDragging(true);
        rowRef.current?.setPointerCapture(e.pointerId);
      }
    }
    if (axis.current !== "x") return;
    let next = Math.max(-MAX_TRAVEL, Math.min(MAX_TRAVEL, mx));
    if (next < 0 && !canDelete) next = 0;
    if (next > 0 && !canEdit) next = 0;
    setDx(next);
  }

  function onPointerUp() {
    if (axis.current === "x") {
      // Swallow the click that follows a drag so links under the finger don't fire
      justSwiped.current = true;
      setTimeout(() => { justSwiped.current = false; }, 0);
      const action = dx <= -THRESHOLD ? "delete" : dx >= THRESHOLD ? "edit" : null;
      if (action) {
        const target = rowRef.current?.querySelector<HTMLElement>(`[data-swipe-action="${action}"]`);
        if (target) {
          if (navigator.vibrate) navigator.vibrate(10);
          target.click();
        }
      }
    }
    reset();
  }

  const reveal = Math.min(1, Math.abs(dx) / THRESHOLD);

  return (
    <div className={`relative overflow-hidden ${className}`}>
      {/* Action backgrounds revealed behind the row */}
      {dx > 0 && (
        <div
          aria-hidden
          className="absolute inset-0 flex items-center justify-start pl-6 text-white"
          style={{ background: "var(--color-ocean-600, #0B7EB8)", opacity: 0.4 + reveal * 0.6 }}
        >
          <Pencil size={20} />
          <span className="ml-2 text-sm font-bold">Edit</span>
        </div>
      )}
      {dx < 0 && (
        <div
          aria-hidden
          className="absolute inset-0 flex items-center justify-end pr-6 text-white"
          style={{ background: "#DC2626", opacity: 0.4 + reveal * 0.6 }}
        >
          <span className="mr-2 text-sm font-bold">Delete</span>
          <Trash2 size={20} />
        </div>
      )}
      <div
        ref={rowRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={reset}
        onClickCapture={(e) => {
          if (justSwiped.current && !(e.target as HTMLElement).closest("[data-swipe-action]")) {
            e.preventDefault();
            e.stopPropagation();
          }
        }}
        className="relative bg-white"
        style={{
          touchAction: "pan-y",
          transform: dx ? `translateX(${dx}px)` : undefined,
          transition: dragging ? "none" : "transform 180ms ease-out",
        }}
      >
        {children}
      </div>
    </div>
  );
}
