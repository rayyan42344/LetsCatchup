import { displayName, type IncomingRequest, type PublicProfile, type WalletEntry } from "@lcu/shared/core";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router";
import { momentSummary, ProfileAvatar } from "../components/contact";
import { Icon } from "../components/Icon";
import { TopBar } from "../components/ui";
import { api } from "../lib/api";
import { timeAgo } from "../lib/format";
import { useSession } from "../lib/session";
import { BusinessRow } from "./Explore";

function Logo() {
  return (
    <img src="/brand/lockup-light.svg" alt="LetsCatchup" className="block h-[26px] w-auto" />
  );
}

export default function Home() {
  const { profile } = useSession();
  const recent = useQuery({ queryKey: ["wallet", "all", ""], queryFn: () => api<{ entries: WalletEntry[] }>("/connections?filter=all&q=") });
  const followup = useQuery({ queryKey: ["wallet", "followup", ""], queryFn: () => api<{ entries: WalletEntry[] }>("/connections?filter=followup&q=") });
  const requests = useQuery({ queryKey: ["requests"], queryFn: () => api<{ requests: IncomingRequest[] }>("/connections/requests") });
  const fresh = useQuery({ queryKey: ["search", ""], queryFn: () => api<{ results: PublicProfile[] }>("/search?q=") });

  const entries = recent.data?.entries ?? [];
  const follow = followup.data?.entries ?? [];
  const n = requests.data?.requests.length ?? 0;
  const others = (fresh.data?.results ?? []).filter((p) => p.id !== profile?.id).slice(0, 5);

  return (
    <div className="pb-6">
      <TopBar
        title={<Logo />}
        right={
          <Link to="/requests" className="icon-btn relative" aria-label={n ? `Card requests, ${n} new` : "Card requests"}>
            <Icon name="bell" />
            {n > 0 && <span className="absolute right-2.5 top-2.5 size-2.5 rounded-full border-2 border-white bg-love" />}
          </Link>
        }
      />

      <div className="grid grid-cols-2 gap-2.5 px-4 pt-2">
        <Link to="/scan" className="flex flex-col gap-3 rounded-2xl bg-brand p-4 text-white">
          <Icon name="scan" size={28} />
          <span>
            <b className="block">Scan a card</b>
            <span className="text-sm opacity-90">Save it with a moment</span>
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
          <ul className="-mx-0 mt-2 flex gap-3 overflow-x-auto px-4 pb-1">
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
          </ul>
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
          <p className="px-4 pt-1 text-sm text-muted">Cards you scan at shops, stalls and events show up here.</p>
        ) : (
          <ul className="mt-2 flex gap-4 overflow-x-auto px-4 pb-1">
            {entries.slice(0, 12).map((e) => (
              <li key={e.id} className="w-[72px] shrink-0">
                <Link to={`/wallet/${e.id}`} className="flex flex-col items-center gap-1 text-center">
                  <ProfileAvatar profile={e.profile} name={displayName(e)} size={64} />
                  <span className="w-full truncate text-xs">{displayName(e)}</span>
                  <span className="text-[11px] text-muted">{timeAgo(e.metAt)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {others.length > 0 && (
        <section className="mt-6" aria-labelledby="new-h">
          <div className="flex items-center justify-between px-4">
            <h2 id="new-h" className="text-lg font-bold">
              New businesses
            </h2>
            <Link to="/explore" className="text-sm font-semibold text-brand">
              Explore
            </Link>
          </div>
          <ul className="mt-1">
            {others.map((p) => (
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
