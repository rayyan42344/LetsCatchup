import { displayName, type Moment, type PublicProfile, type SharedMoment, type WalletEntry } from "@lcu/shared/core";
import { useState, type ReactNode } from "react";
import { Link } from "react-router";
import { mediaUrl } from "../lib/api";
import { dayLabel, money, timeAgo } from "../lib/format";
import { Icon } from "./Icon";
import { useSession } from "../lib/session";
import { ReportSheet } from "./Report";
import { Avatar } from "./ui";

export function MetBadge() {
  return (
    <span className="badge-met">
      <Icon name="people" size={14} />
      Met in person
    </span>
  );
}

export function VerifiedBadge() {
  return (
    <span className="badge-verified">
      <Icon name="verified" size={14} />
      Verified
    </span>
  );
}

export const metInPerson = (e: Pick<WalletEntry, "via">) => e.via === "qr" || e.via === "nfc";

export function ProfileAvatar({ profile, name, size = 48 }: { profile: (Pick<PublicProfile, "kind" | "logoKey"> & { cardColor?: PublicProfile["cardColor"] }) | null; name: string; size?: number }) {
  if (profile?.logoKey)
    return (
      <img
        src={mediaUrl(profile.logoKey)}
        alt=""
        className="shrink-0 object-cover"
        style={{ width: size, height: size, borderRadius: profile.kind === "personal" ? size / 2 : size * 0.28 }}
      />
    );
  return <Avatar name={name} size={size} square={!!profile && profile.kind !== "personal"} color={profile?.kind === "personal" ? undefined : profile?.cardColor} />;
}

export function momentSummary(m: Moment) {
  const bits = [m.product, m.price !== undefined ? money(m.price, m.currency) : undefined, m.text, m.chips.join(", ")].filter(Boolean);
  return bits.join(" · ") || (m.videoKey ? "Video" : m.audioKey ? "Voice note" : m.selfieKey ? "Selfie" : "Photo");
}

/** One connection in the list: who, where, and the last thing you kept. Met in person is a mark on the avatar. */
export function WalletRow({ entry }: { entry: WalletEntry }) {
  const name = displayName(entry);
  const sub = [entry.profile?.category ?? entry.paper?.business ?? (entry.profile ? `@${entry.profile.username}` : "Paper card"), entry.place]
    .filter(Boolean)
    .join(" · ");
  return (
    <Link to={`/wallet/${encodeURIComponent(entry.id)}`} className="flex min-h-[64px] gap-3 px-4 py-2.5 active:bg-wash">
      <span className="relative h-12 shrink-0">
        <ProfileAvatar profile={entry.profile} name={name} />
        {metInPerson(entry) && (
          <span role="img" aria-label="Met in person" className="absolute -bottom-1 -right-1 flex size-5 items-center justify-center rounded-full border-2 border-white bg-moment text-white">
            <Icon name="people" size={11} />
          </span>
        )}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <span className="truncate font-semibold">{name}</span>
          {entry.profile?.verified && <Icon name="verified" size={16} className="shrink-0 text-brand" label="Verified" />}
          <span className="ml-auto shrink-0 text-xs text-muted">{timeAgo(entry.metAt)}</span>
        </div>
        <div className="truncate text-sm text-muted">{sub}</div>
        {entry.status === "pending" ? (
          <div className="mt-0.5 text-[13px] text-muted">Waiting for approval</div>
        ) : (
          entry.lastMoment && (
            <div className="mt-0.5 flex items-center gap-1.5 text-[13px] text-moment-ink">
              <span className="truncate">{momentSummary(entry.lastMoment)}</span>
              {entry.momentCount > 1 && <span className="shrink-0 font-semibold">+{entry.momentCount - 1}</span>}
            </div>
          )
        )}
      </div>
    </Link>
  );
}

const VIS_LABEL = { private: "Only me", seller: "Shared with them", public: "Everyone" } as const;

/** Photo, selfie, video and voice of a moment. Video and voice stream, so they play and seek on iPhone. */
export function MomentMedia({ moment }: { moment: Moment }) {
  return (
    <>
      {moment.photoKey && <img src={mediaUrl(moment.photoKey)} alt={moment.product ?? "Moment photo"} className="aspect-[4/3] w-full bg-fill object-cover" loading="lazy" />}
      {moment.videoKey && (
        <video src={mediaUrl(moment.videoKey)} controls playsInline preload="metadata" className="max-h-96 w-full bg-black" aria-label="Moment video" />
      )}
      {(moment.selfieKey || moment.audioKey) && (
        <div className="flex items-center gap-3 px-3.5 pt-3">
          {moment.selfieKey && <img src={mediaUrl(moment.selfieKey)} alt="Selfie" className="size-14 shrink-0 rounded-xl object-cover" loading="lazy" />}
          {moment.audioKey && <audio src={mediaUrl(moment.audioKey)} controls preload="none" className="h-10 min-w-0 flex-1" aria-label="Voice note" />}
        </div>
      )}
    </>
  );
}

export function MomentCard({ moment, onDelete, onVisibility }: { moment: Moment; onDelete?: () => void; onVisibility?: () => void }) {
  return (
    <article className="overflow-hidden rounded-2xl border border-line">
      <MomentMedia moment={moment} />
      <div className="flex flex-col gap-1.5 p-3.5">
        <div className="flex items-center gap-2 text-xs text-muted">
          <span className="font-semibold text-moment-ink">{dayLabel(moment.createdAt)}</span>
          {moment.place && <span className="truncate">· {moment.place}</span>}
          {onVisibility && (
            <button className="ml-auto inline-flex h-9 items-center gap-1 rounded-full px-2 font-semibold text-ink" onClick={onVisibility} aria-label={`Visibility: ${VIS_LABEL[moment.visibility]}. Change`}>
              <Icon name={moment.visibility === "private" ? "lock" : moment.visibility === "seller" ? "people" : "globe"} size={14} />
              {VIS_LABEL[moment.visibility]}
              {moment.sellerOk === "pending" && " · awaiting OK"}
              {moment.sellerOk === "declined" && " · not approved"}
            </button>
          )}
          {onDelete && (
            <button className={`icon-btn -my-2 size-9 ${onVisibility ? "" : "ml-auto"}`} aria-label="Delete moment" onClick={onDelete}>
              <Icon name="trash" size={18} />
            </button>
          )}
        </div>
        {(moment.product || moment.price !== undefined) && (
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-semibold">{moment.product}</span>
            {moment.price !== undefined && <span className="font-bold">{money(moment.price, moment.currency)}</span>}
          </div>
        )}
        {moment.text && <p className="whitespace-pre-wrap text-sm">{moment.text}</p>}
        {moment.chips.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {moment.chips.map((c) => (
              <span key={c} className="rounded-full bg-moment-tint px-2.5 py-1 text-xs font-semibold text-moment-ink">
                {c}
              </span>
            ))}
          </div>
        )}
        {moment.remindAt && (
          <div className="flex items-center gap-1.5 text-xs text-muted">
            <Icon name="bell" size={14} />
            Reminder {dayLabel(moment.remindAt)}
          </div>
        )}
      </div>
    </article>
  );
}

/** A moment someone else made, with who made it: used on page Visitors tabs and the seller's approval list. */
export function SharedMomentCard({ moment, actions }: { moment: SharedMoment; actions?: ReactNode }) {
  const { profile } = useSession();
  const [reporting, setReporting] = useState(false);
  return (
    <article className="overflow-hidden rounded-2xl border border-line">
      <div className="flex items-center pr-1">
        <Link to={`/p/${moment.by.username}`} className="flex min-w-0 flex-1 items-center gap-2.5 px-3.5 py-2.5">
          <ProfileAvatar profile={moment.by} name={moment.by.name} size={32} />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold">{moment.by.name}</span>
            <span className="block text-xs text-muted">
              {timeAgo(moment.createdAt)}
              {moment.about ? ` · at ${moment.about.name}` : ""}
            </span>
          </span>
        </Link>
        {profile && profile.id !== moment.by.id && (
          <button className="icon-btn text-muted" aria-label="Report this moment" onClick={() => setReporting(true)}>
            <Icon name="flag" size={18} />
          </button>
        )}
      </div>
      {reporting && <ReportSheet targetType="moment" targetId={moment.id} name={moment.by.name} onClose={() => setReporting(false)} />}
      <MomentMedia moment={moment} />
      <div className="flex flex-col gap-1.5 p-3.5">
        {(moment.product || moment.price !== undefined) && (
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-semibold">{moment.product}</span>
            {moment.price !== undefined && <span className="font-bold">{money(moment.price, moment.currency)}</span>}
          </div>
        )}
        {moment.text && <p className="whitespace-pre-wrap text-sm">{moment.text}</p>}
        {moment.chips.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {moment.chips.map((c) => (
              <span key={c} className="rounded-full bg-moment-tint px-2.5 py-1 text-xs font-semibold text-moment-ink">
                {c}
              </span>
            ))}
          </div>
        )}
        {actions}
      </div>
    </article>
  );
}
