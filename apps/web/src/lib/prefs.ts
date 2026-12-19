import { useSyncExternalStore } from "react";

/**
 * Small things the app remembers on this phone: chosen language, whether the intro was seen,
 * the role picked before signing in, dismissed tips and the business setup steps done offline.
 */
const KEY = "lcu.prefs";

export interface Prefs {
  lang?: "en" | "ar";
  introSeen?: boolean;
  role?: "personal" | "business" | "home";
  stripHidden?: boolean;
  tipsDone?: string[];
  printed?: boolean;
  shared?: boolean;
  /** When the add-to-Home-Screen banner was last closed. */
  installDismissedAt?: number;
}

let cache: Prefs | null = null;
const listeners = new Set<() => void>();

function read(): Prefs {
  if (cache) return cache;
  try {
    cache = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Prefs;
  } catch {
    cache = {};
  }
  return cache;
}

export const prefs = {
  get: read,
  set(patch: Partial<Prefs>) {
    cache = { ...read(), ...patch };
    try {
      localStorage.setItem(KEY, JSON.stringify(cache));
    } catch {
      /* private mode: kept for this visit only */
    }
    listeners.forEach((l) => l());
  },
  subscribe(l: () => void) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
};

export function usePrefs() {
  return useSyncExternalStore(prefs.subscribe, read, read);
}
