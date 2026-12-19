import type { IncomingRequest } from "@lcu/shared";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Link } from "react-router";
import { ProfileAvatar } from "../components/contact";
import { Icon, type IconName } from "../components/Icon";
import { Avatar, BusinessCard, TopBar } from "../components/ui";
import { api } from "../lib/api";
import { useSession } from "../lib/session";
import { useWide } from "../lib/wide";
import { useChatUnread } from "../lib/chats";
import { useLang } from "../lib/i18n";
import { Posts } from "../components/PostsList";
import { SignOutButton } from "../components/SignOut";
import { useFollows } from "./Follows";

function Row({ to, icon, label, hint, dot, state }: { to: string; icon: IconName; label: string; hint?: string; dot?: boolean; state?: unknown }) {
  return (
    <Link to={to} state={state} className="flex min-h-14 items-center gap-3.5 px-4 hover:bg-wash active:bg-wash">
      <Icon name={icon} />
      <span className="flex-1">
        <span className="block text-sm">{label}</span>
        {hint && <span className="block text-[13px] text-muted">{hint}</span>}
      </span>
      {dot && <span className="size-2.5 rounded-full bg-love" aria-label="New" />}
      <Icon name="right" size={20} className="text-muted" />
    </Link>
  );
}

export default function Me() {
  const { profile, profiles, user, switchProfile } = useSession();
  const [switcher, setSwitcher] = useState(false);
  const requests = useQuery({ queryKey: ["requests"], queryFn: () => api<{ requests: IncomingRequest[] }>("/connections/requests") });
  const follows = useFollows();
  const wide = useWide();
  const chatUnread = useChatUnread();
  const { t } = useLang();
  if (!profile) return null;
  const isBiz = profile.kind !== "personal";
  const n = requests.data?.requests.length ?? 0;
  const following = follows.data?.following.length;

  return (
    <div className="pb-6">
      <TopBar
        title={
          <button className="flex items-center gap-1" onClick={() => setSwitcher(true)} aria-haspopup="dialog">
            {profile.username}
            <Icon name="down" size={18} />
          </button>
        }
        right={
          <Link to="/me/qr" className="icon-btn" aria-label="My QR">
            <Icon name="qr" />
          </Link>
        }
      />

      {/* On a laptop: you and your settings on the left, your posts on the right. */}
      <div className="lg:flex lg:items-start lg:gap-10">
      <div className="min-w-0 lg:w-[380px] lg:shrink-0">
      <div className="flex items-center gap-4 px-4 pt-2">
        <ProfileAvatar profile={profile} name={profile.name} size={80} />
        <div className="flex flex-1 justify-around text-center">
          <Link to="/me/met" className="rounded-lg px-2 active:bg-wash">
            <div className="text-lg font-bold">{profile.stats.metInPerson}</div>
            <div className="text-[13px] text-muted">met in person</div>
          </Link>
          <Link to="/me/follows" className="rounded-lg px-2 active:bg-wash">
            <div className="text-lg font-bold">{profile.stats.followers}</div>
            <div className="text-[13px] text-muted">followers</div>
          </Link>
          <Link to="/me/follows?tab=following" className="rounded-lg px-2 active:bg-wash">
            <div className="text-lg font-bold">{following ?? "–"}</div>
            <div className="text-[13px] text-muted">following</div>
          </Link>
        </div>
      </div>
      <div className="px-4 pt-3">
        <h1 className="flex items-center gap-1.5 font-bold">
          {profile.name}
          {profile.verified && <Icon name="verified" size={18} className="text-brand" label="Verified" />}
        </h1>
        {profile.category && <p className="text-sm text-muted">{profile.category}</p>}
        {profile.bio && <p className="mt-1 whitespace-pre-wrap text-sm">{profile.bio}</p>}
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2 px-4">
        <Link to="/me/card" state={{ from: "me" }} className="btn-secondary">
          Edit card
        </Link>
        {isBiz ? (
          <Link to={`/p/${profile.username}`} className="btn-secondary">
            View page
          </Link>
        ) : (
          <Link to="/me/qr" className="btn-secondary">
            Share card
          </Link>
        )}
        <Link to="/post/new" className="btn-primary col-span-2">
          {isBiz ? "New post" : "Share an experience"}
        </Link>
      </div>

      <div className="mt-5 px-4">
        <BusinessCard profile={profile} />
      </div>

      {!wide && (
      <section aria-labelledby="my-posts-h" className="mt-6 px-4">
        <div className="flex items-center justify-between pb-1">
          <h2 id="my-posts-h" className="font-bold">
            Your posts
          </h2>
          <Link to={`/p/${profile.username}`} className="text-sm font-semibold text-brand">
            See as others do
          </Link>
        </div>
        <Posts username={profile.username} self personal={!isBiz} hideNew />
      </section>
      )}

      <nav className="mt-5 divide-y divide-line border-y border-line" aria-label="Settings">
        <Row to="/me/qr" icon="qr" label="My QR code" hint={isBiz ? "Print it for your counter or packaging" : "Changes every minute"} />
        <Row to="/requests" icon="people" label="Card requests" hint={n ? `${n} waiting` : "People who want your details"} dot={n > 0} />
        <Row
          to="/messages"
          icon="chat"
          label={t("chat.title")}
          hint={chatUnread.data ? t("chat.unreadHint").replace("{n}", String(chatUnread.data)) : t("chat.rowHint")}
          dot={!!chatUnread.data}
        />
        <Row to="/orders" icon="receipt" label="Orders" hint={isBiz ? "Orders and partner requests" : "Orders you've sent"} />
        <Row to="/activity" icon="bell" label="Activity" hint="Replies, follows and shared moments" />
        {isBiz && <Row to="/me/shared" icon="note" label="Shared with you" hint="Visitor moments waiting for your yes" />}
        <Row to="/me/privacy" icon="lock" label="Privacy" hint="Who sees your phone, email and more" />
        {isBiz && <Row to="/me/menu" icon="tag" label="Menu and products" hint="Shown on your page" />}
        <Row to="/me/card" state={{ from: "me" }} icon="edit" label="Card design" hint={isBiz ? "Logo, cover photo, colours or your own design" : undefined} />
        <Row to="/me/print" icon="doc" label="Print my card" hint="Ready to print, QR on the back" />
        <Row to="/me/settings" icon="settings" label="Account" hint="Blocked people, your data, delete account" />
      </nav>

      <div className="mt-6 flex flex-col gap-2 px-4">
        <p className="text-center text-xs text-muted">Signed in as {user?.email}</p>
        <SignOutButton />
      </div>
      </div>

      {wide && (
        <section aria-labelledby="my-posts-wide-h" className="min-w-0 flex-1 px-4 pt-2">
          <div className="flex items-center justify-between pb-2">
            <h2 id="my-posts-wide-h" className="text-lg font-bold">
              Your posts
            </h2>
            <Link to={`/p/${profile.username}`} className="text-sm font-semibold text-brand">
              See as others do
            </Link>
          </div>
          <Posts username={profile.username} self personal={!isBiz} hideNew />
        </section>
      )}
      </div>

      {switcher && (
        <div role="dialog" aria-modal="true" aria-labelledby="sw-h" className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 lg:items-center" onClick={() => setSwitcher(false)}>
          <div className="safe-bottom w-full max-w-[480px] rounded-t-3xl bg-white pb-3 pt-2 lg:max-w-[420px] lg:rounded-3xl" onClick={(e) => e.stopPropagation()}>
            <div className="mx-auto mb-2 h-1 w-10 rounded-full bg-line" />
            <h2 id="sw-h" className="px-4 pb-2 text-center font-bold">
              Switch profile
            </h2>
            <ul>
              {profiles.map((p) => (
                <li key={p.id}>
                  <button
                    className="flex w-full items-center gap-3 px-4 py-2.5 text-left active:bg-wash"
                    onClick={() => {
                      switchProfile(p.id);
                      setSwitcher(false);
                    }}
                  >
                    <Avatar name={p.name} size={44} square={p.kind !== "personal"} color={p.kind !== "personal" ? p.cardColor : undefined} />
                    <span className="flex-1">
                      <span className="block font-semibold">{p.username}</span>
                      <span className="block text-[13px] capitalize text-muted">{p.kind === "home" ? "Home business" : p.kind}</span>
                    </span>
                    {p.id === profile.id && <Icon name="check" className="text-brand" label="Current" />}
                  </button>
                </li>
              ))}
              {profiles.length < 5 && (
                <li>
                  <Link to="/onboarding?add=1" className="flex items-center gap-3 px-4 py-2.5 active:bg-wash">
                    <span className="flex size-11 items-center justify-center rounded-full border border-line">
                      <Icon name="plus" />
                    </span>
                    <span className="font-semibold">Add a profile</span>
                  </Link>
                </li>
              )}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
