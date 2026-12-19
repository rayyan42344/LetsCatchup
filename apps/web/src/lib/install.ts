import { useSyncExternalStore } from "react";
import { prefs } from "./prefs";

/**
 * Suggesting "add to Home Screen" to people using LetsCatchup in a phone browser.
 * Android Chrome offers its own install prompt (beforeinstallprompt), which we keep and fire from our button.
 * iPhone Safari has no prompt, so we show the steps: Share, then Add to Home Screen.
 */
export type InstallPlatform = "installed" | "ios" | "ios-inapp" | "android" | "android-inapp" | "desktop";

const IN_APP = /Instagram|FBAN|FBAV|FB_IAB|WhatsApp|Line\/|Snapchat|TikTok|musical_ly|Twitter|LinkedInApp|GSA\/|; wv\)/i;

export function detectPlatform(ua: string, standalone: boolean, touchMac = false): InstallPlatform {
  if (standalone) return "installed";
  const ios = /iPhone|iPad|iPod/i.test(ua) || (touchMac && /Macintosh/i.test(ua));
  if (ios) return IN_APP.test(ua) ? "ios-inapp" : "ios";
  if (/Android/i.test(ua)) return IN_APP.test(ua) ? "android-inapp" : "android";
  return "desktop";
}

export function currentPlatform(): InstallPlatform {
  if (typeof window === "undefined") return "desktop";
  const standalone = window.matchMedia?.("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return detectPlatform(navigator.userAgent, !!standalone, navigator.maxTouchPoints > 1);
}

/** How long a dismissed banner stays away. */
export const SNOOZE_MS = 14 * 24 * 60 * 60 * 1000;

/** The banner shows on phones, not when installed, not within two weeks of a dismissal. */
export function bannerAllowed(platform: InstallPlatform, dismissedAt: number | undefined, now = Date.now()) {
  if (platform === "installed" || platform === "desktop") return false;
  return !dismissedAt || now - dismissedAt > SNOOZE_MS;
}

export function dismissBanner() {
  prefs.set({ installDismissedAt: Date.now() });
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

let deferred: BeforeInstallPromptEvent | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

/** Keeps Chrome's install prompt for our own button. Call once at start. */
export function startInstall() {
  if (typeof window === "undefined") return;
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferred = e as BeforeInstallPromptEvent;
    emit();
  });
  window.addEventListener("appinstalled", () => {
    deferred = null;
    prefs.set({ installDismissedAt: Date.now() });
    emit();
  });
}

/** True when the browser can install the app with one tap (Android Chrome and similar). */
export const useCanPromptInstall = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => !!deferred,
    () => false,
  );

/** Opens the browser's own install prompt. Returns true if they installed. */
export async function promptInstall() {
  const e = deferred;
  if (!e) return false;
  deferred = null;
  emit();
  await e.prompt();
  const { outcome } = await e.userChoice;
  return outcome === "accepted";
}
