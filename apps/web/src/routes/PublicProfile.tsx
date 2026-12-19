import { REACTION_EMOJIS, type Post, type PublicProfile as Profile, type ReactionEmoji, type ReactionSummary, type SharedMoment } from "@lcu/shared/core";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { ProfileAvatar, SharedMomentCard, VerifiedBadge } from "../components/contact";
import { FeelingSlider } from "../components/Feeling";
import { Icon } from "../components/Icon";
import { PostCard } from "../components/PostCard";
import { Posts } from "../components/PostsList";
import { ReportSheet } from "../components/Report";
import { Sheet, SheetButton } from "../components/Sheet";
import { BusinessCard, CARD_COLORS, Empty, ErrorNote, Spinner, TopBar, toast } from "../components/ui";
import { api, mediaUrl } from "../lib/api";
import { money, telLink, whatsappLink, withScheme } from "../lib/format";
import { MessageButton } from "../components/chat";
import { useLang } from "../lib/i18n";
import { useGate } from "../lib/gate";
import { prefs } from "../lib/prefs";
import { useSession } from "../lib/session";
import { Tip } from "../components/Tip";
import { useConnect } from "../lib/useConnect";

interface Page {
  profile: Profile;
  catalog: { id: string; name: string; price?: number; currency?: string; photoKey?: string }[];
  connection: { id: string; status: string } | null;
  following: boolean;
  reactions: ReactionSummary;
  myFeeling: number | null;
  metInPerson: boolean;
  blocked: boolean;
}

type Tab = "posts" | "reviews" | "menu" | "visitors" | "about";
const TABS: { id: Tab; label: string }[] = [
  { id: "posts", label: "Posts" },
  { id: "reviews", label: "Reviews" },
  { id: "menu", label: "Menu" },
  { id: "visitors", label: "Visitors" },
  { id: "about", label: "About" },
];

/** A business page as a shop front: cover, trust strip, Order first, then posts, menu, visitors and about. */
export default function PublicProfile() {
  const username = (useParams().username ?? "").toLowerCase();
  const { profile: me } = useSession();
  const qc = useQueryClient();
  const nav = useNavigate();
  const [tab, setTab] = useState<Tab>("menu");
  const [sheet, setSheet] = useState<null | "more" | "react" | "reactions" | "report" | "block">(null);
  const key = ["page", username, me?.id];
  const q = useQuery({ queryKey: key, queryFn: () => api<Page>(`/profiles/${encodeURIComponent(username)}`) });
  const connect = useConnect();
  const gate = useGate();
  const { t } = useLang();
  const refresh = () => qc.invalidateQueries({ queryKey: ["page", username] });
  const path = encodeURIComponent(username);

  const follow = useMutation({
    mutationFn: (on: boolean) => api(`/follows/${path}`, { method: on ? "POST" : "DELETE" }),
    onSuccess: (_, on) => {
      refresh();
      qc.invalidateQueries({ queryKey: ["feed"] });
      qc.invalidateQueries({ queryKey: ["follows"] });
      toast(on ? "Following" : "Unfollowed");
    },
  });
  const react = useMutation({
    mutationFn: (emoji: ReactionEmoji | null) =>
      api<{ reactions: ReactionSummary }>(`/reactions/${path}`, emoji ? { method: "PUT", body: { emoji } } : { method: "DELETE" }),
    onSuccess: (r) => {
      qc.setQueryData<Page>(key, (old) => (old ? { ...old, reactions: r.reactions } : old));
      qc.invalidateQueries({ queryKey: ["reactions", username] });
      setSheet(null);
    },
  });
  const feel = useMutation({
    mutationFn: (value: number) => api<{ value: number; stats: Profile["stats"] }>(`/feelings/${path}`, { method: "PUT", body: { value } }),
    onSuccess: (r) => qc.setQueryData<Page>(key, (old) => (old ? { ...old, myFeeling: r.value, profile: { ...old.profile, stats: r.stats } } : old)),
  });
  const block = useMutation({
    mutationFn: (on: boolean) => api(`/blocks/${path}`, { method: on ? "POST" : "DELETE" }),
    onSuccess: (_, on) => {
      refresh();
      qc.invalidateQueries({ queryKey: ["feed"] });
      setSheet(null);
      toast(on ? "Blocked" : "Unblocked");
    },
  });

  if (q.isPending) return <Spinner />;
  if (q.error)
    return (
      <>
        <TopBar back />
        <div className="p-4">
          <ErrorNote error={q.error} />
        </div>
      </>
    );
  const { profile: p, catalog, connection, following, reactions, myFeeling, metInPerson, blocked } = q.data;
  const self = me?.id === p.id;
  const isBiz = p.kind !== "personal";
  const where = [p.stall, p.eventName].filter(Boolean).join(" · ");
  const color = CARD_COLORS[p.cardColor] ?? Object.values(CARD_COLORS)[0]!;
  const feeling = p.stats.feeling;
  const extra = reactions.counts.slice(3).reduce((a, r) => a + r.n, 0);

  return (
    <div className="pb-8">
      <TopBar
        back
        title={p.username}
        right={
          !self && (
            <button className="icon-btn" aria-label="More options" aria-haspopup="dialog" onClick={() => setSheet("more")}>
              <Icon name="more" />
            </button>
          )
        }
      />

      {isBiz && (
        <div className="relative lg:mx-4">
          {p.coverKey ? (
            <img src={mediaUrl(p.coverKey)} alt="" className="aspect-[16/7] w-full bg-fill object-cover lg:aspect-[16/5] lg:rounded-2xl" />
          ) : (
            <div className="aspect-[16/7] w-full lg:aspect-[16/5] lg:rounded-2xl" style={{ background: color.bg }} aria-hidden />
          )}
          <div className="absolute -bottom-9 left-4 rounded-[24px] border-4 border-white bg-white lg:left-6">
            <ProfileAvatar profile={p} name={p.name} size={76} />
          </div>
        </div>
      )}

      {/* On a laptop: the page's details on the left, its card, posts and tabs on the right. */}
      <div className="lg:grid lg:grid-cols-[300px_minmax(0,1fr)] lg:items-start lg:gap-8">
      <div className="min-w-0">
      {isBiz ? (
        <>
          <div className="flex flex-col gap-1 px-4 pt-11">
            <h1 className="flex items-center gap-1.5 text-xl font-bold">
              {p.name}
              {p.verified && (
                <span className="text-brand" aria-label="Verified">
                  <Icon name="verified" size={18} />
                </span>
              )}
            </h1>
            {p.category && <p className="text-sm text-muted">{p.category}</p>}
            {where && (
              <p className="flex items-center gap-1 text-sm">
                <Icon name="pin" size={16} />
                {where}
              </p>
            )}
          </div>

          {/* Trust strip: real meetings, how visits felt, and followers. */}
          <dl className="mx-4 mt-3 grid grid-cols-3 divide-x divide-line rounded-2xl border border-line py-2.5 text-center">
            <div>
              <dt className="text-xs text-muted">Met in person</dt>
              <dd className="text-lg font-bold text-moment-ink">{p.stats.metInPerson}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted">Felt good</dt>
              <dd className="text-lg font-bold">
                {feeling?.goodShare != null ? `${feeling.goodShare}%` : <span aria-label="Not enough ratings yet">–</span>}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted">Followers</dt>
              <dd className="text-lg font-bold">{p.stats.followers}</dd>
            </div>
          </dl>
          {feeling && feeling.count > 0 && (
            <p className="px-4 pt-1 text-xs text-muted">
              {feeling.goodShare != null ? `From ${feeling.count} visitors who met them in person.` : `Shown once 3 visitors have rated (${feeling.count} so far).`}
            </p>
          )}
        </>
      ) : (
        <div className="flex flex-col items-center gap-2 px-6 pt-3 text-center">
          <ProfileAvatar profile={p} name={p.name} size={84} />
          <h1 className="text-xl font-bold">{p.name}</h1>
          {p.bio && <p className="whitespace-pre-wrap text-sm">{p.bio}</p>}
        </div>
      )}

      {blocked && !self && (
        <p className="mx-4 mt-3 rounded-xl bg-wash p-3 text-sm text-muted">
          You and {p.name} can't connect, order or message each other.{" "}
          <button className="font-semibold text-brand" onClick={() => block.mutate(false)}>
            Unblock
          </button>
        </p>
      )}

      {self ? (
        <div className="mt-3 grid grid-cols-2 gap-2 px-4">
          <Link to="/me/card" className="btn-secondary">
            Edit page
          </Link>
          {isBiz ? (
            <Link to="/post/new" className="btn-primary">
              <Icon name="plus" size={18} />
              New post
            </Link>
          ) : (
            <Link to="/me/qr" className="btn-secondary">
              My QR
            </Link>
          )}
        </div>
      ) : (
        !blocked && (
          <div className="mt-3 flex flex-col gap-2 px-4">
            {isBiz && (
              <>
                <div className="flex gap-2">
                  <button className="btn-primary h-12 flex-1 text-base" onClick={() => gate(`order from ${p.name}`, () => nav(`/order/${p.username}`))}>
                    <Icon name="receipt" size={20} />
                    Order
                  </button>
                  {me ? (
                    <MessageButton username={p.username} className="h-12 flex-1 text-base" />
                  ) : (
                    <button className="btn-secondary h-12 flex-1 text-base" onClick={() => gate(`message ${p.name}`, () => undefined)}>
                      <Icon name="chat" size={20} />
                      {t("chat.message")}
                    </button>
                  )}
                </div>
                <Tip id="ordering" />
              </>
            )}
            <div className="flex gap-2">
              <button className="btn-secondary flex-1" onClick={() => gate(`follow ${p.name}`, () => follow.mutate(!following))} disabled={follow.isPending} aria-pressed={following}>
                {following ? "Following" : "Follow"}
              </button>
              {connection ? (
                <Link to={`/wallet/${connection.id}`} className="btn-secondary flex-1">
                  <Icon name="people" size={18} />
                  In network
                </Link>
              ) : (
                <button
                  className={isBiz ? "btn-secondary flex-1" : "btn-primary flex-1"}
                  onClick={() => gate(`save ${p.name}`, () => connect.mutate({ code: p.username, via: "search", shareBack: true }))}
                  disabled={connect.isPending}
                >
                  <Icon name="bookmark" size={18} />
                  {connect.isPending ? "Saving…" : isBiz ? "Save card" : "Request card"}
                </button>
              )}
              {p.contact.whatsapp ? (
                <a href={whatsappLink(p.contact.whatsapp)} target="_blank" rel="noreferrer" className="btn-secondary px-3" aria-label="Message on WhatsApp">
                  <Icon name="chat" size={20} />
                </a>
              ) : (
                p.contact.phone && (
                  <a href={telLink(p.contact.phone)} className="btn-secondary px-3" aria-label="Call">
                    <Icon name="phone" size={20} />
                  </a>
                )
              )}
            </div>
            {me && !isBiz && <MessageButton username={p.username} primary />}
          </div>
        )
      )}
      <div className="px-4">
        <ErrorNote error={connect.error ?? follow.error ?? react.error ?? feel.error ?? block.error} />
      </div>

      {isBiz && (reactions.total > 0 || (!self && !blocked)) && (
        <div className="mt-3 flex items-center gap-2 px-4">
          {reactions.counts.slice(0, 3).map((r) => (
            <span key={r.emoji} className="inline-flex h-9 items-center gap-1 rounded-full bg-fill px-3 text-sm font-semibold">
              <span aria-hidden>{r.emoji}</span>
              {r.n}
              <span className="sr-only">reacted {r.emoji}</span>
            </span>
          ))}
          {reactions.total > 0 && (
            <button className="inline-flex h-9 items-center rounded-full px-2 text-sm font-semibold text-brand" onClick={() => setSheet("reactions")}>
              {extra > 0 ? `+${extra}` : "Who reacted"}
            </button>
          )}
          {!self && !blocked && (
            <button
              className="ml-auto inline-flex h-9 items-center gap-1.5 rounded-full border border-line px-3 text-sm font-semibold"
              onClick={() => gate(`react to ${p.name}`, () => setSheet("react"))}
              aria-label={reactions.mine ? `Your reaction is ${reactions.mine}. Change it` : "React to this page"}
            >
              {reactions.mine ?? <Icon name="heart" size={18} />}
              {reactions.mine ? "Reacted" : "React"}
            </button>
          )}
        </div>
      )}

      {isBiz && !self && !blocked && metInPerson && (
        <div className="mt-4 px-4">
          <FeelingSlider name={p.name} value={myFeeling} onSave={(v) => feel.mutate(v)} saving={feel.isPending} />
        </div>
      )}

      {/* A business's own card design, shown up front so visitors see the card they know. */}
      {isBiz && p.cardImageKey && (
        <div className="mt-5 px-4">
          <BusinessCard profile={{ ...p, ...p.contact }} />
        </div>
      )}
      </div>

      <div className="min-w-0 lg:pt-2">

      {!isBiz && (
        <div className="mt-5 px-4">
          <div className="lg:max-w-[440px]">
            <BusinessCard profile={{ ...p, ...p.contact }} />
          </div>
          {p.hiddenFields.length > 0 && !self && (
            <p className="mt-2 flex items-center gap-1.5 text-xs text-muted">
              <Icon name="lock" size={14} />
              Some details are shared only after {p.name} approves you
            </p>
          )}
          <div className="mt-6 flex items-center justify-between">
            <h2 className="text-lg font-bold">Posts</h2>
            {self && (
              <Link to="/post/new" className="text-sm font-semibold text-brand">
                Share an experience
              </Link>
            )}
          </div>
          <Posts username={p.username} self={self} personal />
          <h2 className="mt-6 text-lg font-bold">Moments</h2>
          <VisitorMoments username={p.username} empty={self ? "Moments you set to Everyone show here." : `${p.name} hasn't shared any moments publicly.`} />
        </div>
      )}

      {isBiz && (
        <>
          <div role="tablist" aria-label={`${p.name} sections`} className="sticky top-[calc(56px+env(safe-area-inset-top))] z-10 mt-5 grid grid-cols-5 border-b border-line bg-white lg:mx-4">
            {TABS.map((t) => (
              <button
                key={t.id}
                role="tab"
                id={`tab-${t.id}`}
                aria-selected={tab === t.id}
                aria-controls="tab-panel"
                className={`h-11 text-sm font-semibold ${tab === t.id ? "border-b-2 border-ink text-ink" : "text-muted"}`}
                onClick={() => setTab(t.id)}
              >
                {t.label}
              </button>
            ))}
          </div>
          <div role="tabpanel" id="tab-panel" aria-labelledby={`tab-${tab}`} className="px-4 pt-3">
            {tab === "posts" && <Posts username={p.username} self={self} />}
            {tab === "reviews" && (
              <Reviews
                username={p.username}
                name={p.name}
                canShare={!self && !blocked && (!me || me.kind === "personal")}
                onShare={() => gate(`share your experience with ${p.name}`, () => nav(`/post/new?tag=${encodeURIComponent(p.username)}`))}
              />
            )}
            {tab === "menu" && (
              <>
                {catalog.length === 0 ? (
                  <p className="pt-1 text-sm text-muted">{self ? "Add what you sell so visitors can see prices and order." : "Nothing listed yet. You can still send an order with what you'd like."}</p>
                ) : (
                  <ul className="grid grid-cols-2 gap-3 lg:grid-cols-3">
                    {catalog.map((i) => (
                      <li key={i.id} className="flex flex-col overflow-hidden rounded-xl border border-line">
                        {i.photoKey ? (
                          <img src={mediaUrl(i.photoKey)} alt="" className="aspect-square w-full bg-fill object-cover" loading="lazy" />
                        ) : (
                          <div className="flex aspect-square items-center justify-center bg-wash text-muted">
                            <Icon name="image" size={28} />
                          </div>
                        )}
                        <div className="flex flex-1 flex-col gap-1 p-2.5">
                          <div className="truncate text-sm font-semibold">{i.name}</div>
                          {i.price !== undefined && <div className="text-sm">{money(i.price, i.currency)}</div>}
                          {!self && !blocked && (
                            <button className="btn-secondary mt-auto h-9 text-xs" onClick={() => gate(`order ${i.name}`, () => nav(`/order/${p.username}?item=${encodeURIComponent(i.id)}`))}>
                              Order
                            </button>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
                {self && (
                  <Link to="/me/menu" className="btn-secondary mt-3 w-full">
                    Edit menu
                  </Link>
                )}
              </>
            )}
            {tab === "visitors" && <VisitorMoments username={p.username} empty="Moments visitors share publicly appear here once approved." />}
            {tab === "about" && (
              <div className="flex flex-col gap-4">
                {p.bio && <p className="whitespace-pre-wrap text-sm">{p.bio}</p>}
                {p.verified && <VerifiedBadge />}
                {!p.cardImageKey && <BusinessCard profile={{ ...p, ...p.contact }} />}
                <dl className="flex flex-col gap-2 text-sm">
                  {p.contact.phone && <Detail label="Phone" value={<a href={telLink(p.contact.phone)} className="text-brand">{p.contact.phone}</a>} />}
                  {p.contact.email && <Detail label="Email" value={<a href={`mailto:${p.contact.email}`} className="text-brand">{p.contact.email}</a>} />}
                  {p.contact.website && (
                    <Detail
                      label="Website"
                      value={
                        <a href={withScheme(p.contact.website)} target="_blank" rel="noopener noreferrer" className="text-brand">
                          {p.contact.website.replace(/^https?:\/\//i, "").replace(/\/$/, "")}
                        </a>
                      }
                    />
                  )}
                  {p.contact.instagram && <Detail label="Instagram" value={p.contact.instagram} />}
                </dl>
                {!self && !blocked && (
                  <>
                    <Tip id="partner" />
                    <button className="btn-secondary w-full" onClick={() => gate(`send ${p.name} a partner request`, () => nav(`/partner/${p.username}`))}>
                      <Icon name="people" size={18} />
                      Partner with {p.name}
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        </>
      )}
      </div>
      </div>

      {sheet === "more" && (
        <Sheet onClose={() => setSheet(null)}>
          {isBiz && !blocked && (
            <SheetButton onClick={() => { setSheet(null); gate(`send ${p.name} a partner request`, () => nav(`/partner/${p.username}`)); }}>
              <Icon name="people" />
              Send a partner request
            </SheetButton>
          )}
          <SheetButton
            onClick={async () => {
              const url = `${location.origin}/u/${p.username}`;
              setSheet(null);
              if (self) prefs.set({ shared: true });
              if (navigator.share) await navigator.share({ title: p.name, url }).catch(() => {});
              else {
                await navigator.clipboard?.writeText(url).catch(() => {});
                toast("Link copied");
              }
            }}
          >
            <Icon name="share" />
            Share
          </SheetButton>
          <SheetButton onClick={() => { setSheet(null); gate(`report ${p.name}`, () => setSheet("report")); }}>
            <Icon name="flag" />
            Report
          </SheetButton>
          <SheetButton danger onClick={() => { setSheet(null); gate(`block ${p.name}`, () => (blocked ? block.mutate(false) : setSheet("block"))); }}>
            <Icon name="block" />
            {blocked ? "Unblock" : `Block ${p.name}`}
          </SheetButton>
        </Sheet>
      )}
      {sheet === "block" && (
        <Sheet title={`Block ${p.name}?`} onClose={() => setSheet(null)}>
          <p className="text-sm text-muted">They won't be able to scan you, order, message you or see your moments, and they aren't told.</p>
          <div className="mt-4 flex flex-col gap-2">
            <button className="btn bg-error text-white" onClick={() => block.mutate(true)} disabled={block.isPending}>
              Block
            </button>
            <button className="btn-secondary" onClick={() => setSheet(null)}>
              Cancel
            </button>
          </div>
        </Sheet>
      )}
      {sheet === "report" && <ReportSheet targetType="profile" targetId={p.id} name={p.name} onClose={() => setSheet(null)} />}
      {sheet === "react" && (
        <Sheet title="React" onClose={() => setSheet(null)}>
          <div className="grid grid-cols-4 gap-2">
            {REACTION_EMOJIS.map((e) => (
              <button
                key={e}
                className={`flex h-16 items-center justify-center rounded-2xl text-3xl ${reactions.mine === e ? "bg-brand-tint ring-2 ring-brand" : "bg-fill"}`}
                aria-pressed={reactions.mine === e}
                aria-label={`React ${e}`}
                onClick={() => react.mutate(reactions.mine === e ? null : e)}
                disabled={react.isPending}
              >
                {e}
              </button>
            ))}
          </div>
          {reactions.mine && (
            <button className="btn-secondary mt-3 w-full" onClick={() => react.mutate(null)}>
              Remove my reaction
            </button>
          )}
        </Sheet>
      )}
      {sheet === "reactions" && <ReactionList username={p.username} onClose={() => setSheet(null)} />}
    </div>
  );
}

function Detail({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex gap-3">
      <dt className="w-20 shrink-0 text-muted">{label}</dt>
      <dd className="min-w-0 break-words">{value}</dd>
    </div>
  );
}

/** What people say about this business: their Everyone posts that tag it, with proof where the app saw a visit or an order. */
function Reviews({ username, name, canShare, onShare }: { username: string; name: string; canShare: boolean; onShare: () => void }) {
  const q = useQuery({ queryKey: ["posts", "about", username], queryFn: () => api<{ posts: Post[] }>(`/posts/about/${encodeURIComponent(username)}`) });
  const share = canShare && (
    <button className="btn-secondary w-full" onClick={onShare}>
      <Icon name="edit" size={18} />
      Share your experience
    </button>
  );
  if (q.isPending) return <Spinner />;
  if (q.error) return <ErrorNote error={q.error} />;
  if (!q.data.posts.length)
    return (
      <div className="flex flex-col gap-3">
        <p className="pt-1 text-sm text-muted">No one has posted about {name} yet. Posts that tag them and are set to Everyone show here.</p>
        {share}
      </div>
    );
  return (
    <div className="flex flex-col gap-3">
      {share}
      <div className="-mx-4 flex flex-col lg:mx-0">
        {q.data.posts.map((p) => (
          <PostCard key={p.id} post={p} />
        ))}
      </div>
    </div>
  );
}

function VisitorMoments({ username, empty }: { username: string; empty: string }) {
  const q = useQuery({ queryKey: ["visitors", username], queryFn: () => api<{ moments: SharedMoment[] }>(`/profiles/${encodeURIComponent(username)}/moments`) });
  if (q.isPending) return <Spinner />;
  if (q.error) return <ErrorNote error={q.error} />;
  if (!q.data.moments.length) return <p className="py-4 text-sm text-muted">{empty}</p>;
  return (
    <div className="flex flex-col gap-3 pt-2">
      {q.data.moments.map((m) => (
        <SharedMomentCard key={m.id} moment={m} />
      ))}
    </div>
  );
}

type Mini = Pick<Profile, "id" | "username" | "name" | "kind" | "logoKey">;

function ReactionList({ username, onClose }: { username: string; onClose: () => void }) {
  const q = useQuery({
    queryKey: ["reactions", username],
    queryFn: () => api<{ summary: ReactionSummary; people: { emoji: string; profile: Mini }[] }>(`/reactions/${encodeURIComponent(username)}`),
  });
  return (
    <Sheet title="Reactions" onClose={onClose}>
      {q.isPending ? (
        <Spinner />
      ) : q.error ? (
        <ErrorNote error={q.error} />
      ) : (
        <>
          <div className="flex flex-wrap gap-2 pb-3">
            {q.data.summary.counts.map((r) => (
              <span key={r.emoji} className="inline-flex h-8 items-center gap-1 rounded-full bg-fill px-3 text-sm font-semibold">
                {r.emoji} {r.n}
              </span>
            ))}
          </div>
          <ul className="flex flex-col">
            {q.data.people.map((r) => (
              <li key={r.profile.id}>
                <Link to={`/p/${r.profile.username}`} className="flex min-h-12 items-center gap-3" onClick={onClose}>
                  <ProfileAvatar profile={r.profile} name={r.profile.name} size={36} />
                  <span className="flex-1 truncate font-semibold">{r.profile.name}</span>
                  <span className="text-xl" aria-label={`reacted ${r.emoji}`}>
                    {r.emoji}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </Sheet>
  );
}
