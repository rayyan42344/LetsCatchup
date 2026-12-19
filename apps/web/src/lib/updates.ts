import { useSyncExternalStore } from "react";

/**
 * Keeps the installed app on the newest version.
 *
 * The app is cached on the phone by a service worker so it opens instantly and works offline.
 * That cache is what kept old versions around, so here the app asks the server for a new version
 * when it opens, whenever it comes back to the screen, when the connection returns, and every
 * 30 minutes while open. A new version installs in the background and takes over straight away;
 * the page then reloads itself, unless someone is typing, in which case a bar offers "Update".
 */

declare const __BUILD_TIME__: string;
export const BUILD_TIME: string = typeof __BUILD_TIME__ === "string" ? __BUILD_TIME__ : "";

const CHECK_EVERY_MS = 30 * 60 * 1000;
let ready = false;
const listeners = new Set<() => void>();
const setReady = (v: boolean) => {
  ready = v;
  listeners.forEach((l) => l());
};

/** True when a newer version has taken over but reloading now could lose what someone is typing. */
export const useUpdateReady = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => ready,
  );

/** Screens where half-finished input lives; reloading there waits for a tap. */
const EDITING_ROUTES = /^\/(post\/new|moments?\/|onboarding|me\/(card|menu|privacy)|order\/|paper|wallet\/[^/]+\/moment)/;

export function isEditing(doc: Document = document, path = location.pathname) {
  const el = doc.activeElement as HTMLElement | null;
  if (el && (el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName))) return true;
  if ([...doc.querySelectorAll("textarea")].some((t) => t.value.trim() !== "")) return true;
  return EDITING_ROUTES.test(path);
}

let reloading = false;
export function applyUpdate() {
  if (reloading) return;
  reloading = true;
  location.reload();
}

/** True for the errors a phone gets when it runs an old version whose files were replaced by a newer deploy. */
export function isStaleVersionError(err: unknown) {
  const msg = err instanceof Error ? `${err.name} ${err.message}` : String(err ?? "");
  return /dynamically imported module|Importing a module script failed|MIME type|module script|ChunkLoadError|Loading chunk|error loading dynamically/i.test(msg);
}

const RELOAD_KEY = "lcu-stale-reload-at";
/**
 * Moves to the newest version after an old screen failed to load. Reloads at most once a minute,
 * so a real outage shows the error screen instead of reloading forever. Returns false when it won't reload.
 */
export function reloadForNewVersion(store: Pick<Storage, "getItem" | "setItem"> | undefined = globalThis.sessionStorage, now = Date.now()) {
  try {
    const last = Number(store?.getItem(RELOAD_KEY) ?? 0);
    if (now - last < 60_000) return false;
    store?.setItem(RELOAD_KEY, String(now));
  } catch {
    /* private mode without storage: still reload once */
  }
  if (typeof location === "undefined" || reloading) return true;
  reloading = true;
  // Ask for the new service worker first so the reload opens the new version, then reload either way.
  void Promise.race([checkForUpdate(), new Promise((r) => setTimeout(r, 2500))]).then(() => location.reload());
  return true;
}

let registration: ServiceWorkerRegistration | undefined;
/** Asks the server whether a new version exists. Safe to call any time. */
export async function checkForUpdate() {
  try {
    await registration?.update();
  } catch {
    /* offline or the server is busy: the next check will try again */
  }
}

export function startUpdates() {
  // A lazily loaded screen from an old version may no longer exist on the server after a deploy.
  // The route's error screen takes over if this won't reload (see RouteError).
  window.addEventListener("vite:preloadError", () => {
    reloadForNewVersion();
  });
  if (!("serviceWorker" in navigator) || import.meta.env.DEV) return;

  const hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    // The very first install takes control without anything to replace.
    if (!hadController) return;
    if (isEditing()) setReady(true);
    else applyUpdate();
  });

  void navigator.serviceWorker
    .register("/sw.js", { scope: "/", updateViaCache: "none" })
    .then((reg) => {
      registration = reg;
      void checkForUpdate();
    })
    .catch(() => {
      /* no service worker: the app still works, just without offline use */
    });

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") void checkForUpdate();
  });
  window.addEventListener("online", () => void checkForUpdate());
  window.setInterval(() => {
    if (document.visibilityState === "visible") void checkForUpdate();
  }, CHECK_EVERY_MS);
}
