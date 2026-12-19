import type { ChatContact } from "@lcu/shared/core";
import { useQuery } from "@tanstack/react-query";
import { api } from "./api";
import { useSession } from "./session";

/** How many chats have a message you haven't read. Polls gently; opening a chat clears it. */
export function useChatUnread() {
  const { profile } = useSession();
  return useQuery({
    queryKey: ["chats-unread", profile?.id],
    queryFn: () => api<{ unread: number }>("/chats/unread"),
    enabled: !!profile,
    refetchInterval: 60_000,
    select: (d) => d.unread,
  });
}

/** Whether you may message this profile (you met in person and one of you is a business), and your chat if there is one. */
export function useCanChat(username: string, enabled: boolean) {
  const { profile } = useSession();
  return useQuery({
    queryKey: ["chat-with", username, profile?.id],
    queryFn: () => api<{ allowed: boolean; chatId?: string; reason?: string }>(`/chats/with/${encodeURIComponent(username)}`),
    enabled: enabled && !!profile,
  });
}

/** Everyone you can start a chat with, by username: people and pages you follow, who follow you, you saved, who saved you or you met. */
export function useContacts(enabled = true) {
  const { profile } = useSession();
  return useQuery({
    queryKey: ["chat-contacts", profile?.id],
    queryFn: () => api<{ contacts: ChatContact[] }>("/chats/contacts"),
    enabled: enabled && !!profile,
    staleTime: 15_000,
    select: (d) => new Map(d.contacts.map((c) => [c.profile.username, c])),
  });
}

/** The same list, in order, for the new-chat picker. */
export function useContactList() {
  const { profile } = useSession();
  return useQuery({
    queryKey: ["chat-contacts", profile?.id],
    queryFn: () => api<{ contacts: ChatContact[] }>("/chats/contacts"),
    enabled: !!profile,
    staleTime: 15_000,
  });
}
