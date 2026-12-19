import type { OwnProfile } from "@lcu/shared";
import { type QueryClient, useQuery, useQueryClient } from "@tanstack/react-query";
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { activeProfile, api } from "./api";

interface Me {
  /** demo: one of the shared demo accounts (personal@trial.com, business@trial.com). */
  user: { id: string; email: string; admin?: boolean; demo?: boolean } | null;
  profiles: OwnProfile[];
}

interface SessionValue {
  loading: boolean;
  user: Me["user"];
  profiles: OwnProfile[];
  profile: OwnProfile | null;
  switchProfile: (id: string) => void;
  refresh: () => Promise<unknown>;
  signOut: () => Promise<void>;
}

const Ctx = createContext<SessionValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const me = useQuery({ queryKey: ["me"], queryFn: () => api<Me>("/auth/me"), staleTime: 60_000 });

  // The chosen profile lives in state as well as storage, so switching
  // re-renders straight away even when /auth/me comes back unchanged.
  const [activeId, setActiveId] = useState<string | null>(() => activeProfile.get());
  const profiles = me.data?.profiles ?? [];
  const profile = pickProfile(profiles, activeId);
  if (profile && profile.id !== activeProfile.get()) activeProfile.set(profile.id);

  const switchProfile = useCallback(
    (id: string) => {
      activeProfile.set(id);
      setActiveId(id);
      qc.invalidateQueries();
    },
    [qc],
  );
  const refresh = useCallback(() => qc.invalidateQueries({ queryKey: ["me"] }), [qc]);
  const signOut = useCallback(async () => {
    await signOutNow(qc);
    setActiveId(null);
  }, [qc]);

  const value = useMemo<SessionValue>(
    () => ({ loading: me.isPending, user: me.data?.user ?? null, profiles, profile, switchProfile, refresh, signOut }),
    [me.isPending, me.data, profiles, profile, switchProfile, refresh, signOut],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/**
 * Signs out for good. Requests already on their way are stopped first, so a /auth/me that
 * started just before (for example on window focus) can't bring the old account back.
 * The app then shows nobody signed in straight away and reloads from the start, so no
 * screen keeps the account's data. If the server can't be reached the error is thrown
 * and nothing changes, so the button can say so.
 */
export async function signOutNow(qc: QueryClient, go: (path: string) => void = (path) => location.replace(path)) {
  await qc.cancelQueries();
  await api("/auth/logout", { method: "POST" });
  activeProfile.set(null);
  qc.clear();
  qc.setQueryData<Me>(["me"], { user: null, profiles: [] });
  go("/");
}

/** The profile to act as: the chosen one if it is still on the account, otherwise the first. */
export function pickProfile<T extends { id: string }>(profiles: T[], id: string | null): T | null {
  return profiles.find((p) => p.id === id) ?? profiles[0] ?? null;
}

export function useSession() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useSession outside SessionProvider");
  return v;
}
