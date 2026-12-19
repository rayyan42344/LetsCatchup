import { displayName, type ContactDetail, type Moment, type MomentVisibility } from "@lcu/shared/core";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { MetBadge, metInPerson, MomentCard, ProfileAvatar } from "../components/contact";
import { Icon, type IconName } from "../components/Icon";
import { MessageTile } from "../components/chat";
import { Empty, ErrorNote, Spinner, TopBar, toast } from "../components/ui";
import { api, mediaUrl } from "../lib/api";
import { dayLabel, telLink, timeLabel, whatsappLink, withScheme } from "../lib/format";

function PaperLine({ icon, text, children }: { icon: IconName; text?: string; children?: ReactNode }) {
  return (
    <li className="flex items-start gap-2 break-words">
      <Icon name={icon} size={16} className="mt-0.5 shrink-0 text-muted" />
      <span className="min-w-0">{children ?? text}</span>
    </li>
  );
}

function Action({ href, icon, label }: { href: string; icon: IconName; label: string }) {
  return (
    <a href={href} target={href.startsWith("http") ? "_blank" : undefined} rel="noreferrer" className="flex flex-1 flex-col items-center gap-1 rounded-xl bg-fill py-2.5 text-xs font-semibold">
      <Icon name={icon} size={22} />
      {label}
    </a>
  );
}

/** One saved contact: their card, how you met, and your moments with them. */
export default function Contact() {
  const id = decodeURIComponent(useParams().id ?? "");
  const nav = useNavigate();
  const qc = useQueryClient();
  const [confirm, setConfirm] = useState(false);
  const [menu, setMenu] = useState(false);
  const q = useQuery({ queryKey: ["contact", id], queryFn: () => api<{ contact: ContactDetail }>(`/connections/${encodeURIComponent(id)}`) });
  const delMoment = useMutation({
    mutationFn: (mid: string) => api(`/moments/${mid}`, { method: "DELETE" }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["contact", id] });
      qc.invalidateQueries({ queryKey: ["wallet"] });
      toast("Moment deleted");
    },
  });
  const setVis = useMutation({
    mutationFn: ({ mid, visibility }: { mid: string; visibility: MomentVisibility }) => api(`/moments/${mid}`, { method: "PATCH", body: { visibility } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["contact", id] });
      setVisFor(null);
      toast("Updated who can see it");
    },
  });
  const [visFor, setVisFor] = useState<Moment | null>(null);
  const remove = useMutation({
    mutationFn: () => api(`/connections/${encodeURIComponent(id)}`, { method: "DELETE" }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["wallet"] });
      toast("Removed from your wallet");
      nav("/wallet", { replace: true });
    },
  });

  if (q.isPending) return <Spinner />;
  if (q.error)
    return (
      <>
        <TopBar back="/wallet" />
        <div className="p-4">
          <ErrorNote error={q.error} />
        </div>
      </>
    );
  const c = q.data.contact;
  const p = c.profile;
  const name = displayName(c);
  const phone = p?.contact.phone ?? c.paper?.phone;
  const wa = p?.contact.whatsapp ?? c.paper?.whatsapp;
  const email = p?.contact.email ?? c.paper?.email;

  return (
    <div className="pb-8">
      <TopBar
        back="/wallet"
        title={p ? `@${p.username}` : "Paper card"}
        right={
          <button className="icon-btn" aria-label="More options" aria-haspopup="dialog" onClick={() => setMenu(true)}>
            <Icon name="more" />
          </button>
        }
      />
      <div className="flex flex-col items-center gap-2 px-6 pt-3 text-center">
        <ProfileAvatar profile={p} name={name} size={84} />
        <h1 className="mt-1 flex items-center gap-1.5 text-xl font-bold">
          {name}
          {p?.verified && <Icon name="verified" size={20} className="text-brand" label="Verified" />}
        </h1>
        {c.paper?.title && <p className="text-sm text-muted">{c.paper.title}</p>}
        {(p?.category ?? c.paper?.business) && <p className="text-sm text-muted">{p?.category ?? c.paper?.business}</p>}
        <div className="flex flex-wrap justify-center gap-1.5">
          {metInPerson(c) && <MetBadge />}
          {c.status === "pending" && <span className="badge-plain">Waiting for approval</span>}
        </div>
        <p className="text-[13px] text-muted">
          <Icon name="calendar" size={14} className="mr-1 inline-block align-[-2px]" />
          {metInPerson(c) ? "Met" : "Saved"} {dayLabel(c.metAt)}, {timeLabel(c.metAt)}
          {c.place && <> · {c.place}</>}
        </p>
      </div>

      <div className="mt-4 flex gap-2 px-4">
        {wa && <Action href={whatsappLink(wa)} icon="chat" label="WhatsApp" />}
        {phone && <Action href={telLink(phone)} icon="phone" label="Call" />}
        {email && <Action href={`mailto:${email}`} icon="link" label="Email" />}
        {p && <MessageTile username={p.username} />}
        {p && (
          <Link to={`/p/${p.username}`} className="flex flex-1 flex-col items-center gap-1 rounded-xl bg-fill py-2.5 text-xs font-semibold">
            <Icon name={p.kind === "personal" ? "user" : "store"} size={22} />
            {p.kind === "personal" ? "Profile" : "Page"}
          </Link>
        )}
      </div>

      {p?.cardImageKey && p.kind !== "personal" && (
        <div className="mx-4 mt-4 overflow-hidden rounded-2xl border border-line bg-fill">
          <img src={mediaUrl(p.cardImageKey)} alt={`${name} business card`} className="block h-auto max-h-[60vh] w-full object-contain" />
        </div>
      )}

      {c.paper && (c.paper.website || c.paper.instagram || c.paper.address || c.paper.other) && (
        <ul className="mx-4 mt-4 flex flex-col gap-2 rounded-xl bg-wash p-3 text-sm">
          {c.paper.website && (
            <PaperLine icon="globe">
              <a className="text-brand underline-offset-2 hover:underline" href={withScheme(c.paper.website)} target="_blank" rel="noopener noreferrer">
                {c.paper.website}
              </a>
            </PaperLine>
          )}
          {c.paper.instagram && <PaperLine icon="image" text={c.paper.instagram} />}
          {c.paper.address && <PaperLine icon="pin" text={c.paper.address} />}
          {c.paper.other && <PaperLine icon="note" text={c.paper.other} />}
        </ul>
      )}

      {c.status === "pending" && (
        <p className="mx-4 mt-4 rounded-xl bg-wash p-3 text-sm text-muted">
          {name} keeps their details private until they approve you. Your notes below are saved either way.
        </p>
      )}
      {p && p.hiddenFields.length > 0 && c.status !== "pending" && (
        <p className="mx-4 mt-4 flex items-center gap-2 text-xs text-muted">
          <Icon name="lock" size={14} />
          {p.hiddenFields.length} {p.hiddenFields.length === 1 ? "detail is" : "details are"} private
        </p>
      )}

      <section className="mt-6 px-4" aria-labelledby="moments-h">
        <div className="flex items-center justify-between">
          <h2 id="moments-h" className="text-lg font-bold">
            Moments
          </h2>
          <Link to={`/moment/${encodeURIComponent(id)}`} className="btn h-10 px-3 text-brand">
            <Icon name="plus" size={20} />
            Add
          </Link>
        </div>
        {c.moments.length === 0 ? (
          <Empty icon="note" title="No moments yet" text="Add what you bought, a price, a photo or a note so you remember later." />
        ) : (
          <div className="mt-2 flex flex-col gap-3">
            {c.moments.map((m) => (
              <MomentCard key={m.id} moment={m} onDelete={() => delMoment.mutate(m.id)} onVisibility={p ? () => setVisFor(m) : undefined} />
            ))}
          </div>
        )}
      </section>

      {visFor && (
        <div role="dialog" aria-modal="true" aria-labelledby="vis-h" className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 lg:items-center" onClick={() => setVisFor(null)}>
          <div className="safe-bottom w-full max-w-[480px] rounded-t-3xl bg-white px-4 pb-4 pt-2 lg:max-w-[440px] lg:rounded-3xl" onClick={(e) => e.stopPropagation()}>
            <div className="mx-auto mb-2 h-1 w-10 rounded-full bg-line" aria-hidden />
            <h2 id="vis-h" className="pb-2 text-center font-bold">
              Who can see this moment
            </h2>
            {(
              [
                ["private", "Only me", "lock"],
                ["seller", `Me and ${name}`, "people"],
                ["public", "Everyone", "globe"],
              ] as const
            ).map(([v, label, icon]) => (
              <button
                key={v}
                className="flex min-h-[52px] w-full items-center gap-3.5 text-left text-base"
                onClick={() => setVis.mutate({ mid: visFor.id, visibility: v })}
                disabled={setVis.isPending}
              >
                <Icon name={icon} />
                <span className="flex-1">{label}</span>
                {visFor.visibility === v && <Icon name="check" className="text-brand" label="Current" />}
              </button>
            ))}
            <p className="pt-1 text-xs text-muted">Photos and videos shown to everyone appear once {name} approves them.</p>
            <ErrorNote error={setVis.error} />
          </div>
        </div>
      )}
      {menu && (
        <div role="dialog" aria-modal="true" aria-label="More options" className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 lg:items-center" onClick={() => setMenu(false)}>
          <div className="safe-bottom w-full max-w-[480px] rounded-t-3xl bg-white px-4 pb-4 pt-2 lg:max-w-[440px] lg:rounded-3xl" onClick={(e) => e.stopPropagation()}>
            <div className="mx-auto mb-2 h-1 w-10 rounded-full bg-line" aria-hidden />
            {p && p.kind !== "personal" && (
              <Link to={`/p/${p.username}`} className="flex min-h-[52px] items-center gap-3.5 text-base">
                <Icon name="store" />
                View page
              </Link>
            )}
            <button
              className="flex min-h-[52px] w-full items-center gap-3.5 text-base text-error"
              onClick={() => {
                setMenu(false);
                setConfirm(true);
              }}
            >
              <Icon name="trash" />
              Remove connection
            </button>
            <button className="btn-secondary mt-2 h-12 w-full" onClick={() => setMenu(false)}>
              Cancel
            </button>
          </div>
        </div>
      )}
      {confirm && (
        <div role="dialog" aria-modal="true" aria-labelledby="rm-h" className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 lg:items-center" onClick={() => setConfirm(false)}>
          <div className="safe-bottom w-full max-w-[480px] rounded-t-3xl bg-white p-5 lg:max-w-[440px] lg:rounded-3xl" onClick={(e) => e.stopPropagation()}>
            <h2 id="rm-h" className="text-lg font-bold">
              Remove {name}?
            </h2>
            <p className="mt-1 text-sm text-muted">Their card and all {c.moments.length} of your moments with them are deleted. This cannot be undone.</p>
            <ErrorNote error={remove.error} />
            <div className="mt-4 flex flex-col gap-2">
              <button className="btn bg-error text-white" onClick={() => remove.mutate()} disabled={remove.isPending}>
                {remove.isPending ? "Removing…" : "Remove"}
              </button>
              <button className="btn btn-secondary" onClick={() => setConfirm(false)}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
