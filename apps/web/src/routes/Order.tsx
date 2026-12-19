import { PARTNER_KIND_LABELS, PARTNER_KINDS, type PartnerKind, type PublicProfile, type TradeRequest } from "@lcu/shared/core";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router";
import { ProfileAvatar } from "../components/contact";
import { Icon } from "../components/Icon";
import { ErrorNote, Spinner, Switch, TopBar, toast } from "../components/ui";
import { api, mediaUrl } from "../lib/api";
import { money } from "../lib/format";

interface Page {
  profile: PublicProfile;
  catalog: { id: string; name: string; price?: number; currency?: string; photoKey?: string }[];
  blocked: boolean;
}

function usePage() {
  const username = (useParams().username ?? "").toLowerCase();
  const q = useQuery({ queryKey: ["page-lite", username], queryFn: () => api<Page>(`/profiles/${encodeURIComponent(username)}`) });
  return { username, q };
}

/** The same id for one filled form, so a double tap or a retry on bad signal never sends two orders. */
const useClientId = () => useState(() => crypto.randomUUID())[0];

function Seller({ p }: { p: PublicProfile }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-wash p-3">
      <ProfileAvatar profile={p} name={p.name} size={44} />
      <div className="min-w-0">
        <div className="truncate font-semibold">{p.name}</div>
        <div className="truncate text-sm text-muted">{[p.category, p.stall].filter(Boolean).join(" · ")}</div>
      </div>
    </div>
  );
}

function Choice<T extends string>({ name, value, options, onChange }: { name: string; value: T; options: { v: T; label: string; hint?: string }[]; onChange: (v: T) => void }) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="label">{name}</legend>
      <div className={`grid gap-2 ${options.length === 2 ? "grid-cols-2" : "grid-cols-1"}`}>
        {options.map((o) => (
          <label key={o.v} className={`flex min-h-12 cursor-pointer flex-col justify-center rounded-xl border px-3 py-2 ${value === o.v ? "border-ink bg-fill" : "border-line"}`}>
            <span className="flex items-center gap-2">
              <input type="radio" name={name} className="size-4 accent-[var(--color-ink)]" checked={value === o.v} onChange={() => onChange(o.v)} />
              <span className="font-semibold">{o.label}</span>
            </span>
            {o.hint && <span className="pl-6 text-xs text-muted">{o.hint}</span>}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** F8: order from a business page, a menu item or a post. The seller replies in the order's thread. */
export function OrderNew() {
  const { username, q } = usePage();
  const [params] = useSearchParams();
  const nav = useNavigate();
  const qc = useQueryClient();
  const clientId = useClientId();
  const [itemId, setItemId] = useState(params.get("item") ?? "");
  const [custom, setCustom] = useState("");
  const [mode, setMode] = useState<"same" | "custom">("same");
  const [quantity, setQuantity] = useState(1);
  const [delivery, setDelivery] = useState<"collect" | "courier">("collect");
  const [giftWrap, setGiftWrap] = useState(false);
  const [note, setNote] = useState("");
  const postId = params.get("post") ?? undefined;

  const send = useMutation({
    mutationFn: () =>
      api<{ request: TradeRequest }>("/requests", {
        body: {
          kind: "order",
          to: username,
          catalogItemId: itemId || undefined,
          item: itemId ? undefined : custom.trim() || undefined,
          postId,
          mode,
          quantity,
          delivery,
          giftWrap,
          note: note.trim() || undefined,
          clientId,
        },
      }),
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: ["orders"] });
      toast("Order sent");
      nav(`/orders/${r.request.id}`, { replace: true });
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
  const { profile: p, catalog } = q.data;
  const chosen = catalog.find((i) => i.id === itemId);
  const ready = (chosen || custom.trim() || note.trim()) && !send.isPending;
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (ready) send.mutate();
  };

  return (
    <form onSubmit={submit} className="pb-28">
      <TopBar back title={`Order from ${p.name}`} />
      <div className="flex flex-col gap-5 px-4 pt-2">
        <Seller p={p} />
        {postId && <p className="text-sm text-muted">Ordering from their post.</p>}

        {catalog.length > 0 && (
          <fieldset>
            <legend className="label">What would you like?</legend>
            <ul className="flex flex-col gap-2">
              {catalog.map((i) => (
                <li key={i.id}>
                  <label className={`flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border p-2 ${itemId === i.id ? "border-ink bg-fill" : "border-line"}`}>
                    <input type="radio" name="item" className="sr-only" checked={itemId === i.id} onChange={() => setItemId(i.id)} />
                    {i.photoKey ? (
                      <img src={mediaUrl(i.photoKey)} alt="" className="size-12 rounded-lg object-cover" />
                    ) : (
                      <span className="flex size-12 items-center justify-center rounded-lg bg-wash text-muted">
                        <Icon name="tag" size={20} />
                      </span>
                    )}
                    <span className="min-w-0 flex-1 truncate font-semibold">{i.name}</span>
                    {i.price !== undefined && <span className="text-sm">{money(i.price, i.currency)}</span>}
                    {itemId === i.id && <Icon name="check" size={20} />}
                  </label>
                </li>
              ))}
              <li>
                <label className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border p-3 ${itemId === "" ? "border-ink bg-fill" : "border-line"}`}>
                  <input type="radio" name="item" className="sr-only" checked={itemId === ""} onChange={() => setItemId("")} />
                  <Icon name="edit" size={20} />
                  <span className="font-semibold">Something else</span>
                </label>
              </li>
            </ul>
          </fieldset>
        )}
        {!chosen && (
          <div>
            <label className="label" htmlFor="custom">
              {catalog.length ? "Describe it" : "What would you like?"}
            </label>
            <input id="custom" className="field" maxLength={120} value={custom} onChange={(e) => setCustom(e.target.value)} placeholder="e.g. Saffron cake, medium" />
          </div>
        )}

        <div className="flex items-center justify-between">
          <span className="label mb-0" id="qty-l">
            Quantity
          </span>
          <div className="flex items-center gap-1" role="group" aria-labelledby="qty-l">
            <button type="button" className="icon-btn border border-line" aria-label="One less" onClick={() => setQuantity((n) => Math.max(1, n - 1))} disabled={quantity <= 1}>
              −
            </button>
            <output className="w-10 text-center text-lg font-bold" aria-live="polite">
              {quantity}
            </output>
            <button type="button" className="icon-btn border border-line" aria-label="One more" onClick={() => setQuantity((n) => Math.min(999, n + 1))}>
              <Icon name="plus" size={18} />
            </button>
          </div>
        </div>

        <Choice
          name="Style"
          value={mode}
          onChange={setMode}
          options={[
            { v: "same", label: "As shown", hint: "The same as on their page" },
            { v: "custom", label: "Customised", hint: "Say what to change below" },
          ]}
        />
        <Choice
          name="Getting it"
          value={delivery}
          onChange={setDelivery}
          options={[
            { v: "collect", label: "I'll collect" },
            { v: "courier", label: "Deliver", hint: "They'll tell you the fee" },
          ]}
        />
        <div className="flex items-center justify-between gap-3">
          <span>
            <span className="block font-semibold">Gift wrap</span>
            <span className="text-sm text-muted">If they offer it</span>
          </span>
          <Switch on={giftWrap} onChange={setGiftWrap} label="Gift wrap" />
        </div>
        <div>
          <label className="label" htmlFor="note">
            {mode === "custom" ? "What should they change?" : "Note (optional)"}
          </label>
          <textarea id="note" className="field h-auto min-h-24 py-2.5 leading-5" maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Size, colour, when you need it, delivery area…" />
        </div>
        <p className="text-xs text-muted">Nothing is paid here. {p.name} replies with the total, any delivery fee and how to pay.</p>
        <ErrorNote error={send.error} />
      </div>
      <div className="safe-bottom fixed inset-x-0 bottom-0 mx-auto max-w-[480px] border-t border-line bg-white p-3 lg:start-[244px] lg:max-w-[648px]">
        <button className="btn-primary h-12 w-full" disabled={!ready}>
          {send.isPending ? "Sending…" : `Send order${chosen?.price !== undefined ? ` · ${money(chosen.price * quantity, chosen.currency)}` : ""}`}
        </button>
      </div>
    </form>
  );
}

/** F9: business-to-business partner request: stock, wholesale, collaborate or an event. */
export function PartnerNew() {
  const { username, q } = usePage();
  const nav = useNavigate();
  const qc = useQueryClient();
  const clientId = useClientId();
  const [kind, setKind] = useState<PartnerKind>("collaborate");
  const [note, setNote] = useState("");
  const send = useMutation({
    mutationFn: () => api<{ request: TradeRequest }>("/requests", { body: { kind: "partner", to: username, partnerKind: kind, note: note.trim(), clientId } }),
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: ["orders"] });
      toast("Partner request sent");
      nav(`/orders/${r.request.id}`, { replace: true });
    },
  });
  if (q.isPending) return <Spinner />;
  if (q.error)
    return (
      <>
        <TopBar back title="Partner request" />
        <div className="p-4">
          <ErrorNote error={q.error} />
        </div>
      </>
    );
  const p = q.data.profile;
  return (
    <form
      className="pb-8"
      onSubmit={(e) => {
        e.preventDefault();
        if (note.trim() && !send.isPending) send.mutate();
      }}
    >
      <TopBar back title="Partner request" />
      <div className="flex flex-col gap-5 px-4 pt-2">
        <Seller p={p} />
        <Choice name="What kind?" value={kind} onChange={setKind} options={PARTNER_KINDS.map((k) => ({ v: k, label: PARTNER_KIND_LABELS[k] }))} />
        <div>
          <label className="label" htmlFor="pnote">
            Your note
          </label>
          <textarea
            id="pnote"
            className="field h-auto min-h-32 py-2.5 leading-5"
            maxLength={1000}
            required
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Who you are, what you have in mind, quantities or dates"
          />
        </div>
        <ErrorNote error={send.error} />
        <button className="btn-primary h-12 w-full" disabled={!note.trim() || send.isPending}>
          {send.isPending ? "Sending…" : `Send to ${p.name}`}
        </button>
      </div>
    </form>
  );
}
