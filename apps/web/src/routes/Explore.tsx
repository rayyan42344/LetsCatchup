import type { PublicProfile } from "@lcu/shared";
import { useQuery } from "@tanstack/react-query";
import { useDeferredValue, useState } from "react";
import { Link } from "react-router";
import { ProfileAvatar } from "../components/contact";
import { Icon } from "../components/Icon";
import { Empty, ErrorNote, Spinner, TopBar } from "../components/ui";
import { api } from "../lib/api";

const TOPICS = ["Food", "Crafts", "Fashion", "Beauty", "Services", "Retail"];

export function BusinessRow({ p }: { p: PublicProfile }) {
  const where = [p.stall, p.eventName].filter(Boolean).join(" · ");
  return (
    <Link to={`/p/${p.username}`} className="flex items-center gap-3 px-4 py-2.5 active:bg-wash">
      <ProfileAvatar profile={p} name={p.name} size={52} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1">
          <span className="truncate font-semibold">{p.name}</span>
          {p.verified && <Icon name="verified" size={16} className="shrink-0 text-brand" label="Verified" />}
        </div>
        <div className="truncate text-sm text-muted">{[p.category, where].filter(Boolean).join(" · ") || `@${p.username}`}</div>
      </div>
      <Icon name="right" size={20} className="text-muted" />
    </Link>
  );
}

/** Find local businesses by name, what they sell, or the event they are at. */
export default function Explore() {
  const [q, setQ] = useState("");
  const query = useDeferredValue(q.trim());
  const res = useQuery({
    queryKey: ["search", query],
    queryFn: () => api<{ results: PublicProfile[] }>(`/search?q=${encodeURIComponent(query)}`),
    placeholderData: (prev) => prev,
  });
  const results = res.data?.results ?? [];

  return (
    <div>
      <TopBar title="Explore" large />
      <div className="flex flex-col gap-2.5 px-4 pb-2">
        <label className="flex h-11 items-center gap-2.5 rounded-xl bg-fill px-3.5">
          <Icon name="search" size={20} className="text-muted" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Businesses, products, events"
            aria-label="Search businesses"
            className="h-10 flex-1 bg-transparent focus:outline-none"
          />
        </label>
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4">
          {TOPICS.map((t) => (
            <button key={t} className="chip" aria-pressed={q.toLowerCase() === t.toLowerCase()} onClick={() => setQ((v) => (v.toLowerCase() === t.toLowerCase() ? "" : t))}>
              {t}
            </button>
          ))}
        </div>
      </div>
      <h2 className="px-4 pb-1 pt-3 text-sm font-semibold text-muted">{query ? "Results" : "New on LetsCatchup"}</h2>
      {res.isPending ? (
        <Spinner />
      ) : res.error ? (
        <div className="p-4">
          <ErrorNote error={res.error} />
        </div>
      ) : results.length === 0 ? (
        <Empty icon="store" title={query ? "No businesses found" : "No businesses yet"} text={query ? "Try a shorter word or a category." : "Be the first: add a business profile from your profile tab."} />
      ) : (
        <ul>
          {results.map((p) => (
            <li key={p.id}>
              <BusinessRow p={p} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
