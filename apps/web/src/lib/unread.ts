import { useQuery } from "@tanstack/react-query";
import { api } from "./api";

/** Unread activity count for the bell. Polls gently; opening Activity clears it. */
export function useUnread() {
  return useQuery({ queryKey: ["activity-unread"], queryFn: () => api<{ unread: number }>("/activity/unread"), refetchInterval: 60_000, select: (d) => d.unread });
}
