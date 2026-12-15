import type { PublicProfile } from "@lcu/shared";
import { useQuery } from "@tanstack/react-query";
import { useDeferredValue } from "react";
import { Link } from "react-router";
import { api } from "../lib/api";
import { ProfileAvatar } from "./contact";
import { Icon } from "./Icon";

/** One person or business in a list: tap to open their page. */
export function BusinessRow({ p, dark }: { p: PublicProfile; dark?: boolean }) {
  const where = [p.stall, p.eventName].filter(Boolean).join(" · ");
  const sub = p.kind === "personal" ? `@${p.username}` : [p.category, where].filter(Boolean).join(" · ") || `@${p.username}`;
  return (
    <Link to={`/p/${p.username}`} className={`flex items-center gap-3 px-4 py-2.5 ${dark ? "active:bg-white/10" : "active:bg-wash"}`}>
      <ProfileAvatar profile={p} name={p.name} size={dark ? 44 : 52} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1">
          <span className="truncate font-semibold">{p.name}</span>
          {p.verified && <Icon name="verified" size={16} className={`shrink-0 ${dark ? "" : "text-brand"}`} label="Verified" />}
        </div>
        <div className={`truncate text-sm ${dark ? "text-white/70" : "text-muted"}`}>{sub}</div>
      </div>
      <Icon name="right" size={20} className={dark ? "text-white/60" : "text-muted"} />
    </Link>
  );
}

/** People and businesses on LetsCatchup whose name or username matches; nothing until two letters are typed. */
export function useProfileSearch(text: string) {
  const q = useDeferredValue(text.trim().replace(/^@/, ""));
  return useQuery({
    queryKey: ["search", q, ""],
    queryFn: () => api<{ results: PublicProfile[] }>(`/search?q=${encodeURIComponent(q)}&category=`),
    enabled: q.length >= 2,
    placeholderData: (prev) => prev,
    staleTime: 15_000,
  });
}
