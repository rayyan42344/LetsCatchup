import type { Chat, ChatContact } from "@lcu/shared/core";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router";
import { api } from "../lib/api";
import { useCanChat, useContacts } from "../lib/chats";
import { useLang } from "../lib/i18n";
import { Icon } from "./Icon";
import { toast } from "./ui";

/** Opens the chat with this profile, starting it first if there isn't one yet. */
export function useStartChat() {
  const nav = useNavigate();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (username: string) => api<{ chat: Chat }>("/chats", { body: { to: username } }),
    onSuccess: (r) => {
      qc.setQueryData(["chat", r.chat.id], { chat: r.chat });
      qc.invalidateQueries({ queryKey: ["savers"] });
      qc.invalidateQueries({ queryKey: ["chat-contacts"] });
      qc.invalidateQueries({ queryKey: ["chat-with"] });
      nav(`/messages/${r.chat.id}`);
    },
    onError: (e) => toast(e instanceof Error ? e.message : String(e)),
  });
}

/** Opens the existing chat, or starts one. */
function useOpenChat() {
  const nav = useNavigate();
  const start = useStartChat();
  return { start, open: (username: string, chatId?: string) => (chatId ? nav(`/messages/${chatId}`) : start.mutate(username)) };
}

/**
 * A Message button for a profile page. Shown when you may chat: any business page, or a person who follows you,
 * saved you, accepted your card or met you in person.
 */
export function MessageButton({ username, primary = false, className = "w-full" }: { username: string; primary?: boolean; className?: string }) {
  const { t } = useLang();
  const can = useCanChat(username, true);
  const { start, open } = useOpenChat();
  if (!can.data?.allowed) return null;
  return (
    <button className={`${primary ? "btn-primary" : "btn-secondary"} ${className}`} disabled={start.isPending} onClick={() => open(username, can.data?.chatId)}>
      <Icon name="chat" size={18} />
      {start.isPending ? "…" : t("chat.message")}
    </button>
  );
}

/** The same, as a tile in a contact's row of quick actions (WhatsApp, Call, Email, Page). */
export function MessageTile({ username }: { username: string }) {
  const { t } = useLang();
  const can = useCanChat(username, true);
  const { start, open } = useOpenChat();
  if (!can.data?.allowed) return null;
  return (
    <button
      className="flex flex-1 flex-col items-center gap-1 rounded-xl bg-brand py-2.5 text-xs font-semibold text-white"
      disabled={start.isPending}
      onClick={() => open(username, can.data?.chatId)}
    >
      <Icon name="chat" size={22} />
      {t("chat.message")}
    </button>
  );
}

/** A round chat button for a row in a list of people (followers, met in person). Hidden when you can't message them. */
export function MessageIcon({ username, name }: { username: string; name: string }) {
  const { t } = useLang();
  const contacts = useContacts();
  const { start, open } = useOpenChat();
  const c: ChatContact | undefined = contacts.data?.get(username);
  if (!c) return null;
  return (
    <button
      className="icon-btn shrink-0 border border-line"
      aria-label={t("chat.messageName").replace("{name}", name)}
      disabled={start.isPending}
      onClick={() => open(username, c.chatId)}
    >
      <Icon name="chat" size={20} />
    </button>
  );
}

