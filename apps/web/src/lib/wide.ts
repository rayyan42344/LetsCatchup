import { useSyncExternalStore } from "react";

/** Laptop width: the same 1024px as Tailwind's lg, where the side menu and wide layouts start. */
export const WIDE_QUERY = "(min-width: 1024px)";

const mq = () => (typeof window !== "undefined" && window.matchMedia ? window.matchMedia(WIDE_QUERY) : null);

function subscribe(cb: () => void) {
  const m = mq();
  if (!m) return () => {};
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
}

/** True on a laptop-wide window. Phones never mount laptop-only parts, so nothing extra loads there. */
export function useWide() {
  return useSyncExternalStore(subscribe, () => mq()?.matches ?? false, () => false);
}
