import { PARTNER_KIND_LABELS, type RequestStatus, type TradeRequest } from "@lcu/shared/core";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useParams, useSearchParams } from "react-router";
import { MetBadge, ProfileAvatar } from "../components/contact";
import { Icon } from "../components/Icon";
import { Tip } from "../components/Tip";
import { Empty, ErrorNote, Spinner, TopBar, toast } from "../components/ui";
import { api } from "../lib/api";
import { useSession } from "../lib/session";
import { dayLabel, localCurrency, money, timeAgo, timeLabel, withScheme } from "../lib/format";

const STATUS: Record<RequestStatus, { label: string; cls: string }> = {
  pending: { label: "Waiting", cls: "bg-fill text-ink" },
  accepted: { label: "Accepted", cls: "bg-brand-tint text-brand-ink" },
  declined: { label: "Declined", cls: "bg-error-tint text-error" },
  done: { label: "Done", cls: "bg-moment-tint text-moment-ink" },
  cancelled: { label: "Cancelled", cls: "bg-fill text-muted" },
};

export function StatusPill({ status }: { status: RequestStatus }) {
  const s = STATUS[status];
  return <span className={`inline-flex h-6 items-center rounded-full px-2.5 text-xs font-semibold ${s.cls}`}>{s.label}</span>;
}

const hostOf = (u: string) => {
  try {
    return new URL(u).hostname;
  } catch {
    return "link";
  }
};

/** One line saying what the request is. */
export function requestTitle(r: TradeRequest) {
  if (r.kind === "partner") return r.partnerKind ? PARTNER_KIND_LABELS[r.partnerKind] : "Partner request";
  return r.item ? `${r.quantity ?? 1} × ${r.item}` : "Order";
}

/** F8/F9 inbox: orders and partner requests received (In) and sent (Out). */
export function Orders() {
  const [params, setParams] = useSearchParams();
  const box = params.get("box") === "out" ? "out" : "in";
  const { profile } = useSession();
  const q = useQuery({ queryKey: ["orders", box], queryFn: () => api<{ requests: TradeRequest[] }>(`/requests?box=${box}`), refetchInterval: 30_000 });
  return (
    <div className="pb-8">
      <TopBar back title="Orders" />
      {box === "in" && profile && profile.kind !== "personal" && <Tip id="orders" className="mx-4 mb-3" />}
      <div role="group" aria-label="Show" className="mx-4 grid grid-cols-2 rounded-xl bg-fill p-1">
        {(["in", "out"] as const).map((b) => (
          <button
            key={b}
            aria-pressed={box === b}
            className={`h-9 rounded-lg text-sm font-semibold ${box === b ? "bg-white shadow-sm" : "text-muted"}`}
            onClick={() => setParams(b === "in" ? {} : { box: b }, { replace: true })}
          >
            {b === "in" ? "Received" : "Sent"}
          </button>
        ))}
      </div>
      {q.isPending ? (
        <Spinner />
      ) : q.error ? (
        <div className="p-4">
          <ErrorNote error={q.error} />
        </div>
      ) : q.data.requests.length === 0 ? (
        <Empty
          icon="receipt"
          title={box === "in" ? "No orders yet" : "You haven't ordered yet"}
          text={box === "in" ? "Orders and partner requests people send your page show up here." : "Tap Order on a business page and you can follow it here."}
        />
      ) : (
        <ul className="mt-2">
          {q.data.requests.map((r) => (
            <li key={r.id}>
              <Link to={`/orders/${r.id}`} className="flex items-center gap-3 px-4 py-3">
                <ProfileAvatar profile={r.other} name={r.other.name} size={44} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5">
                    <span className="truncate font-semibold">{r.other.name}</span>
                    {r.met && <MetBadge />}
                  </span>
                  <span className="block truncate text-sm text-muted">
                    {r.kind === "partner" ? "Partner · " : ""}
                    {requestTitle(r)}
                  </span>
                </span>
                <span className="flex flex-col items-end gap-1">
                  <StatusPill status={r.status} />
                  <span className="text-[11px] text-muted">{timeAgo(r.updatedAt)}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const ACTIONS: Record<"buyer" | "seller", Partial<Record<RequestStatus, { to: RequestStatus; label: string; primary?: boolean; danger?: boolean }[]>>> = {
  seller: {
    pending: [
      { to: "accepted", label: "Accept", primary: true },
      { to: "declined", label: "Decline", danger: true },
    ],
    accepted: [
      { to: "done", label: "Mark done", primary: true },
      { to: "cancelled", label: "Cancel", danger: true },
    ],
  },
  buyer: { pending: [{ to: "cancelled", label: "Cancel request", danger: true }] },
};

/** One order or partner request: details, status buttons for whoever may act, and a message thread. */
export function OrderThread() {
  const id = useParams().id!;
  const qc = useQueryClient();
  const key = ["order", id];
  const q = useQuery({ queryKey: key, queryFn: () => api<{ request: TradeRequest }>(`/requests/${id}`), refetchInterval: 15_000 });
  const [text, setText] = useState("");
  const [extras, setExtras] = useState(false);
  const [fee, setFee] = useState("");
  const [currency, setCurrency] = useState(localCurrency());
  const [link, setLink] = useState("");
  const end = useRef<HTMLDivElement>(null);
  const count = q.data?.request.messages?.length ?? 0;
  // Braces matter: newer browsers return a Promise from scrollIntoView, and React would call it as the cleanup.
  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [count]);

  const status = useMutation({
    mutationFn: (s: RequestStatus) => api<{ request: TradeRequest }>(`/requests/${id}/status`, { body: { status: s } }),
    onSuccess: (r) => {
      qc.setQueryData<{ request: TradeRequest }>(key, (old) => (old ? { request: { ...r.request, messages: old.request.messages } } : old));
      qc.invalidateQueries({ queryKey: ["orders"] });
      toast(STATUS[r.request.status].label);
    },
  });
  const send = useMutation({
    mutationFn: () =>
      api(`/requests/${id}/messages`, {
        body: {
          text: text.trim() || undefined,
          deliveryFee: fee.trim() ? Number(fee) : undefined,
          currency: fee.trim() ? currency : undefined,
          paymentLink: link.trim() ? withScheme(link) : undefined,
        },
      }),
    onSuccess: () => {
      setText("");
      setFee("");
      setLink("");
      setExtras(false);
      qc.invalidateQueries({ queryKey: key });
    },
  });

  if (q.isPending) return <Spinner />;
  if (q.error)
    return (
      <>
        <TopBar back title="Order" />
        <div className="p-4">
          <ErrorNote error={q.error} />
        </div>
      </>
    );
  const r = q.data.request;
  const actions = ACTIONS[r.role][r.status] ?? [];
  const open = r.status === "pending" || r.status === "accepted";
  const feeOk = !fee.trim() || (Number.isFinite(Number(fee)) && Number(fee) >= 0);
  const canSend = (text.trim() || fee.trim() || link.trim()) && feeOk && !send.isPending;
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (canSend) send.mutate();
  };
  const details: [string, string][] = [];
  if (r.kind === "order") {
    if (r.mode) details.push(["Style", r.mode === "custom" ? "Customised" : "As shown"]);
    if (r.delivery) details.push(["Getting it", r.delivery === "courier" ? "Delivery" : "Collect"]);
    if (r.giftWrap) details.push(["Gift wrap", "Yes"]);
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <TopBar
        back
        title={
          <Link to={`/p/${r.other.username}`} className="flex items-center gap-2">
            <ProfileAvatar profile={r.other} name={r.other.name} size={30} />
            <span className="truncate">{r.other.name}</span>
          </Link>
        }
      />
      <section className="mx-4 rounded-2xl border border-line p-4" aria-label="Request details">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">
              {r.kind === "partner" ? "Partner request" : "Order"} · {r.role === "seller" ? "received" : "sent"} {dayLabel(r.createdAt)}
            </p>
            <h2 className="mt-1 text-lg font-bold">{requestTitle(r)}</h2>
          </div>
          <StatusPill status={r.status} />
        </div>
        {details.length > 0 && (
          <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
            {details.map(([k, v]) => (
              <div key={k} className="contents">
                <dt className="text-muted">{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        )}
        {r.note && <p className="mt-2 whitespace-pre-wrap rounded-xl bg-wash p-3 text-sm">{r.note}</p>}
        {r.met && <p className="mt-2 text-xs text-moment-ink">You've met in person.</p>}
        {actions.length > 0 && (
          <div className="mt-3 flex gap-2">
            {actions.map((a) => (
              <button
                key={a.to}
                className={`flex-1 ${a.primary ? "btn-primary" : "btn-secondary"} ${a.danger ? "text-error" : ""}`}
                onClick={() => status.mutate(a.to)}
                disabled={status.isPending}
              >
                {a.label}
              </button>
            ))}
          </div>
        )}
        <ErrorNote error={status.error} />
      </section>

      <ol className="flex flex-1 flex-col gap-2 px-4 py-4" aria-label="Messages">
        {(r.messages ?? []).length === 0 && (
          <li className="py-6 text-center text-sm text-muted">
            {r.role === "seller" ? "Reply with the total, a delivery fee or a payment link." : `${r.other.name} will reply here.`}
          </li>
        )}
        {(r.messages ?? []).map((m) => (
          <li key={m.id} className={`flex max-w-[85%] flex-col gap-1.5 rounded-2xl px-3.5 py-2.5 ${m.fromMe ? "self-end bg-brand text-white" : "self-start bg-fill"}`}>
            {m.text && <p className="whitespace-pre-wrap text-[15px]">{m.text}</p>}
            {m.deliveryFee !== undefined && (
              <p className="text-sm font-semibold">
                Delivery fee: {money(m.deliveryFee, m.currency)}
              </p>
            )}
            {m.paymentLink && (
              <a
                href={m.paymentLink}
                target="_blank"
                rel="noreferrer noopener"
                className={`inline-flex items-center gap-1.5 self-start rounded-full px-3 py-1.5 text-sm font-semibold ${m.fromMe ? "bg-white/20" : "bg-white"}`}
              >
                <Icon name="link" size={16} />
                {m.fromMe ? "Payment link" : "Pay"} · {hostOf(m.paymentLink)}
              </a>
            )}
            <span className={`text-[11px] ${m.fromMe ? "text-white/80" : "text-muted"}`}>{timeLabel(m.createdAt)}</span>
          </li>
        ))}
        <div ref={end} />
      </ol>
      {r.role === "buyer" && (r.messages ?? []).some((m) => m.paymentLink) && (
        <p className="px-4 pb-2 text-xs text-muted">Payment links open the seller's own payment page. Check the amount before you pay.</p>
      )}

      {open ? (
        <form onSubmit={submit} className="safe-bottom sticky bottom-0 border-t border-line bg-white p-3">
          {extras && r.role === "seller" && (
            <div className="mb-2 grid grid-cols-[1fr_88px] gap-2">
              <div>
                <label className="label" htmlFor="fee">
                  Delivery fee
                </label>
                <input id="fee" className="field" inputMode="decimal" value={fee} onChange={(e) => setFee(e.target.value)} aria-invalid={!feeOk} />
              </div>
              <div>
                <label className="label" htmlFor="cur">
                  Currency
                </label>
                <input id="cur" className="field uppercase" maxLength={3} value={currency} onChange={(e) => setCurrency(e.target.value.toUpperCase())} />
              </div>
              <div className="col-span-2">
                <label className="label" htmlFor="plink">
                  Payment link
                </label>
                <input id="plink" className="field" type="text" inputMode="url" autoCapitalize="off" autoCorrect="off" placeholder="pay.yourshop.ae/123" value={link} onChange={(e) => setLink(e.target.value)} />
              </div>
            </div>
          )}
          <ErrorNote error={send.error} />
          <div className="flex items-end gap-2">
            {r.role === "seller" && (
              <button type="button" className="icon-btn border border-line" aria-label={extras ? "Hide fee and payment link" : "Add a fee or payment link"} aria-expanded={extras} onClick={() => setExtras((x) => !x)}>
                <Icon name={extras ? "x" : "receipt"} size={20} />
              </button>
            )}
            <label htmlFor="msg" className="sr-only">
              Message
            </label>
            <textarea id="msg" rows={1} className="field max-h-32 min-h-11 flex-1 resize-none" maxLength={2000} placeholder="Message" value={text} onChange={(e) => setText(e.target.value)} />
            <button className="btn-primary h-11 px-4" disabled={!canSend}>
              {send.isPending ? "…" : "Send"}
            </button>
          </div>
        </form>
      ) : (
        <p className="safe-bottom border-t border-line p-4 text-center text-sm text-muted">This request is {STATUS[r.status].label.toLowerCase()}, so the thread is closed.</p>
      )}
    </div>
  );
}
