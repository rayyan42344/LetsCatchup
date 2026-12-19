import type { PublicProfile } from "@lcu/shared/core";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Link, useSearchParams } from "react-router";
import { ProfileAvatar } from "../components/contact";
import { Icon } from "../components/Icon";
import { ErrorNote, Spinner, Switch } from "../components/ui";
import { api } from "../lib/api";
import { codeFromScan } from "../lib/format";
import { useGate } from "../lib/gate";
import { useSession } from "../lib/session";
import { useConnect } from "../lib/useConnect";

/**
 * Arrived by scanning a QR (in the app or with the phone's camera) or opening a shared link.
 * The page shows at once, no intro and no account needed; sign-in is asked only on Save.
 */
export default function Save() {
  const [params] = useSearchParams();
  const raw = codeFromScan(params.get("code") ?? "") ?? "";
  const token = raw.startsWith("p.") ? raw : null;
  const { profile: me } = useSession();
  const gate = useGate();
  const [shareBack, setShareBack] = useState(true);
  const connect = useConnect();

  // A personal QR changes every minute. Swap it for a half-hour hold now, so the scan
  // still counts as in person if they need a few minutes to sign in.
  const hold = useQuery({
    queryKey: ["hold", token],
    queryFn: () => api<{ ticket: string; username: string }>(`/qr/hold?t=${encodeURIComponent(token!)}`),
    enabled: !!token,
    staleTime: Infinity,
    retry: false,
  });
  const username = (params.get("u") ?? hold.data?.username ?? (token ? "" : raw)).toLowerCase();
  const page = useQuery({
    queryKey: ["profile", username],
    queryFn: () => api<{ profile: PublicProfile; connection: { id: string; status: string } | null }>(`/profiles/${encodeURIComponent(username)}`),
    enabled: !!username,
  });

  const p = page.data?.profile;
  const already = page.data?.connection;
  // Without a live hold, a personal scan is saved like a shared link (they approve it).
  const code = hold.data?.ticket ?? (token && username ? username : raw);
  const inPerson = !!hold.data?.ticket || (!token && !!p && p.kind !== "personal" && params.get("via") === "qr");

  if (!raw)
    return (
      <div className="p-6">
        <ErrorNote error="That link has no card in it." />
        <Link to="/explore" className="btn btn-secondary mt-4 w-full">
          Explore
        </Link>
      </div>
    );
  if ((token && hold.isPending) || (username && page.isPending)) return <Spinner />;
  if (!p)
    return (
      <div className="p-6">
        <ErrorNote error={hold.error ?? page.error ?? "We couldn't find that card."} />
        <Link to="/explore" className="btn btn-secondary mt-4 w-full">
          Explore
        </Link>
      </div>
    );

  const save = () => gate(`save ${p.name}`, () => connect.mutate({ code, via: inPerson ? "qr" : "link", shareBack: me ? shareBack : true }));
  const sub = [p.category, [p.stall, p.eventName].filter(Boolean).join(" · ")].filter(Boolean).join(" · ");

  return (
    <div className="safe-top flex min-h-dvh flex-col px-5 pb-6 pt-8">
      <p className="text-sm font-semibold text-brand-ink">{inPerson ? `You're at ${p.name}` : `@${p.username}`}</p>
      <div className="mt-3 flex items-center gap-3.5">
        <ProfileAvatar profile={p} name={p.name} size={64} />
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-bold">{p.name}</h1>
          {sub && <p className="truncate text-sm text-muted">{sub}</p>}
        </div>
      </div>
      {p.bio && <p className="mt-4 text-[15px]">{p.bio}</p>}
      {p.stats && (p.stats.metInPerson > 0 || p.stats.feeling?.goodShare != null) && (
        <p className="mt-3 flex flex-wrap gap-x-3 text-sm text-muted">
          {p.stats.metInPerson > 0 && <span>{p.stats.metInPerson} met in person</span>}
          {p.stats.feeling?.goodShare != null && <span>{p.stats.feeling.goodShare}% felt good</span>}
        </p>
      )}
      <Link to={`/p/${p.username}`} className="mt-4 inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-brand">
        See their page
        <Icon name="right" size={16} />
      </Link>

      {token && hold.error && (
        <p className="mt-3 rounded-xl bg-fill px-3 py-2.5 text-sm">That QR code had already changed, so {p.name} will be asked to approve the save.</p>
      )}

      {me && (
        <div className="mt-6 flex items-center gap-3 rounded-2xl border border-line p-4">
          <span className="flex-1 text-sm">
            <b className="block text-sm">Send my card back</b>
            <span className="text-muted">They get your card too</span>
          </span>
          <Switch on={shareBack} onChange={setShareBack} label="Send my card back" />
        </div>
      )}
      <div className="mt-3">
        <ErrorNote error={connect.error} />
      </div>
      <div className="mt-auto flex flex-col gap-2 pt-8">
        {already ? (
          <Link className="btn btn-primary" to={`/wallet/${encodeURIComponent(already.id)}`}>
            Already in your network
          </Link>
        ) : (
          <button className="btn btn-primary h-14 text-base" disabled={connect.isPending} onClick={save}>
            <Icon name="bookmark" size={22} />
            {connect.isPending ? "Saving…" : `Save ${p.name}`}
          </button>
        )}
        <p className="text-center text-[13px] text-muted">Find them again after you leave, with your own photo and notes.</p>
        <Link to="/explore" className="btn mt-1">
          Not now
        </Link>
      </div>
    </div>
  );
}
