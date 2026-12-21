"use client";

import { useSyncExternalStore } from "react";

/** Matches Tailwind's `lg` breakpoint, where the desktop layout starts. */
const QUERY = "(min-width: 1024px)";

function subscribe(cb: () => void) {
  const mq = window.matchMedia(QUERY);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}

/** True on wide screens (1024px and up). Always false on the server, so phones never change. */
export function useIsDesktop(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(QUERY).matches,
    () => false,
  );
}
