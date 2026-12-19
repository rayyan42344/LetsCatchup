import type { Post, PublicProfile } from "@lcu/shared";
import { useQuery } from "@tanstack/react-query";
import { useDeferredValue, useState } from "react";
import { Link, useParams } from "react-router";
import { BusinessRow } from "../components/ProfileSearch";
import { Icon } from "../components/Icon";
import { PostGrid } from "../components/PostGrid";
import { ScrollRow } from "../components/ScrollRow";
import { Avatar, Empty, ErrorNote, Spinner, TopBar } from "../components/ui";
import { api, mediaUrl } from "../lib/api";
import { eventDay, eventShortDates, eventStatus, pickEvents, type EventStatus } from "../lib/events";
import { useSession } from "../lib/session";
import { useWide } from "../lib/wide";

const TOPICS = ["Food", "Crafts", "Fashion", "Beauty", "Services", "Retail"];

export interface EventInfo {
  slug?: string;
  name: string;
  dates?: string;
  place?: string;
  about?: string;
  sellers: number;
  live?: boolean;
  ended?: boolean;
  start?: string;
  end?: string;
}
export { BusinessRow };
export const eventPath = (e: Pick<EventInfo, "slug" | "name">) => `/events/${encodeURIComponent(e.slug ?? e.name)}`;

/** Find people by name or username, and businesses by name, category or the event they are at. */
export default function Explore() {
  const { user } = useSession();
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("");
  const [allNew, setAllNew] = useState(false);
  const [allEvents, setAllEvents] = useState(false);
  const wide = useWide();
  const query = useDeferredValue(q.trim());
  const res = useQuery({
    queryKey: ["search", query, category],
    queryFn: () => api<{ results: PublicProfile[] }>(`/search?q=${encodeURIComponent(query)}&category=${encodeURIComponent(category)}`),
    placeholderData: (prev) => prev,
  });
  const cats = useQuery({ queryKey: ["categories"], queryFn: () => api<{ categories: { category: string; n: number }[] }>("/categories"), staleTime: 300_000 });
  const events = useQuery({ queryKey: ["events"], queryFn: () => api<{ events: EventInfo[] }>("/events"), staleTime: 300_000 });
  const chips = cats.data?.categories.length ? cats.data.categories.map((c) => c.category) : TOPICS;
  const results = res.data?.results ?? [];
  const browsing = !query && !category;
  const term = query.replace(/^@/, "").toLowerCase();
  const posts = useQuery({
    queryKey: ["posts", "public", term],
    queryFn: () => api<{ posts: Post[] }>(`/posts/public?q=${encodeURIComponent(term)}`),
    enabled: term.length >= 2,
    placeholderData: (prev) => prev,
  });
  const people = results.filter((p) => p.kind === "personal");
  const businesses = results.filter((p) => p.kind !== "personal");
  const foundEvents = term
    ? (events.data?.events ?? []).filter((e) => [e.name, e.place, e.about, e.dates].some((v) => v?.toLowerCase().includes(term)))
    : [];
  const foundPosts = term.length >= 2 ? (posts.data?.posts ?? []) : [];
  const nothing = !res.isPending && !posts.isFetching && results.length + foundEvents.length + foundPosts.length === 0;

  return (
    <div className="pb-6">
      <TopBar title="Explore" large right={!user ? <Link to="/signin?next=/home" className="px-3 text-sm font-semibold text-brand">Sign in</Link> : undefined} />
      <div className="flex flex-col gap-2.5 px-4 pb-2">
        <label className="flex h-11 items-center gap-2.5 rounded-xl bg-fill px-3.5">
          <Icon name="search" size={20} className="text-muted" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="People, businesses, products, events"
            aria-label="Search people, businesses, events and posts"
            className="h-10 flex-1 bg-transparent focus:outline-none"
          />
        </label>
        <ScrollRow className="-mx-4 flex gap-2 scroll-row px-4 lg:mx-0 lg:flex-wrap lg:px-0" role="group" aria-label="Categories">
          {chips.map((t) => (
            <button key={t} className="chip shrink-0" aria-pressed={category.toLowerCase() === t.toLowerCase()} onClick={() => setCategory((v) => (v.toLowerCase() === t.toLowerCase() ? "" : t))}>
              {t}
            </button>
          ))}
        </ScrollRow>
      </div>

      {browsing && wide && (events.data?.events.length ?? 0) > 0 && (
        <EventsWide all={events.data!.events} expanded={allEvents} onToggle={() => setAllEvents((v) => !v)} />
      )}

      {browsing && !wide && (events.data?.events.length ?? 0) > 0 && (
        <section aria-labelledby="ev-h" className="pt-2">
          <h2 id="ev-h" className="px-4 pb-2 text-sm font-semibold text-muted">
            Events
          </h2>
          <ScrollRow as="ul" className="scroll-row flex gap-3 px-4 pb-1 lg:grid lg:grid-cols-3">
            {events.data!.events.map((e) => (
              <li key={e.name} className="w-64 shrink-0 lg:w-auto">
                <Link to={eventPath(e)} className="flex h-full flex-col gap-1 rounded-2xl bg-moment-tint p-4 text-moment-ink">
                  <Icon name="calendar" />
                  <b className="mt-1 text-base text-ink">{e.name}</b>
                  {(e.dates || e.place) && <span className="text-sm">{[e.dates, e.place].filter(Boolean).join(" · ")}</span>}
                  <span className="text-xs font-semibold">{[e.live ? "On now" : e.ended ? "Ended" : "", e.sellers ? `${e.sellers} on LetsCatchup` : e.ended ? "" : "Businesses joining"].filter(Boolean).join(" · ")}</span>
                </Link>
              </li>
            ))}
          </ScrollRow>
        </section>
      )}

      {browsing ? (
        <>
          <div className="flex items-center justify-between px-4 pb-1 pt-4">
            <h2 className={`text-sm font-semibold text-muted ${LAPTOP_HEADING}`}>New on LetsCatchup</h2>
            {results.length > 0 && (
              <button className="flex items-center gap-0.5 text-sm font-semibold text-brand" aria-expanded={allNew} onClick={() => setAllNew((v) => !v)}>
                {allNew ? "Show less" : "See all"}
                <Icon name={allNew ? "down" : "right"} size={16} />
              </button>
            )}
          </div>
          {res.isPending ? (
            <Spinner />
          ) : res.error ? (
            <div className="p-4">
              <ErrorNote error={res.error} />
            </div>
          ) : results.length === 0 ? (
            <p className="px-4 pb-2 text-sm text-muted">No businesses yet. Add one from your profile tab.</p>
          ) : allNew ? (
            <ProfileList list={results} />
          ) : (
            <ProfileStrip list={results} onMore={() => setAllNew(true)} />
          )}
        </>
      ) : res.error ? (
        <div className="p-4">
          <ErrorNote error={res.error} />
        </div>
      ) : res.isPending && !foundEvents.length ? (
        <Spinner />
      ) : nothing ? (
        <Empty icon="search" title="Nothing found" text="Try a shorter word, a username or another category." />
      ) : (
        <>
          {people.length > 0 && <ResultSection title="People"><ProfileList list={people} /></ResultSection>}
          {foundEvents.length > 0 && (
            <ResultSection title="Events">
              <ul>
                {foundEvents.map((e) => (
                  <li key={e.name}>
                    <Link to={eventPath(e)} className="flex items-center gap-3 px-4 py-2.5 active:bg-wash">
                      <span className="grid size-[52px] shrink-0 place-items-center rounded-full bg-moment-tint text-moment-ink">
                        <Icon name="calendar" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-semibold">{e.name}</div>
                        <div className="truncate text-sm text-muted">{[e.live ? "On now" : e.ended ? "Ended" : "", e.dates, e.place].filter(Boolean).join(" · ")}</div>
                      </div>
                      <Icon name="right" size={20} className="text-muted" />
                    </Link>
                  </li>
                ))}
              </ul>
            </ResultSection>
          )}
          {foundPosts.length > 0 && (
            <ResultSection title="Posts">
              <div className="lg:px-4">
                <PostGrid posts={foundPosts} wide />
              </div>
            </ResultSection>
          )}
          {businesses.length > 0 && <ResultSection title="Businesses"><ProfileList list={businesses} /></ResultSection>}
        </>
      )}

      {browsing && <PublicPosts />}
    </div>
  );
}

/** Section titles read as headings on a laptop; phones keep the small grey label. */
const LAPTOP_HEADING = "lg:text-[17px] lg:font-bold lg:text-ink";

const BADGE: Record<EventStatus, { label: string; cls: string }> = {
  live: { label: "On now", cls: "bg-moment-tint text-moment-ink" },
  soon: { label: "Upcoming", cls: "bg-brand-tint text-brand-ink" },
  ended: { label: "Ended", cls: "bg-fill text-muted" },
};

/** Laptop events: a few compact cards, on now and coming up first, the rest under See all. */
function EventsWide({ all, expanded, onToggle }: { all: EventInfo[]; expanded: boolean; onToggle: () => void }) {
  const shown = pickEvents(all, expanded);
  const more = expanded || shown.length < all.length;
  return (
    <section aria-labelledby="ev-h" className="pt-3">
      <div className="flex items-center justify-between px-4 pb-2">
        <h2 id="ev-h" className={`text-sm font-semibold text-muted ${LAPTOP_HEADING}`}>
          Events
        </h2>
        {more && (
          <button className="flex items-center gap-0.5 text-sm font-semibold text-brand" aria-expanded={expanded} onClick={onToggle}>
            {expanded ? "Show less" : `See all ${all.length}`}
            <Icon name={expanded ? "down" : "right"} size={16} />
          </button>
        )}
      </div>
      <ul className="grid grid-cols-2 gap-3 px-4">
        {shown.map((e) => (
          <li key={e.name}>
            <EventCard e={e} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function EventCard({ e }: { e: EventInfo }) {
  const d = eventDay(e);
  const status = eventStatus(e);
  const where = [eventShortDates(e), e.place].filter(Boolean).join(" · ");
  const sellers = e.sellers ? `${e.sellers} on LetsCatchup` : e.ended ? "" : "Businesses joining";
  return (
    <Link
      to={eventPath(e)}
      className={`flex h-full items-center gap-3 rounded-2xl border border-line bg-white p-3 transition-colors hover:border-muted/50 hover:bg-wash ${e.ended ? "opacity-60" : ""}`}
    >
      <span className="flex size-14 shrink-0 flex-col items-center justify-center rounded-xl bg-moment-tint text-moment-ink" aria-hidden>
        {d.month ? (
          <>
            <span className="text-[11px] font-semibold uppercase leading-none tracking-wide">{d.month}</span>
            {d.day && <span className="mt-1 text-xl font-bold leading-none">{d.day}</span>}
          </>
        ) : (
          <Icon name="calendar" />
        )}
      </span>
      <span className="min-w-0 flex-1">
        <b className="block truncate text-[15px] text-ink">{e.name}</b>
        {where && <span className="block truncate text-[13px] text-muted">{where}</span>}
        {(status || sellers) && (
          <span className="mt-1 flex items-center gap-2 text-xs text-muted">
            {status && <span className={`rounded-full px-2 py-0.5 font-semibold ${BADGE[status].cls}`}>{BADGE[status].label}</span>}
            {sellers && <span className="truncate">{sellers}</span>}
          </span>
        )}
      </span>
      <Icon name="right" size={18} className="shrink-0 text-muted" />
    </Link>
  );
}

function ResultSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="pt-4">
      <h2 className={`px-4 pb-1 text-sm font-semibold text-muted ${LAPTOP_HEADING}`}>{title}</h2>
      {children}
    </section>
  );
}

/** Story-style row: round pictures with the name under each, swiped sideways. */
function ProfileStrip({ list, onMore }: { list: PublicProfile[]; onMore: () => void }) {
  return (
    <ScrollRow as="ul" className="scroll-row flex gap-3 px-4 pb-1 pt-1 lg:gap-5" aria-label="New on LetsCatchup">
      {list.map((p) => (
        <li key={p.id} className="w-[76px] shrink-0 lg:w-[92px]">
          <Link to={`/p/${p.username}`} className="flex flex-col items-center gap-1.5 text-center">
            <span className="rounded-full bg-gradient-to-tr from-brand to-moment p-[2.5px]">
              <span className="block rounded-full bg-white p-[2px]">
                {p.logoKey ? (
                  <img src={mediaUrl(p.logoKey)} alt="" className="size-[62px] rounded-full object-cover" />
                ) : (
                  <Avatar name={p.name} size={62} color={p.cardColor} />
                )}
              </span>
            </span>
            <span className="w-full truncate text-xs font-medium">{p.name}</span>
          </Link>
        </li>
      ))}
      <li className="w-[76px] shrink-0 lg:w-[92px]">
        <button onClick={onMore} className="flex w-full flex-col items-center gap-1.5 text-center">
          <span className="grid size-[71px] place-items-center rounded-full bg-fill text-brand">
            <Icon name="right" size={26} />
          </span>
          <span className="text-xs font-semibold text-brand">See all</span>
        </button>
      </li>
    </ScrollRow>
  );
}

function ProfileList({ list }: { list: PublicProfile[] }) {
  return (
    <ul className="lg:grid lg:grid-cols-2 lg:gap-x-4">
      {list.map((p) => (
        <li key={p.id}>
          <BusinessRow p={p} />
        </li>
      ))}
    </ul>
  );
}

/** Posts people and businesses shared with everyone, so a new account has something to read. */
function PublicPosts() {
  const q = useQuery({ queryKey: ["posts", "public"], queryFn: () => api<{ posts: Post[] }>("/posts/public") });
  return (
    <section aria-labelledby="pp-h" className="pt-4">
      <h2 id="pp-h" className={`px-4 pb-1 text-sm font-semibold text-muted ${LAPTOP_HEADING} lg:pb-2`}>
        Latest posts
      </h2>
      {q.isPending ? (
        <Spinner />
      ) : q.error ? (
        <div className="p-4">
          <ErrorNote error={q.error} />
        </div>
      ) : q.data.posts.length === 0 ? (
        <p className="px-4 text-sm text-muted">Posts shared with everyone show here.</p>
      ) : (
        <div className="lg:px-4">
          <PostGrid posts={q.data.posts} wide />
        </div>
      )}
    </section>
  );
}

/** One event: what it is and every seller there, by stall. */
export function EventPage() {
  const name = useParams().name ?? "";
  const q = useQuery({ queryKey: ["event", name], queryFn: () => api<{ event: Omit<EventInfo, "sellers">; sellers: PublicProfile[] }>(`/events/${encodeURIComponent(name)}`) });
  return (
    <div className="pb-8">
      <TopBar back title={q.data?.event.name ?? "Event"} />
      {q.isPending ? (
        <Spinner />
      ) : q.error ? (
        <div className="p-4">
          <ErrorNote error={q.error} />
        </div>
      ) : (
        <>
          <div className="mx-4 flex flex-col gap-1 rounded-2xl bg-moment-tint p-4 text-moment-ink">
            <h2 className="text-xl font-bold text-ink">{q.data.event.name}</h2>
            {(q.data.event.dates || q.data.event.place) && <p className="text-sm">{[q.data.event.dates, q.data.event.place].filter(Boolean).join(" · ")}</p>}
            {q.data.event.about && <p className="pt-1 text-sm text-ink">{q.data.event.about}</p>}
          </div>
          <h3 className="px-4 pb-1 pt-4 text-sm font-semibold text-muted">
            {q.data.sellers.length} {q.data.sellers.length === 1 ? "business" : "businesses"}
          </h3>
          {q.data.sellers.length === 0 ? (
            <p className="px-4 text-sm text-muted">Businesses show here once they add this event to their page.</p>
          ) : (
            <ul>
              {q.data.sellers.map((p) => (
                <li key={p.id}>
                  <BusinessRow p={p} />
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
