import type { PublicProfile } from "@lcu/shared";
import { useQuery } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router";
import { ProfileAvatar } from "../components/contact";
import { Icon } from "../components/Icon";
import { MessageIcon } from "../components/chat";
import { Empty, ErrorNote, Spinner, TopBar } from "../components/ui";
import { api } from "../lib/api";

type Mini = Pick<PublicProfile, "id" | "username" | "name" | "kind" | "logoKey">;

export const useFollows = () =>
  useQuery({ queryKey: ["follows"], queryFn: () => api<{ followers: Mini[]; following: Mini[] }>("/follows"), staleTime: 15_000 });

/** Who follows you and who you follow. */
export default function Follows() {
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") === "following" ? "following" : "followers";
  const q = useFollows();
  const list = q.data?.[tab] ?? [];
  return (
    <div className="pb-8">
      <TopBar back="/me" title={tab === "followers" ? "Followers" : "Following"} />
      <div role="tablist" aria-label="Lists" className="flex gap-2 px-4 pb-2">
        {(["followers", "following"] as const).map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} className="chip" onClick={() => setParams(t === "followers" ? {} : { tab: t }, { replace: true })}>
            {t === "followers" ? "Followers" : "Following"}
            {q.data ? ` ${q.data[t].length}` : ""}
          </button>
        ))}
      </div>
      {q.isPending ? (
        <Spinner />
      ) : q.error ? (
        <div className="p-4">
          <ErrorNote error={q.error} />
        </div>
      ) : list.length === 0 ? (
        <Empty
          icon="people"
          title={tab === "followers" ? "No followers yet" : "Not following anyone yet"}
          text={tab === "followers" ? "When someone follows you, they show here." : "Find people and businesses in Explore and tap Follow."}
          action={
            tab === "following" && (
              <Link to="/explore" className="btn-primary mt-2">
                Go to Explore
              </Link>
            )
          }
        />
      ) : (
        <ul>
          {list.map((p) => (
            <li key={p.id} className="flex items-center gap-2 pe-4">
              <Link to={`/p/${p.username}`} className="flex min-w-0 flex-1 items-center gap-3 px-4 py-2.5 active:bg-wash">
                <ProfileAvatar profile={p} name={p.name} size={48} />
                <div className="min-w-0 flex-1">
                  <div className="truncate font-semibold">{p.name}</div>
                  <div className="truncate text-sm text-muted">@{p.username}</div>
                </div>
                <Icon name="right" size={20} className="text-muted" />
              </Link>
              <MessageIcon username={p.username} name={p.name} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
