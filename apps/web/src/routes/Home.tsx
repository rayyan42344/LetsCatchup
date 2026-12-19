import { displayName, type Post, type PublicProfile, type Saver, type WalletEntry } from "@lcu/shared/core";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { Link, Navigate } from "react-router";
import { momentSummary, ProfileAvatar } from "../components/contact";
import { Icon } from "../components/Icon";
import { PostCard } from "../components/PostCard";
import { QrImage } from "../components/QrImage";
import { ScrollRow } from "../components/ScrollRow";
import { Spinner, TopBar } from "../components/ui";
import { api } from "../lib/api";
import { timeAgo } from "../lib/format";
import { prefs, usePrefs } from "../lib/prefs";
import { useSession } from "../lib/session";
import { useUnread } from "../lib/unread";
import { useChatUnread } from "../lib/chats";
import { useLang } from "../lib/i18n";
import { useWide } from "../lib/wide";
import { BusinessRow, eventPath, type EventInfo } from "./Explore";

function Logo() {
  return (
    <img src="/brand/lockup-light.svg" alt="LetsCatchup" className="block h-[26px] w-auto" />
  );
}

export default function Home() {
  const { loading, user, profile } = useSession();
  if (loading) return <Spinner />;
  if (user && !profile) return <Navigate to="/onboarding" replace />;
  if (!profile) return <VisitorHome />;
  return <MemberHome />;
}

/** Looking around before signing up: what the app is for, and things to open straight away. */
function VisitorHome() {
  return (
    <div className="pb-6 lg:mx-auto lg:max-w-[880px] lg:pt-6">
      <TopBar
        wideHidden
        title={<Logo />}
        right={
          <span className="flex items-center">
            <Link to="/signin?next=/home" className="px-3 text-sm font-semibold text-brand">
              Sign in
            </Link>
            <Link to="/signin?new=1&next=/home" className="btn-primary me-2 h-9 px-3.5 text-sm">
              Create account
            </Link>
          </span>
        }
      />
      <WideHeading title="Welcome to LetsCatchup" sub="Meet anyone. Catch up anytime." />
      <StarterStrip />
      <div className="lg:mx-4 lg:mt-3 lg:grid lg:grid-cols-2 lg:gap-3">
        <LiveEvent paired />
        <MetSomeone />
      </div>
      <Loved twoColumns />
    </div>
  );
}

/** Discover, Connect, Catch up: a short reminder of what the app does, until they hide it. */
function StarterStrip() {
  const p = usePrefs();
  if (p.stripHidden) return null;
  const items: { icon: "explore" | "chat" | "bookmark"; title: string; text: string; to: string }[] = [
    { icon: "explore", title: "Discover", text: "Businesses and people near you", to: "/explore" },
    { icon: "chat", title: "Connect", text: "Follow, chat, order", to: "/explore" },
    { icon: "bookmark", title: "Catch up", text: "Everyone you've met, kept", to: "/wallet" },
  ];
  return (
    <section aria-label="What you can do here" className="relative mx-4 mt-2 rounded-2xl bg-wash p-3 pr-10">
      <button className="icon-btn absolute right-0 top-0" aria-label="Hide this" onClick={() => prefs.set({ stripHidden: true })}>
        <Icon name="x" size={18} />
      </button>
      <ul className="grid grid-cols-3 gap-2">
        {items.map((i) => (
          <li key={i.title}>
            <Link to={i.to} className="flex flex-col gap-1.5">
              <span className="flex size-9 items-center justify-center rounded-full bg-white text-brand-ink">
                <Icon name={i.icon} size={18} />
              </span>
              <b className="text-sm">{i.title}</b>
              <span className="text-xs leading-4 text-muted">{i.text}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Shown only while an event is on. paired: shares a row with the scan banner on a laptop, so it drops its own margins there. */
function LiveEvent({ paired = false }: { paired?: boolean }) {
  const events = useQuery({ queryKey: ["events"], queryFn: () => api<{ events: EventInfo[] }>("/events"), staleTime: 300_000 });
  const e = events.data?.events.find((x) => x.live);
  if (!e) return null;
  return (
    <Link to={eventPath(e)} className={`mx-4 mt-3 flex items-center gap-3 rounded-2xl bg-moment-tint p-4 text-moment-ink ${paired ? "lg:m-0" : ""}`}>
      <Icon name="calendar" size={26} />
      <span className="flex-1">
        <b className="block">{e.name} is on now</b>
        <span className="text-sm">{e.sellers ? `${e.sellers} businesses on LetsCatchup` : e.place}</span>
      </span>
      <Icon name="right" size={20} />
    </Link>
  );
}

function MetSomeone() {
  return (
    <Link to="/scan" className="mx-4 mt-3 flex items-center gap-3 rounded-2xl bg-brand p-4 text-white lg:m-0">
      <Icon name="scan" size={28} />
      <span className="flex-1">
        <b className="block">Met someone? Scan them</b>
        <span className="text-sm opacity-90">Their QR, or a paper business card</span>
      </span>
      <Icon name="right" size={20} />
    </Link>
  );
}

/** Ranked by good feelings from people who visited in person; newest pages until anyone has rated. */
/** twoColumns: on a laptop the list fills two columns, for the wide visitor page. */
function Loved({ twoColumns = false }: { twoColumns?: boolean }) {
  const { profile } = useSession();
  const loved = useQuery({ queryKey: ["loved"], queryFn: () => api<{ results: PublicProfile[]; ranked: boolean }>("/loved"), staleTime: 120_000 });
  const list = (loved.data?.results ?? []).filter((p) => p.id !== profile?.id).slice(0, 6);
  if (!list.length) return null;
  return (
    <section className="mt-6" aria-labelledby="loved-h">
      <div className="flex items-center justify-between px-4">
        <h2 id="loved-h" className="text-lg font-bold">
          {loved.data?.ranked ? "Loved by real visitors" : "New on LetsCatchup"}
        </h2>
        <Link to="/explore" className="text-sm font-semibold text-brand">
          Explore
        </Link>
      </div>
      <ul className={`mt-1 ${twoColumns ? "lg:grid lg:grid-cols-2 lg:gap-x-4" : ""}`}>
        {list.map((p) => (
          <li key={p.id}>
            <BusinessRow p={p} />
          </li>
        ))}
      </ul>
    </section>
  );
}

/** A business's first days: a checklist that ticks itself, their QR, and their page as others see it. */
function BusinessStart() {
  const { profile } = useSession();
  const p = usePrefs();
  const page = useQuery({
    queryKey: ["page", profile!.username, profile!.id],
    queryFn: () => api<{ profile: PublicProfile; catalog: unknown[] }>(`/profiles/${encodeURIComponent(profile!.username)}`),
  });
  if (!profile) return null;
  const items = page.data?.catalog.length ?? 0;
  const stats = page.data?.profile.stats;
  const url = `${location.origin}/u/${profile.username}?via=qr`;
  const steps = [
    { done: !!profile.logoKey, label: "Add your logo", to: "/me/card" },
    { done: items >= 3, label: `Add 3 menu items${items && items < 3 ? ` (${items} so far)` : ""}`, to: "/me/menu" },
    { done: !!p.printed, label: "Print your QR", to: "/me/print" },
    { done: !!p.shared, label: "Share your page", to: `/p/${profile.username}` },
  ];
  const left = steps.filter((s) => !s.done).length;
  const rated = stats?.feeling?.count ?? 0;
  return (
    <>
      {left > 0 && (
        <section aria-labelledby="setup-h" className="mx-4 mt-2 rounded-2xl border border-line p-4">
          <h2 id="setup-h" className="font-bold">
            Set up your page
          </h2>
          <p className="text-sm text-muted">
            {4 - left} of 4 done
          </p>
          <ul className="mt-2 flex flex-col">
            {steps.map((s) => (
              <li key={s.label}>
                <Link to={s.to} className="flex min-h-11 items-center gap-3">
                  <span className={`flex size-6 shrink-0 items-center justify-center rounded-full ${s.done ? "bg-brand text-white" : "border-2 border-line"}`}>
                    {s.done && <Icon name="check" size={14} />}
                  </span>
                  <span className={`flex-1 text-[15px] ${s.done ? "text-muted line-through" : ""}`}>{s.label}</span>
                  {!s.done && <Icon name="right" size={18} className="text-muted" />}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      <div className="mx-4 mt-3 grid grid-cols-[auto_1fr] items-center gap-4 rounded-2xl bg-fill p-4">
        <Link to="/me/qr" aria-label="Show my QR full screen" className="rounded-xl bg-white p-1.5">
          <QrImage url={url} size={88} label={`QR code for ${profile.name}`} />
        </Link>
        <div className="min-w-0">
          <b className="block">Your QR</b>
          <p className="text-sm text-muted">Customers scan it to save you and rate their visit.</p>
          <Link to={`/p/${profile.username}`} className="mt-1 inline-flex min-h-9 items-center gap-1 text-sm font-semibold text-brand">
            See your page
            <Icon name="right" size={16} />
          </Link>
        </div>
      </div>
      <SaversCard />
      <p className="mx-4 mt-3 rounded-2xl bg-wash px-4 py-3 text-sm">
        {stats?.feeling?.goodShare != null ? (
          <>
            <b>{stats.feeling.goodShare}% felt good</b> after visiting, from {rated} real visitors.
          </>
        ) : (
          <>After 3 ratings you'll see how visits felt{rated ? ` (${rated} so far)` : ""}.</>
        )}
      </p>
    </>
  );
}

/** A business's way in to the people who scanned its QR: their faces, a count, and Message. */
function SaversCard() {
  const { t } = useLang();
  const { profile } = useSession();
  const q = useQuery({ queryKey: ["savers", profile?.id], queryFn: () => api<{ savers: Saver[] }>("/chats/savers") });
  const savers = q.data?.savers ?? [];
  return (
    <Link to="/messages?tab=people" className="mx-4 mt-3 flex items-center gap-3 rounded-2xl border border-line p-4">
      <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-brand-tint text-brand-ink">
        <Icon name="chat" size={22} />
      </span>
      <span className="min-w-0 flex-1">
        <b className="block">
          {t("chat.homeTitle")}
          {q.isSuccess ? ` (${savers.length})` : ""}
        </b>
        <span className="block text-sm text-muted">{t("chat.homeSub")}</span>
      </span>
      {savers.length > 0 && (
        <span className="flex shrink-0 -space-x-2 rtl:space-x-reverse" aria-hidden>
          {savers.slice(0, 3).map((s) => (
            <span key={s.profile.id} className="rounded-full ring-2 ring-white">
              <ProfileAvatar profile={s.profile} name={s.profile.name} size={28} />
            </span>
          ))}
        </span>
      )}
      <Icon name="right" size={18} className="shrink-0 text-muted" />
    </Link>
  );
}

function MemberHome() {
  const { profile } = useSession();
  const recent = useQuery({ queryKey: ["wallet", "all", ""], queryFn: () => api<{ entries: WalletEntry[] }>("/connections?filter=all&q=") });
  const followup = useQuery({ queryKey: ["wallet", "followup", ""], queryFn: () => api<{ entries: WalletEntry[] }>("/connections?filter=followup&q=") });
  const unread = useUnread();
  const chatUnread = useChatUnread();
  const feed = useInfiniteQuery({
    queryKey: ["feed", profile?.id],
    queryFn: ({ pageParam }) => api<{ posts: Post[]; next: string | null }>(`/feed${pageParam ? `?cursor=${encodeURIComponent(pageParam)}` : ""}`),
    initialPageParam: "",
    getNextPageParam: (last) => last.next ?? undefined,
  });
  const posts = feed.data?.pages.flatMap((p) => p.posts) ?? [];

  const entries = recent.data?.entries ?? [];
  const follow = followup.data?.entries ?? [];
  const n = unread.data ?? 0;

  return (
    <div className="pb-6">
      <TopBar
        wideHidden
        title={<Logo />}
        right={
          <>
            <Link to="/post/new" className="icon-btn" aria-label={profile?.kind === "personal" ? "Share an experience" : "New post"}>
              <span className="grid size-8 place-items-center rounded-full bg-brand text-white">
                <Icon name="plus" size={20} />
              </span>
            </Link>
            <Link to="/messages" className="icon-btn relative" aria-label={chatUnread.data ? `Messages, ${chatUnread.data} new` : "Messages"}>
              <Icon name="chat" />
              {!!chatUnread.data && <span className="absolute right-2.5 top-2.5 size-2.5 rounded-full border-2 border-white bg-love" />}
            </Link>
            <Link to="/activity" className="icon-btn relative" aria-label={n ? `Activity, ${n} new` : "Activity"}>
              <Icon name="bell" />
              {n > 0 && <span className="absolute right-2.5 top-2.5 size-2.5 rounded-full border-2 border-white bg-love" />}
            </Link>
          </>
        }
      />

      <div className="lg:grid lg:grid-cols-[minmax(0,560px)_300px] lg:justify-center lg:gap-12 lg:pt-6">
      <div className="min-w-0">
      <WideHeading
        title={profile?.kind === "personal" ? `Hi, ${profile.name.split(" ")[0]}` : (profile?.name ?? "Home")}
        sub={profile?.kind === "personal" ? "Here's what's new with people and places you know." : "Your page, your QR and what's new with people you know."}
      />
      {profile?.kind === "personal" ? (
        <>
          <StarterStrip />
          <LiveEvent />
          <div className="grid grid-cols-2 gap-2.5 px-4 pt-3">
            <Link to="/scan" className="flex flex-col gap-3 rounded-2xl bg-brand p-4 text-white">
              <Icon name="scan" size={28} />
              <span>
                <b className="block">Met someone?</b>
                <span className="text-sm opacity-90">Scan them to save</span>
              </span>
            </Link>
            <Link to="/me/qr" className="flex flex-col gap-3 rounded-2xl bg-fill p-4">
              <Icon name="qr" size={28} />
              <span>
                <b className="block">Show my QR</b>
                <span className="text-sm text-muted">Let them save you</span>
              </span>
            </Link>
          </div>
          <ShareButton title="Share an experience" sub="Who you met, what you bought, where you went" />
        </>
      ) : (
        <>
          <BusinessStart />
          <ShareButton title="New post" sub="Show what's new, an offer or an update" />
        </>
      )}

      <div className="lg:hidden">
      {follow.length > 0 && (
        <section className="mt-6" aria-labelledby="fu-h">
          <div className="flex items-center justify-between px-4">
            <h2 id="fu-h" className="text-lg font-bold">
              To follow up
            </h2>
            <Link to="/wallet?filter=followup" className="text-sm font-semibold text-brand">
              See all
            </Link>
          </div>
          <ScrollRow as="ul" className="scroll-row mt-2 flex gap-3 px-4 pb-1">
            {follow.slice(0, 8).map((e) => (
              <li key={e.id} className="w-60 shrink-0">
                <Link to={`/wallet/${e.id}`} className="flex h-full flex-col gap-2 rounded-2xl border border-line p-3">
                  <div className="flex items-center gap-2.5">
                    <ProfileAvatar profile={e.profile} name={displayName(e)} size={36} />
                    <span className="truncate font-semibold">{displayName(e)}</span>
                  </div>
                  {e.lastMoment && <p className="line-clamp-2 rounded-lg bg-moment-tint px-2.5 py-1.5 text-[13px] text-moment-ink">{momentSummary(e.lastMoment)}</p>}
                </Link>
              </li>
            ))}
          </ScrollRow>
        </section>
      )}

      <section className="mt-6" aria-labelledby="recent-h">
        <div className="flex items-center justify-between px-4">
          <h2 id="recent-h" className="text-lg font-bold">
            Recently saved
          </h2>
          {entries.length > 0 && (
            <Link to="/wallet" className="text-sm font-semibold text-brand">
              Wallet
            </Link>
          )}
        </div>
        {entries.length === 0 ? (
          <p className="px-4 pt-1 text-sm text-muted">People and businesses you save show up here, with your moments.</p>
        ) : (
          <ScrollRow as="ul" className="scroll-row mt-2 flex gap-4 px-4 pb-1">
            {entries.slice(0, 12).map((e) => (
              <li key={e.id} className="w-[72px] shrink-0">
                <Link to={`/wallet/${e.id}`} className="flex flex-col items-center gap-1 text-center">
                  <ProfileAvatar profile={e.profile} name={displayName(e)} size={64} />
                  <span className="w-full truncate text-xs">{displayName(e)}</span>
                  <span className="text-[11px] text-muted">{timeAgo(e.metAt)}</span>
                </Link>
              </li>
            ))}
          </ScrollRow>
        )}
      </section>
      </div>

      <section className="mt-6" aria-labelledby="feed-h">
        <h2 id="feed-h" className="px-4 text-lg font-bold">
          From people and places you know
        </h2>
        {feed.isPending ? (
          <Spinner />
        ) : posts.length === 0 ? (
          <p className="px-4 pt-1 text-sm text-muted">Posts from people and places you've met or follow show up here. Tap + at the top to share your own.</p>
        ) : (
          <div className="mt-1 flex flex-col">
            {posts.map((p) => (
              <PostCard key={p.id} post={p} />
            ))}
            {feed.hasNextPage && (
              <button className="btn-secondary mx-4 mt-3" onClick={() => feed.fetchNextPage()} disabled={feed.isFetchingNextPage}>
                {feed.isFetchingNextPage ? "Loading…" : "Show more"}
              </button>
            )}
          </div>
        )}
      </section>

      <div className="lg:hidden">
        <Loved />
      </div>
      </div>
      <Rail follow={follow} entries={entries} />
      </div>
    </div>
  );
}

/** A page heading on a laptop, where the top bar gives way to the side menu. */
function WideHeading({ title, sub }: { title: string; sub: string }) {
  const wide = useWide();
  if (!wide) return null;
  return (
    <div className="px-4 pb-3">
      <h1 className="text-2xl font-bold">{title}</h1>
      <p className="text-sm text-muted">{sub}</p>
    </div>
  );
}

/** The right-hand column on a laptop: who to follow up, who you saved lately, and pages people love. */
function Rail({ follow, entries }: { follow: WalletEntry[]; entries: WalletEntry[] }) {
  const wide = useWide();
  if (!wide) return null;
  return (
    <aside aria-label="Your network" className="flex flex-col gap-7 pt-1">
      <section aria-labelledby="rail-recent-h">
        <div className="flex items-center justify-between px-1">
          <h2 id="rail-recent-h" className="font-bold">
            Recently saved
          </h2>
          {entries.length > 0 && (
            <Link to="/wallet" className="text-sm font-semibold text-brand">
              See all
            </Link>
          )}
        </div>
        {entries.length === 0 ? (
          <p className="px-1 pt-1 text-sm text-muted">People and businesses you save show up here, with your moments.</p>
        ) : (
          <ul className="mt-3 grid grid-cols-4 gap-x-2 gap-y-4">
            {entries.slice(0, 8).map((e) => (
              <li key={e.id}>
                <Link to={`/wallet/${e.id}`} className="flex flex-col items-center gap-1 rounded-xl text-center hover:bg-wash">
                  <ProfileAvatar profile={e.profile} name={displayName(e)} size={56} />
                  <span className="w-full truncate text-xs">{displayName(e)}</span>
                  <span className="text-[11px] text-muted">{timeAgo(e.metAt)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
      {follow.length > 0 && (
        <section aria-labelledby="rail-fu-h">
          <div className="flex items-center justify-between px-1">
            <h2 id="rail-fu-h" className="font-bold">
              To follow up
            </h2>
            <Link to="/wallet?filter=followup" className="text-sm font-semibold text-brand">
              See all
            </Link>
          </div>
          <ul className="mt-2 flex flex-col gap-2">
            {follow.slice(0, 4).map((e) => (
              <li key={e.id}>
                <Link to={`/wallet/${e.id}`} className="flex flex-col gap-2 rounded-2xl border border-line p-3 hover:bg-wash">
                  <div className="flex items-center gap-2.5">
                    <ProfileAvatar profile={e.profile} name={displayName(e)} size={36} />
                    <span className="truncate font-semibold">{displayName(e)}</span>
                  </div>
                  {e.lastMoment && <p className="line-clamp-2 rounded-lg bg-moment-tint px-2.5 py-1.5 text-[13px] text-moment-ink">{momentSummary(e.lastMoment)}</p>}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      <div className="-mx-4 -mt-6">
        <Loved />
      </div>
    </aside>
  );
}

/** The big way in to posting, under the quick actions (the + in the top bar is the other). */
function ShareButton({ title, sub }: { title: string; sub: string }) {
  return (
    <div className="px-4 pt-2.5">
      <Link to="/post/new" className="flex items-center gap-3 rounded-2xl border border-line p-4">
        <span className="grid size-10 place-items-center rounded-full bg-brand text-white">
          <Icon name="plus" size={22} />
        </span>
        <span className="flex-1">
          <b className="block">{title}</b>
          <span className="text-sm text-muted">{sub}</span>
        </span>
        <Icon name="right" size={20} className="text-muted" />
      </Link>
    </div>
  );
}
