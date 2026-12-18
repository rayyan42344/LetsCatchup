import { useQueryClient } from "@tanstack/react-query";
import { Suspense, useEffect, useState } from "react";
import { NavLink, Outlet, ScrollRestoration, useMatches } from "react-router";
import { pickLaptopWidth } from "../lib/layout";
import { pendingCount, syncOutbox } from "../lib/offline";
import { useSession } from "../lib/session";
import { DesktopNav } from "./DesktopNav";
import { Icon, type IconName } from "./Icon";
import { InstallBanner } from "./Install";
import { Spinner, toast } from "./ui";

const TABS: { to: string; label: string; icon: IconName }[] = [
  { to: "/home", label: "Home", icon: "home" },
  { to: "/explore", label: "Explore", icon: "explore" },
  { to: "/scan", label: "Scan", icon: "scan" },
  { to: "/wallet", label: "Network", icon: "people" },
  { to: "/me", label: "Profile", icon: "user" },
];

export function useOnline() {
  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);
  return online;
}

/** Sends queued offline scans and moments whenever the phone is online. */
function useOutboxSync() {
  const { profile } = useSession();
  const online = useOnline();
  const qc = useQueryClient();
  const [pending, setPending] = useState(0);
  useEffect(() => {
    let alive = true;
    const tick = async () => {
      const sent = await syncOutbox(profile?.id ?? null);
      if (sent && alive) {
        toast(`Synced ${sent} saved ${sent === 1 ? "item" : "items"}`);
        qc.invalidateQueries({ queryKey: ["wallet"] });
      }
      if (alive) setPending(await pendingCount());
    };
    tick();
    const t = setInterval(tick, 15_000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [online, profile?.id, qc]);
  return { online, pending };
}

export function useLaptopWidth(): string {
  return pickLaptopWidth(useMatches().map((m) => m.handle));
}

export function AppShell() {
  const { online, pending } = useOutboxSync();
  const width = useLaptopWidth();
  return (
    <div className="mx-auto flex min-h-full max-w-[480px] flex-col bg-white lg:max-w-none lg:ps-[244px]">
      <DesktopNav />
      {(!online || pending > 0) && (
        <div role="status" className="safe-top flex items-center justify-center gap-2 bg-ink px-4 py-1.5 text-xs font-semibold text-white">
          <span className={`size-2 rounded-full ${online ? "bg-brand" : "bg-white/60"}`} />
          {online ? `Syncing ${pending} saved ${pending === 1 ? "item" : "items"}…` : `Offline${pending ? ` · ${pending} waiting to sync` : ", scans will sync later"}`}
        </div>
      )}
      <ScrollRestoration />
      <main className="flex-1 pb-[calc(50px+env(safe-area-inset-bottom))] lg:pb-12">
        <div className={`lg:mx-auto lg:w-full lg:px-4 ${width}`}>
          <Suspense fallback={<Spinner />}>
            <Outlet />
          </Suspense>
        </div>
      </main>
      <InstallBanner />
      <nav aria-label="Main" className="safe-bottom fixed inset-x-0 bottom-0 z-30 mx-auto max-w-[480px] border-t-[0.5px] border-line bg-white lg:hidden">
        <ul className="grid h-[49px] grid-cols-5">
          {TABS.map((t) => (
            <li key={t.to}>
              <NavLink to={t.to} aria-label={t.label} className="flex h-[49px] items-center justify-center text-ink">
                {({ isActive }) => <Icon name={t.icon} size={t.to === "/scan" ? 28 : 26} filled={isActive} />}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
