import type { Chat, Saver } from "@lcu/shared/core";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { MetBadge, ProfileAvatar } from "../components/contact";
import { Icon } from "../components/Icon";
import { Sheet } from "../components/Sheet";
import { Empty, ErrorNote, Spinner, TopBar, toast } from "../components/ui";
import { api } from "../lib/api";
import { useCanChat } from "../lib/chats";
import { dayLabel, timeAgo, timeLabel } from "../lib/format";
import { useLang } from "../lib/i18n";
import { useSession } from "../lib/session";

/** Opens the chat with this profile, starting it first if there isn't one yet. */
export function useStartChat() {
  const nav = useNavigate();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (username: string) => api<{ chat: Chat }>("/chats", { body: { to: username } }),
    onSuccess: (r) => {
      qc.setQueryData(["chat", r.chat.id], { chat: r.chat });
      qc.invalidateQueries({ queryKey: ["savers"] });
      nav(`/messages/${r.chat.id}`);
    },
  });
}

/** A Message button for a page you may chat with: shown only when you met in person and one of you is a business. */
export function MessageButton({ username, primary = false }: { username: string; primary?: boolean }) {
  const { t } = useLang();
  const nav = useNavigate();
  const can = useCanChat(username, true);
  const start = useStartChat();
  if (!can.data?.allowed) return null;
  const chatId = can.data.chatId;
  return (
    <>
      <button
        className={`${primary ? "btn-primary" : "btn-secondary"} w-full`}
        disabled={start.isPending}
        onClick={() => (chatId ? nav(`/messages/${chatId}`) : start.mutate(username))}
      >
        <Icon name="chat" size={18} />
        {start.isPending ? "…" : t("chat.message")}
      </button>
      <ErrorNote error={start.error} />
    </>
  );
}

/** Your chats, and for a business the people who saved its card by scanning its QR, ready to message. */
export function Messages() {
  const { t } = useLang();
  const { profile } = useSession();
  const [params, setParams] = useSearchParams();
  const isBiz = !!profile && profile.kind !== "personal";
  const tab = isBiz && params.get("tab") === "people" ? "people" : "chats";
  const q = useQuery({ queryKey: ["chats", profile?.id], queryFn: () => api<{ chats: Chat[] }>("/chats"), refetchInterval: 20_000 });
  return (
    <div className="pb-8">
      <TopBar back title={t("chat.title")} />
      {isBiz && (
        <div role="group" aria-label={t("chat.title")} className="mx-4 mb-2 grid grid-cols-2 rounded-xl bg-fill p-1">
          {(["chats", "people"] as const).map((b) => (
            <button
              key={b}
              aria-pressed={tab === b}
              className={`h-9 rounded-lg text-sm font-semibold ${tab === b ? "bg-white shadow-sm" : "text-muted"}`}
              onClick={() => setParams(b === "chats" ? {} : { tab: b }, { replace: true })}
            >
              {b === "chats" ? t("chat.tabChats") : t("chat.tabSaved")}
            </button>
          ))}
        </div>
      )}
      {tab === "people" ? (
        <Savers />
      ) : q.isPending ? (
        <Spinner />
      ) : q.error ? (
        <div className="p-4">
          <ErrorNote error={q.error} />
        </div>
      ) : q.data.chats.length === 0 ? (
        <Empty
          icon="chat"
          title={t("chat.emptyTitle")}
          text={isBiz ? t("chat.emptyBiz") : t("chat.emptyPersonal")}
          action={
            isBiz ? (
              <button className="btn-primary mt-2" onClick={() => setParams({ tab: "people" }, { replace: true })}>
                {t("chat.tabSaved")}
              </button>
            ) : undefined
          }
        />
      ) : (
        <ul>
          {q.data.chats.map((c) => (
            <li key={c.id}>
              <Link to={`/messages/${c.id}`} className="flex items-center gap-3 px-4 py-3">
                <ProfileAvatar profile={c.other} name={c.other.name} size={48} />
                <span className="min-w-0 flex-1">
                  <span className={`block truncate ${c.unread ? "font-bold" : "font-semibold"}`}>{c.other.name}</span>
                  <span className={`block truncate text-sm ${c.unread ? "text-ink" : "text-muted"}`}>
                    {c.lastFromMe ? t("chat.you") : ""}
                    {c.lastText}
                  </span>
                </span>
                <span className="flex flex-col items-end gap-1">
                  <span className="text-[11px] text-muted">{timeAgo(c.updatedAt)}</span>
                  {c.unread && (
                    <span className="size-2.5 rounded-full bg-love">
                      <span className="sr-only">New</span>
                    </span>
                  )}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Savers() {
  const { t } = useLang();
  const { profile } = useSession();
  const nav = useNavigate();
  const start = useStartChat();
  const q = useQuery({ queryKey: ["savers", profile?.id], queryFn: () => api<{ savers: Saver[] }>("/chats/savers") });
  if (q.isPending) return <Spinner />;
  if (q.error)
    return (
      <div className="p-4">
        <ErrorNote error={q.error} />
      </div>
    );
  if (q.data.savers.length === 0) return <Empty icon="scan" title={t("chat.savedEmptyTitle")} text={t("chat.savedEmpty")} />;
  return (
    <>
      <p className="mx-4 mb-1 text-sm text-muted">{t("chat.savedIntro")}</p>
      <div className="px-4">
        <ErrorNote error={start.error} />
      </div>
      <ul>
        {q.data.savers.map((s) => {
          const p = s.profile;
          return (
            <li key={p.id} className="flex items-center gap-3 px-4 py-3">
              <Link to={`/p/${p.username}`} className="flex min-w-0 flex-1 items-center gap-3">
                <ProfileAvatar profile={p} name={p.name} size={48} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{p.name}</span>
                  <span className="block truncate text-sm text-muted">
                    @{p.username}
                    {p.bio ? ` · ${p.bio}` : ""}
                  </span>
                  <span className="block truncate text-xs text-muted">
                    {t("chat.scanned")} · {timeAgo(s.metAt)}
                    {s.place ? ` · ${s.place}` : ""}
                  </span>
                </span>
              </Link>
              <button
                className={`${s.chatId ? "btn-secondary" : "btn-primary"} h-9 shrink-0 px-3 text-sm`}
                disabled={start.isPending}
                onClick={() => (s.chatId ? nav(`/messages/${s.chatId}`) : start.mutate(p.username))}
              >
                {s.chatId ? t("chat.open") : t("chat.message")}
              </button>
            </li>
          );
        })}
      </ul>
    </>
  );
}

/** One private chat. Either side can write; the one who started can send a few messages before the other replies. */
export function ChatThread() {
  const id = useParams().id!;
  const { t } = useLang();
  const { profile } = useSession();
  const qc = useQueryClient();
  const nav = useNavigate();
  const key = ["chat", id];
  const q = useQuery({ queryKey: key, queryFn: () => api<{ chat: Chat }>(`/chats/${id}`), refetchInterval: 10_000 });
  const [text, setText] = useState("");
  const [askBlock, setAskBlock] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const count = q.data?.chat.messages?.length ?? 0;
  // Braces matter: newer browsers return a Promise from scrollIntoView, and React would call it as the cleanup.
  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [count]);
  useEffect(() => {
    if (q.isSuccess) {
      qc.invalidateQueries({ queryKey: ["chats-unread"] });
      qc.invalidateQueries({ queryKey: ["activity-unread"] });
    }
  }, [q.isSuccess, q.dataUpdatedAt, qc]);

  const send = useMutation({
    mutationFn: () => api(`/chats/${id}/messages`, { body: { text: text.trim() } }),
    onSuccess: () => {
      setText("");
      qc.invalidateQueries({ queryKey: key });
      qc.invalidateQueries({ queryKey: ["chats"] });
    },
  });
  const block = useMutation({
    mutationFn: (username: string) => api(`/blocks/${encodeURIComponent(username)}`, { method: "POST" }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["chats"] });
      qc.invalidateQueries({ queryKey: ["savers"] });
      toast(t("chat.blockedToast"));
      nav("/messages", { replace: true });
    },
  });

  if (q.isPending) return <Spinner />;
  if (q.error)
    return (
      <>
        <TopBar back title={t("chat.title")} />
        <div className="p-4">
          <ErrorNote error={q.error} />
        </div>
      </>
    );
  const c = q.data.chat;
  const messages = c.messages ?? [];
  const isBiz = !!profile && profile.kind !== "personal";
  const closed = !!c.blocked || c.sendsLeft === 0;
  const canSend = !!text.trim() && !send.isPending && !closed;
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (canSend) send.mutate();
  };

  return (
    <div className="flex min-h-dvh flex-col">
      <TopBar
        back
        title={
          <Link to={`/p/${c.other.username}`} className="flex min-w-0 items-center gap-2">
            <ProfileAvatar profile={c.other} name={c.other.name} size={30} />
            <span className="truncate">{c.other.name}</span>
          </Link>
        }
        right={
          !c.blocked && (
            <button className="px-3 text-sm font-semibold text-error" onClick={() => setAskBlock(true)}>
              {t("chat.block")}
            </button>
          )
        }
      />
      <div className="mx-4 flex flex-col items-center gap-1.5 rounded-2xl bg-wash px-4 py-3 text-center">
        <MetBadge />
        <p className="text-xs text-muted">
          {t("chat.met")}
          {c.metAt ? ` · ${dayLabel(c.metAt)}` : ""}
          {c.place ? ` · ${c.place}` : ""}
        </p>
        <p className="text-xs text-muted">{t("chat.private")}</p>
      </div>

      <ol className="flex flex-1 flex-col gap-2 px-4 py-4" aria-label={t("chat.title")}>
        {messages.length === 0 && <li className="py-6 text-center text-sm text-muted">{isBiz ? t("chat.firstBiz") : t("chat.firstOther")}</li>}
        {messages.map((m) => (
          <li key={m.id} className={`flex max-w-[85%] flex-col gap-1 rounded-2xl px-3.5 py-2.5 ${m.fromMe ? "self-end bg-brand text-white" : "self-start bg-fill"}`}>
            <p className="whitespace-pre-wrap break-words text-[15px]">{m.text}</p>
            <span className={`text-[11px] ${m.fromMe ? "text-white/80" : "text-muted"}`}>{timeLabel(m.createdAt)}</span>
          </li>
        ))}
        <div ref={end} />
      </ol>

      {c.blocked ? (
        <p className="safe-bottom border-t border-line p-4 text-center text-sm text-muted">{t("chat.blocked")}</p>
      ) : (
        <form onSubmit={submit} className="safe-bottom sticky bottom-0 border-t border-line bg-white p-3">
          {c.sendsLeft !== undefined && (
            <p className="mb-2 text-center text-xs text-muted">{c.sendsLeft === 0 ? t("chat.wait") : t("chat.left").replace("{n}", String(c.sendsLeft))}</p>
          )}
          <ErrorNote error={send.error} />
          <div className="flex items-end gap-2">
            <label htmlFor="chat-msg" className="sr-only">
              {t("chat.placeholder")}
            </label>
            <textarea
              id="chat-msg"
              rows={1}
              className="field max-h-32 min-h-11 flex-1 resize-none"
              maxLength={2000}
              placeholder={t("chat.placeholder")}
              value={text}
              disabled={closed}
              onChange={(e) => setText(e.target.value)}
            />
            <button className="btn-primary h-11 px-4" disabled={!canSend}>
              {send.isPending ? "…" : t("chat.send")}
            </button>
          </div>
        </form>
      )}

      {askBlock && (
        <Sheet title={t("chat.block")} onClose={() => setAskBlock(false)}>
          <p className="text-sm text-muted">{t("chat.blockAsk").replace("{name}", c.other.name)}</p>
          <ErrorNote error={block.error} />
          <div className="mt-4 flex flex-col gap-2">
            <button className="btn bg-error text-white" onClick={() => block.mutate(c.other.username)} disabled={block.isPending}>
              {t("chat.blockYes")}
            </button>
            <button className="btn-secondary" onClick={() => setAskBlock(false)}>
              {t("chat.cancel")}
            </button>
          </div>
        </Sheet>
      )}
    </div>
  );
}
