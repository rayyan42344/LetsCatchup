import type { Post, PublicProfile } from "@lcu/shared";
import { useQuery } from "@tanstack/react-query";
import { useDeferredValue, useState } from "react";
import { Link, useParams } from "react-router";
import { BusinessRow } from "../components/ProfileSearch";
import { Icon } from "../components/Icon";
import { PostCard } from "../components/PostCard";
import { Empty, ErrorNote, Spinner, TopBar } from "../components/ui";
import { api } from "../lib/api";
import { useSession } from "../lib/session";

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
}
export { BusinessRow };
export const eventPath = (e: Pick<EventInfo, "slug" | "name">) => `/events/${encodeURIComponent(e.slug ?? e.name)}`;

/** Find people by name or username, and businesses by name, category or the event they are at. */
export default function Explore() {
  const { user } = useSession();
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("");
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
            aria-label="Search people and businesses"
            className="h-10 flex-1 bg-transparent focus:outline-none"
          />
        </label>
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4" role="group" aria-label="Categories">
          {chips.map((t) => (
            <button key={t} className="chip shrink-0" aria-pressed={category.toLowerCase() === t.toLowerCase()} onClick={() => setCategory((v) => (v.toLowerCase() === t.toLowerCase() ? "" : t))}>
              {t}
            </button>
          ))}
        </div>
      </div>

      {browsing && (events.data?.events.length ?? 0) > 0 && (
        <section aria-labelledby="ev-h" className="pt-2">
          <h2 id="ev-h" className="px-4 pb-2 text-sm font-semibold text-muted">
            Events
          </h2>
          <ul className="flex gap-3 overflow-x-auto px-4 pb-1">
            {events.data!.events.map((e) => (
              <li key={e.name} className="w-64 shrink-0">
                <Link to={eventPath(e)} className="flex h-full flex-col gap-1 rounded-2xl bg-moment-tint p-4 text-moment-ink">
                  <Icon name="calendar" />
                  <b className="mt-1 text-base text-ink">{e.name}</b>
                  {(e.dates || e.place) && <span className="text-sm">{[e.dates, e.place].filter(Boolean).join(" · ")}</span>}
                  <span className="text-xs font-semibold">{[e.live ? "On now" : e.ended ? "Ended" : "", e.sellers ? `${e.sellers} on LetsCatchup` : e.ended ? "" : "Businesses joining"].filter(Boolean).join(" · ")}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <h2 className="px-4 pb-1 pt-4 text-sm font-semibold text-muted">{browsing ? "New on LetsCatchup" : "Results"}</h2>
      {res.isPending ? (
        <Spinner />
      ) : res.error ? (
        <div className="p-4">
          <ErrorNote error={res.error} />
        </div>
      ) : results.length === 0 ? (
        browsing ? (
          <p className="px-4 pb-2 text-sm text-muted">No businesses yet. Add one from your profile tab.</p>
        ) : (
          <Empty icon="search" title="Nothing found" text="Try their exact username, a shorter word or another category." />
        )
      ) : (
        <ul>
          {results.map((p) => (
            <li key={p.id}>
              <BusinessRow p={p} />
            </li>
          ))}
        </ul>
      )}

      {browsing && <PublicPosts />}
    </div>
  );
}

/** Posts people and businesses shared with everyone, so a new account has something to read. */
function PublicPosts() {
  const q = useQuery({ queryKey: ["posts", "public"], queryFn: () => api<{ posts: Post[] }>("/posts/public") });
  return (
    <section aria-labelledby="pp-h" className="pt-4">
      <h2 id="pp-h" className="px-4 pb-1 text-sm font-semibold text-muted">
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
        <div className="flex flex-col">
          {q.data.posts.map((p) => (
            <PostCard key={p.id} post={p} />
          ))}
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
