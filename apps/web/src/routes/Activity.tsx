import type { ActivityItem, ActivityKind, SharedMoment } from "@lcu/shared/core";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { Link } from "react-router";
import { ProfileAvatar, SharedMomentCard } from "../components/contact";
import { Icon, type IconName } from "../components/Icon";
import { Empty, ErrorNote, Spinner, TopBar, toast } from "../components/ui";
import { api } from "../lib/api";
import { timeAgo } from "../lib/format";

const ICON: Record<ActivityKind, IconName> = {
  order: "receipt",
  partner: "people",
  request_status: "receipt",
  request_message: "chat",
  moment_shared: "note",
  approval_asked: "eye",
  approval_given: "check",
  follow: "user",
  contact_request: "bookmark",
  contact_accepted: "bookmark",
  card_shared: "bookmark",
  tagged: "tag",
  chat_message: "chat",
};

/** Where tapping an item goes. */
function target(a: ActivityItem): string | undefined {
  switch (a.kind) {
    case "order":
    case "partner":
    case "request_status":
    case "request_message":
      return a.refId ? `/orders/${a.refId}` : "/orders";
    case "moment_shared":
    case "approval_asked":
      return "/me/shared";
    case "contact_request":
      return "/requests";
    case "chat_message":
      return a.refId ? `/messages/${a.refId}` : "/messages";
    default:
      return a.actor ? `/p/${a.actor.username}` : undefined;
  }
}

export function Activity() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["activity"], queryFn: () => api<{ items: ActivityItem[] }>("/activity") });
  useEffect(() => {
    if (q.isSuccess) qc.setQueryData(["activity-unread"], { unread: 0 });
  }, [q.isSuccess, qc]);
  return (
    <div className="pb-8">
      <TopBar back title="Activity" right={
          <>
            <Link to="/messages" className="px-2 text-sm font-semibold text-brand">
              Messages
            </Link>
            <Link to="/orders" className="px-3 text-sm font-semibold text-brand">
              Orders
            </Link>
          </>
        } />
      {q.isPending ? (
        <Spinner />
      ) : q.error ? (
        <div className="p-4">
          <ErrorNote error={q.error} />
        </div>
      ) : q.data.items.length === 0 ? (
        <Empty icon="bell" title="Nothing new" text="Orders, replies, follows and moments people share with you show up here." />
      ) : (
        <ul>
          {q.data.items.map((a) => {
            const to = target(a);
            const body = (
              <>
                <span className="relative">
                  {a.actor ? (
                    <ProfileAvatar profile={a.actor} name={a.actor.name} size={44} />
                  ) : (
                    <span className="flex size-11 items-center justify-center rounded-full bg-fill">
                      <Icon name={ICON[a.kind]} size={20} />
                    </span>
                  )}
                  <span className="absolute -bottom-1 -right-1 flex size-6 items-center justify-center rounded-full border-2 border-white bg-ink text-white">
                    <Icon name={ICON[a.kind]} size={13} />
                  </span>
                </span>
                <span className="min-w-0 flex-1">
                  <span className={`line-clamp-2 text-[15px] ${a.read ? "" : "font-semibold"}`}>{a.text}</span>
                  <span className="block text-xs text-muted">{timeAgo(a.createdAt)}</span>
                </span>
                {!a.read && (
                  <span className="size-2.5 shrink-0 rounded-full bg-love">
                    <span className="sr-only">New</span>
                  </span>
                )}
              </>
            );
            return (
              <li key={a.id}>
                {to ? (
                  <Link to={to} className="flex items-center gap-3 px-4 py-3">
                    {body}
                  </Link>
                ) : (
                  <div className="flex items-center gap-3 px-4 py-3">{body}</div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/** Moments others shared with this page. Public ones with photos or video wait for the page owner's yes. */
export function SharedWithMe() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["shared"], queryFn: () => api<{ moments: SharedMoment[] }>("/moments/shared") });
  const decide = useMutation({
    mutationFn: ({ id, approve }: { id: string; approve: boolean }) => api(`/moments/${id}/approve`, { body: { approve } }),
    onSuccess: (_, v) => {
      qc.invalidateQueries({ queryKey: ["shared"] });
      qc.invalidateQueries({ queryKey: ["visitors"] });
      toast(v.approve ? "Shown on your page" : "Kept off your page");
    },
  });
  const moments = q.data?.moments ?? [];
  const waiting = moments.filter((m) => m.sellerOk === "pending");
  const rest = moments.filter((m) => m.sellerOk !== "pending");
  return (
    <div className="pb-8">
      <TopBar back title="Shared with you" />
      {q.isPending ? (
        <Spinner />
      ) : q.error ? (
        <div className="p-4">
          <ErrorNote error={q.error} />
        </div>
      ) : moments.length === 0 ? (
        <Empty icon="note" title="No shared moments yet" text="When a visitor shares a moment from meeting you, it shows here first." />
      ) : (
        <div className="flex flex-col gap-3 px-4">
          <ErrorNote error={decide.error} />
          {waiting.length > 0 && (
            <>
              <h2 className="pt-1 font-bold">Waiting for your yes ({waiting.length})</h2>
              <p className="-mt-2 text-sm text-muted">These have a photo or video. They show on your page's Visitors tab only if you approve.</p>
              {waiting.map((m) => (
                <SharedMomentCard
                  key={m.id}
                  moment={m}
                  actions={
                    <div className="mt-1 flex gap-2">
                      <button className="btn-primary flex-1" disabled={decide.isPending} onClick={() => decide.mutate({ id: m.id, approve: true })}>
                        Show on my page
                      </button>
                      <button className="btn-secondary flex-1" disabled={decide.isPending} onClick={() => decide.mutate({ id: m.id, approve: false })}>
                        Not now
                      </button>
                    </div>
                  }
                />
              ))}
            </>
          )}
          {rest.length > 0 && (
            <>
              <h2 className="pt-3 font-bold">Shared with you</h2>
              {rest.map((m) => (
                <SharedMomentCard
                  key={m.id}
                  moment={m}
                  actions={
                    m.visibility === "public" && m.sellerOk ? (
                      <p className="flex items-center justify-between text-xs text-muted">
                        {m.sellerOk === "approved" ? "On your page" : "Not on your page"}
                        <button className="font-semibold text-brand" disabled={decide.isPending} onClick={() => decide.mutate({ id: m.id, approve: m.sellerOk !== "approved" })}>
                          {m.sellerOk === "approved" ? "Remove" : "Show it"}
                        </button>
                      </p>
                    ) : (
                      <p className="text-xs text-muted">{m.visibility === "public" ? "Public" : "Only you two can see this"}</p>
                    )
                  }
                />
              ))}
            </>
          )}
        </div>
      )}
    </div>
  );
}
