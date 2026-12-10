import type { IncomingRequest } from "@lcu/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ProfileAvatar } from "../components/contact";
import { Empty, ErrorNote, Spinner, TopBar, toast } from "../components/ui";
import { api } from "../lib/api";
import { timeAgo } from "../lib/format";

/** People who saved your personal card and are waiting for your details. */
export default function Requests() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["requests"], queryFn: () => api<{ requests: IncomingRequest[] }>("/connections/requests") });
  const act = useMutation({
    mutationFn: ({ id, action }: { id: string; action: "accept" | "decline" }) => api(`/connections/requests/${id}/${action}`, { method: "POST" }),
    onSuccess: (_, v) => {
      qc.invalidateQueries({ queryKey: ["requests"] });
      toast(v.action === "accept" ? "Approved: they can see your details" : "Declined");
    },
  });
  const list = q.data?.requests ?? [];

  return (
    <div>
      <TopBar title="Card requests" back />
      <p className="px-4 pb-2 text-sm text-muted">They have your name only. Approve to share the details you set in Privacy.</p>
      <div className="px-4">
        <ErrorNote error={q.error ?? act.error} />
      </div>
      {q.isPending ? (
        <Spinner />
      ) : list.length === 0 ? (
        <Empty icon="people" title="No requests" text="When someone saves your personal card, you approve it here." />
      ) : (
        <ul className="divide-y divide-line">
          {list.map((r) => (
            <li key={r.id} className="flex items-center gap-3 px-4 py-3">
              <ProfileAvatar profile={r.from} name={r.from.name} size={48} />
              <div className="min-w-0 flex-1">
                <div className="truncate font-semibold">{r.from.name}</div>
                <div className="truncate text-[13px] text-muted">
                  @{r.from.username} · {timeAgo(r.metAt)}
                  {r.place && ` · ${r.place}`}
                </div>
              </div>
              <button className="btn-primary h-10 min-h-0 px-3.5 text-sm" disabled={act.isPending} onClick={() => act.mutate({ id: r.id, action: "accept" })}>
                Approve
              </button>
              <button className="btn-secondary h-10 min-h-0 px-3.5 text-sm" disabled={act.isPending} onClick={() => act.mutate({ id: r.id, action: "decline" })}>
                Decline
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
