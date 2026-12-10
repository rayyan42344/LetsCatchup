import type { ContactDetail, Moment, MomentInput } from "@lcu/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api, isNetworkError } from "./api";
import { newClientId, queueMoment } from "./offline";
import { useSession } from "./session";

/** Adds a moment to a saved contact. A contact saved offline (local:…) or a lost signal queues it instead. */
export function useAddMoment(connectionId: string) {
  const { profile } = useSession();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: Omit<MomentInput, "connectionId" | "clientId">) => {
      const payload: MomentInput = { ...input, connectionId, clientId: newClientId() };
      if (connectionId.startsWith("local:")) {
        await queueMoment(profile!.id, payload);
        return { queued: true as const };
      }
      try {
        const r = await api<{ moment: Moment }>("/moments", { body: payload });
        return { queued: false as const, moment: r.moment };
      } catch (e) {
        if (!isNetworkError(e) || !profile) throw e;
        await queueMoment(profile.id, payload);
        return { queued: true as const };
      }
    },
    onSuccess: (r) => {
      if (r.moment) {
        qc.setQueryData<{ contact: ContactDetail }>(["contact", connectionId], (old) =>
          old ? { contact: { ...old.contact, moments: [r.moment, ...old.contact.moments], momentCount: old.contact.momentCount + 1 } } : old,
        );
      }
      qc.invalidateQueries({ queryKey: ["wallet"] });
      qc.invalidateQueries({ queryKey: ["contact", connectionId] });
    },
  });
}
