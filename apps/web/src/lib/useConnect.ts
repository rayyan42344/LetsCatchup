import type { ConnectInput, WalletEntry } from "@lcu/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router";
import { api, isNetworkError } from "./api";
import { newClientId, queueConnect } from "./offline";
import { useSession } from "./session";

/** Saves a card: online it goes straight to the server; offline it waits in the outbox. */
export function useConnect() {
  const { profile } = useSession();
  const qc = useQueryClient();
  const nav = useNavigate();
  return useMutation({
    mutationFn: async (input: Omit<ConnectInput, "clientId">) => {
      const payload = { ...input, clientId: newClientId(), metAt: Date.now() };
      try {
        const r = await api<{ entry: WalletEntry; created: boolean }>("/connections", { body: payload });
        return { id: r.entry.id, entry: r.entry, offline: false };
      } catch (e) {
        if (!isNetworkError(e) || !profile) throw e;
        const localKey = await queueConnect(profile.id, payload);
        return { id: localKey, entry: null, offline: true };
      }
    },
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: ["wallet"] });
      if (r.entry) qc.setQueryData(["contact", r.id], { contact: { ...r.entry, moments: [] } });
      nav(`/saved/${encodeURIComponent(r.id)}`, { replace: true });
    },
  });
}
