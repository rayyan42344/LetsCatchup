import { initials, type CardColor, type PublicProfile } from "@lcu/shared/core";
import { useEffect, useState, type ReactNode } from "react";
import { Link, useNavigate } from "react-router";
import { Icon, type IconName } from "./Icon";
import { mediaUrl } from "../lib/api";

export const CARD_COLORS: Record<CardColor, { bg: string; fg: string; logoBg: string; logoFg: string; label: string }> = {
  spice: { bg: "#8A4600", fg: "#FFFFFF", logoBg: "#FFEFD9", logoFg: "#8A4600", label: "Spice" },
  ink: { bg: "#0A0A0A", fg: "#FFFFFF", logoBg: "#FFFFFF", logoFg: "#0A0A0A", label: "Ink" },
  ocean: { bg: "#1A56C4", fg: "#FFFFFF", logoBg: "#FFFFFF", logoFg: "#1A56C4", label: "Ocean" },
  forest: { bg: "#1F5C3A", fg: "#FFFFFF", logoBg: "#E6F2EA", logoFg: "#1F5C3A", label: "Forest" },
  rose: { bg: "#9C2C55", fg: "#FFFFFF", logoBg: "#FBE6EE", logoFg: "#9C2C55", label: "Rose" },
  paper: { bg: "#F4F1EA", fg: "#0A0A0A", logoBg: "#0A0A0A", logoFg: "#FFFFFF", label: "Paper" },
};

export function Avatar({ name, size = 48, square, color }: { name: string; size?: number; square?: boolean; color?: CardColor }) {
  const c = color ? CARD_COLORS[color] : null;
  return (
    <span
      aria-hidden
      className="inline-flex shrink-0 items-center justify-center font-bold"
      style={{
        width: size,
        height: size,
        borderRadius: square ? size * 0.28 : size / 2,
        background: c ? c.bg : "var(--color-fill)",
        color: c ? c.fg : "var(--color-ink)",
        fontSize: Math.max(12, size * 0.32),
      }}
    >
      {initials(name)}
    </span>
  );
}

export function TopBar({
  title,
  back,
  right,
  large,
  onBack,
  wideHidden,
}: {
  title?: ReactNode;
  back?: string | true;
  right?: ReactNode;
  large?: boolean;
  /** Runs instead of going back one page, for screens that must land somewhere set. */
  onBack?: () => void;
  /** Hide on a laptop, where the side menu already has the logo and these buttons. */
  wideHidden?: boolean;
}) {
  const nav = useNavigate();
  return (
    <header className={`safe-top sticky top-0 z-20 bg-white${wideHidden ? " lg:hidden" : ""}`}>
      <div className="flex h-14 items-center gap-1 px-2">
        {back &&
          (back === true ? (
            <button className="icon-btn" aria-label="Back" onClick={() => (onBack ? onBack() : nav(-1))}>
              <Icon name="left" />
            </button>
          ) : (
            <Link className="icon-btn" aria-label="Back" to={back}>
              <Icon name="left" />
            </Link>
          ))}
        <h1 className={`min-w-0 flex-1 truncate font-bold ${large ? "px-2 text-2xl" : "text-[17px]"} ${back ? "" : "pl-2"}`}>{title}</h1>
        {right}
      </div>
    </header>
  );
}

export type CardDetails = {
  phone?: string;
  whatsapp?: string;
  email?: string;
  website?: string;
  instagram?: string;
  address?: string;
  hours?: string;
};

/**
 * The card people see when you share or they scan you: name, what you do, your note and every detail you chose to show.
 * The same card shows on your profile, in the editor while you type, and on your page.
 */
export function BusinessCard({
  profile,
  compact,
}: {
  profile: Pick<PublicProfile, "name" | "category" | "cardColor" | "username" | "eventName" | "stall" | "kind"> & CardDetails & { bio?: string; logoKey?: string; cardImageKey?: string };
  compact?: boolean;
}) {
  // A business that uploaded its own card design shows that image as its card.
  if (profile.cardImageKey && profile.kind !== "personal")
    return (
      <div className="overflow-hidden rounded-[18px] bg-fill shadow-[0_10px_24px_rgba(0,0,0,.14)]">
        <img src={mediaUrl(profile.cardImageKey)} alt={`${profile.name} business card`} className="block h-auto max-h-[70vh] w-full object-contain" />
      </div>
    );
  const c = CARD_COLORS[profile.cardColor] ?? CARD_COLORS.ocean;
  const where = [profile.stall, profile.eventName].filter(Boolean).join(" · ");
  const site = profile.website?.replace(/^https?:\/\//i, "").replace(/\/$/, "");
  const insta = profile.instagram ? `@${profile.instagram.replace(/^@/, "").replace(/^https?:\/\/(www\.)?instagram\.com\//i, "").replace(/\/$/, "")}` : undefined;
  const lines: [IconName, string][] = [];
  if (profile.phone) lines.push(["phone", profile.phone]);
  if (profile.whatsapp && profile.whatsapp !== profile.phone) lines.push(["chat", profile.whatsapp]);
  if (profile.email) lines.push(["note", profile.email]);
  if (site) lines.push(["globe", site]);
  if (insta) lines.push(["image", insta]);
  if (profile.address) lines.push(["pin", profile.address]);
  if (profile.hours) lines.push(["clock", profile.hours]);
  if (where) lines.push(["store", where]);
  return (
    <div className="flex flex-col gap-3.5 rounded-[18px] p-5 shadow-[0_10px_24px_rgba(0,0,0,.14)]" style={{ background: c.bg, color: c.fg }}>
      <div className="flex items-center gap-3">
        {profile.logoKey ? (
          <img src={mediaUrl(profile.logoKey)} alt="" className="size-12 shrink-0 rounded-xl object-cover" />
        ) : (
          <span className="flex size-12 shrink-0 items-center justify-center rounded-xl text-lg font-bold" style={{ background: c.logoBg, color: c.logoFg }}>
            {initials(profile.name)}
          </span>
        )}
        <div className="min-w-0">
          <div className="truncate text-lg font-bold">{profile.name}</div>
          <div className="truncate text-sm opacity-90">{profile.category || `@${profile.username}`}</div>
        </div>
      </div>
      {!compact && (
        <>
          {profile.bio && <p className="line-clamp-3 text-sm leading-5 opacity-95">{profile.bio}</p>}
          {lines.length > 0 && (
            <ul className="flex flex-col gap-1 text-sm leading-5">
              {lines.map(([icon, text]) => (
                <li key={icon + text} className="flex min-w-0 items-center gap-2">
                  <Icon name={icon} size={15} className="shrink-0 opacity-80" />
                  <span className="truncate">{text}</span>
                </li>
              ))}
            </ul>
          )}
          {profile.category && <div className="text-sm opacity-80">@{profile.username}</div>}
        </>
      )}
    </div>
  );
}

export function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange(!on)}
      className={`flex h-8 w-[52px] shrink-0 rounded-full p-[3px] transition-colors ${on ? "justify-end bg-brand" : "justify-start bg-[#C7C7C7]"}`}
    >
      <span className="size-[26px] rounded-full bg-white shadow" />
    </button>
  );
}

export function Empty({ icon, title, text, action }: { icon: IconName; title: string; text: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 px-8 py-12 text-center">
      <span className="flex size-14 items-center justify-center rounded-full border-2 border-ink">
        <Icon name={icon} />
      </span>
      <h2 className="mt-1 text-base font-bold">{title}</h2>
      <p className="text-sm text-muted">{text}</p>
      {action}
    </div>
  );
}

export function ErrorNote({ error }: { error: unknown }) {
  if (!error) return null;
  return (
    <p role="alert" className="flex items-start gap-2 rounded-xl bg-error-tint px-3 py-2.5 text-sm text-error">
      <Icon name="info" size={18} className="mt-px shrink-0" />
      {error instanceof Error ? error.message : String(error)}
    </p>
  );
}

export function Spinner({ label = "Loading" }: { label?: string }) {
  return (
    <div role="status" className="flex justify-center py-10">
      <span className="size-6 animate-spin rounded-full border-2 border-line border-t-ink" />
      <span className="sr-only">{label}</span>
    </div>
  );
}

/** A short message at the top of the screen that hides itself. */
let pushToast: ((msg: string) => void) | null = null;
export const toast = (msg: string) => pushToast?.(msg);
export function Toaster() {
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => {
    pushToast = (m) => setMsg(m);
    return () => {
      pushToast = null;
    };
  }, []);
  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(() => setMsg(null), 3000);
    return () => clearTimeout(t);
  }, [msg]);
  if (!msg) return null;
  return (
    <div role="status" className="safe-top pointer-events-none fixed inset-x-0 top-2 z-50 flex justify-center px-4">
      <div className="rounded-xl bg-ink px-4 py-3 text-sm font-medium text-white shadow-lg">{msg}</div>
    </div>
  );
}
