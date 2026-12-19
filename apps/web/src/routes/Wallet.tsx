import type { IncomingRequest, WalletEntry } from "@lcu/shared";
import { useQuery } from "@tanstack/react-query";
import { useDeferredValue, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { WalletRow } from "../components/contact";
import { ScrollRow } from "../components/ScrollRow";
import { Icon } from "../components/Icon";
import { Tip } from "../components/Tip";
import { Empty, ErrorNote, Spinner, TopBar } from "../components/ui";
import { api } from "../lib/api";
import { BusinessRow, useProfileSearch } from "../components/ProfileSearch";

const FILTERS = [
  ["all", "All"],
  ["businesses", "Businesses"],
  ["people", "People"],
  ["followup", "Follow up"],
] as const;

/** Every card you saved, searchable by name, place, product or note. */
export default function Wallet() {
  const [params, setParams] = useSearchParams();
  const filter = params.get("filter") ?? "all";
  const [q, setQ] = useState("");
  const query = useDeferredValue(q.trim());

  const list = useQuery({
    queryKey: ["wallet", filter, query],
    queryFn: () => api<{ entries: WalletEntry[] }>(`/connections?filter=${filter}&q=${encodeURIComponent(query)}`),
    placeholderData: (prev) => prev,
  });
  const requests = useQuery({ queryKey: ["requests"], queryFn: () => api<{ requests: IncomingRequest[] }>("/connections/requests") });
  const pending = requests.data?.requests.length ?? 0;
  const entries = list.data?.entries ?? [];
  const others = useProfileSearch(query);
  const saved = new Set(entries.map((e) => e.profile?.id).filter(Boolean));
  const more = query.replace(/^@/, "").length >= 2 ? (others.data?.results ?? []).filter((p) => !saved.has(p.id)) : [];

  return (
    <div>
      <TopBar
        title="Network"
        large
        right={
          <Link to="/paper" className="icon-btn" aria-label="Add a paper card">
            <Icon name="plus" />
          </Link>
        }
      />
      <div className="sticky top-[calc(56px+env(safe-area-inset-top))] z-10 flex flex-col gap-2.5 bg-white px-4 pb-2.5">
        <Tip id="wallet" />
        <label className="flex h-11 items-center gap-2.5 rounded-xl bg-fill px-3.5">
          <Icon name="search" size={20} className="text-muted" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search people, places, moments"
            aria-label="Search your network"
            className="h-10 flex-1 bg-transparent focus:outline-none"
          />
        </label>
        <ScrollRow role="tablist" aria-label="Filter" className="-mx-4 flex gap-2 scroll-row px-4 lg:mx-0 lg:flex-wrap lg:px-0">
          {FILTERS.map(([key, label]) => (
            <button
              key={key}
              role="tab"
              aria-selected={filter === key}
              className="chip shrink-0"
              onClick={() => setParams(key === "all" ? {} : { filter: key }, { replace: true })}
            >
              {label}
            </button>
          ))}
        </ScrollRow>
      </div>

      {pending > 0 && (
        <Link to="/requests" className="mx-4 mb-2 flex items-center gap-3 rounded-2xl border border-line p-3.5">
          <span className="relative flex size-10 items-center justify-center rounded-full bg-fill">
            <Icon name="people" size={20} />
            <span className="absolute -right-0.5 -top-0.5 size-3 rounded-full border-2 border-white bg-love" />
          </span>
          <span className="flex-1">
            <b className="block text-sm">Card requests</b>
            <span className="text-sm text-muted">
              {pending} {pending === 1 ? "person wants" : "people want"} your details
            </span>
          </span>
          <Icon name="right" size={20} className="text-muted" />
        </Link>
      )}

      {list.isPending ? (
        <Spinner />
      ) : list.error ? (
        <div className="p-4">
          <ErrorNote error={list.error} />
        </div>
      ) : entries.length === 0 ? (
        query || filter !== "all" ? (
          more.length ? null : <Empty icon="search" title="Nothing found" text="Try another word, or a different filter." />
        ) : (
          <Empty
            icon="wallet"
            title="Your wallet is empty"
            text="Scan someone's QR when you meet. Their card and your notes land here."
            action={
              <Link to="/scan" className="btn btn-primary mt-3">
                Scan a card
              </Link>
            }
          />
        )
      ) : (
        <>
          <p className="px-4 pb-1 pt-1 text-xs font-semibold text-muted">
            {entries.length} {entries.length === 1 ? "card" : "cards"}
          </p>
          <ul className="divide-y divide-line">
            {entries.map((e) => (
              <li key={e.id}>
                <WalletRow entry={e} />
              </li>
            ))}
          </ul>
        </>
      )}

      {more.length > 0 && (
        <section aria-labelledby="more-h" className="pt-3">
          <h2 id="more-h" className="px-4 pb-1 text-xs font-semibold text-muted">
            On LetsCatchup
          </h2>
          <ul>
            {more.slice(0, 20).map((p) => (
              <li key={p.id}>
                <BusinessRow p={p} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
