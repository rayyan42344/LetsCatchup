import type { OwnProfile } from "@lcu/shared";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createContext, useCallback, useContext, useMemo, type ReactNode } from "react";
import { activeProfile, api } from "./api";

interface Me {
  user: { id: string; email: string; admin?: boolean } | null;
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

  const profiles = me.data?.profiles ?? [];
  const storedId = activeProfile.get();
  const profile = profiles.find((p) => p.id === storedId) ?? profiles[0] ?? null;
  if (profile && profile.id !== storedId) activeProfile.set(profile.id);

  const switchProfile = useCallback(
    (id: string) => {
      activeProfile.set(id);
      qc.invalidateQueries();
    },
    [qc],
  );
  const refresh = useCallback(() => qc.invalidateQueries({ queryKey: ["me"] }), [qc]);
  const signOut = useCallback(async () => {
    await api("/auth/logout", { method: "POST" });
    activeProfile.set(null);
    qc.clear();
    await qc.invalidateQueries({ queryKey: ["me"] });
  }, [qc]);

  const value = useMemo<SessionValue>(
    () => ({ loading: me.isPending, user: me.data?.user ?? null, profiles, profile, switchProfile, refresh, signOut }),
    [me.isPending, me.data, profiles, profile, switchProfile, refresh, signOut],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useSession() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useSession outside SessionProvider");
  return v;
}
