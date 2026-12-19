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
