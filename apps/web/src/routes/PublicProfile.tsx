import type { PublicProfile as Profile } from "@lcu/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useParams } from "react-router";
import { ProfileAvatar, VerifiedBadge } from "../components/contact";
import { Icon } from "../components/Icon";
import { BusinessCard, ErrorNote, Spinner, TopBar, toast } from "../components/ui";
import { api, mediaUrl } from "../lib/api";
import { money, whatsappLink } from "../lib/format";
import { useSession } from "../lib/session";
import { useConnect } from "../lib/useConnect";

interface Page {
  profile: Profile;
  catalog: { id: string; name: string; price?: number; currency?: string; photoKey?: string }[];
  connection: { id: string; status: string } | null;
  following: boolean;
}

/** A business page inside the app: card, follow, contact and menu. */
export default function PublicProfile() {
  const username = (useParams().username ?? "").toLowerCase();
  const { profile: me } = useSession();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["page", username, me?.id], queryFn: () => api<Page>(`/profiles/${encodeURIComponent(username)}`) });
  const connect = useConnect();
  const follow = useMutation({
    mutationFn: (on: boolean) => api(`/follows/${encodeURIComponent(username)}`, { method: on ? "POST" : "DELETE" }),
    onSuccess: (_, on) => {
      qc.invalidateQueries({ queryKey: ["page", username] });
      toast(on ? "Following" : "Unfollowed");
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
  const { profile: p, catalog, connection, following } = q.data;
  const self = me?.id === p.id;
  const isBiz = p.kind !== "personal";
  const where = [p.stall, p.eventName].filter(Boolean).join(" · ");

  return (
    <div className="pb-8">
      <TopBar back title={p.username} />
      <div className="flex items-center gap-4 px-4 pt-2">
        <ProfileAvatar profile={p} name={p.name} size={80} />
        <div className="flex flex-1 justify-around text-center">
          <div>
            <div className="text-lg font-bold">{p.stats.metInPerson}</div>
            <div className="text-[13px] text-muted">met in person</div>
          </div>
          <div>
            <div className="text-lg font-bold">{p.stats.followers}</div>
            <div className="text-[13px] text-muted">followers</div>
          </div>
        </div>
      </div>
      <div className="flex flex-col gap-1 px-4 pt-3">
        <h1 className="flex items-center gap-1.5 font-bold">
          {p.name}
          {p.verified && <Icon name="verified" size={18} className="text-brand" label="Verified" />}
        </h1>
        {p.category && <p className="text-sm text-muted">{p.category}</p>}
        {p.bio && <p className="whitespace-pre-wrap text-sm">{p.bio}</p>}
        {where && (
          <p className="flex items-center gap-1 text-sm">
            <Icon name="pin" size={16} />
            {where}
          </p>
        )}
        {p.hours && (
          <p className="flex items-center gap-1 text-sm">
            <Icon name="clock" size={16} />
            {p.hours}
          </p>
        )}
        {p.verified && (
          <div className="pt-1">
            <VerifiedBadge />
          </div>
        )}
      </div>

      {self ? (
        <div className="mt-3 grid grid-cols-2 gap-2 px-4">
          <Link to="/me/card" className="btn-secondary">
            Edit card
          </Link>
          <Link to="/me/qr" className="btn-secondary">
            My QR
          </Link>
        </div>
      ) : (
        <div className="mt-3 flex gap-2 px-4">
          {isBiz && (
            <button className={following ? "btn-secondary flex-1" : "btn-primary flex-1"} onClick={() => follow.mutate(!following)} disabled={follow.isPending}>
              {following ? "Following" : "Follow"}
            </button>
          )}
          {connection ? (
            <Link to={`/wallet/${connection.id}`} className="btn-secondary flex-1">
              <Icon name="wallet" size={18} />
              In wallet
            </Link>
          ) : (
            <button
              className={isBiz ? "btn-secondary flex-1" : "btn-primary flex-1"}
              onClick={() => connect.mutate({ code: p.username, via: "search", shareBack: true })}
              disabled={connect.isPending}
            >
              <Icon name="bookmark" size={18} />
              {connect.isPending ? "Saving…" : isBiz ? "Save card" : "Request card"}
            </button>
          )}
          {p.contact.whatsapp && (
            <a href={whatsappLink(p.contact.whatsapp)} target="_blank" rel="noreferrer" className="btn-secondary px-3" aria-label="Message on WhatsApp">
              <Icon name="chat" size={20} />
            </a>
          )}

        </div>
      )}
      <div className="px-4">
        <ErrorNote error={connect.error ?? follow.error} />
      </div>

      <div className="mt-5 px-4">
        <BusinessCard profile={{ ...p, phone: p.contact.phone }} />
        {p.hiddenFields.length > 0 && !self && (
          <p className="mt-2 flex items-center gap-1.5 text-xs text-muted">
            <Icon name="lock" size={14} />
            Some details are shared only after {p.name} approves you
          </p>
        )}
      </div>

      {isBiz && (
        <section className="mt-6" aria-labelledby="menu-h">
          <h2 id="menu-h" className="px-4 text-lg font-bold">
            Menu and products
          </h2>
          {catalog.length === 0 ? (
            <p className="px-4 pt-1 text-sm text-muted">{self ? "Add what you sell so visitors can see prices." : "Nothing listed yet."}</p>
          ) : (
            <ul className="mt-2 grid grid-cols-2 gap-3 px-4">
              {catalog.map((i) => (
                <li key={i.id} className="overflow-hidden rounded-xl border border-line">
                  {i.photoKey ? (
                    <img src={mediaUrl(i.photoKey)} alt="" className="aspect-square w-full bg-fill object-cover" loading="lazy" />
                  ) : (
                    <div className="flex aspect-square items-center justify-center bg-wash text-muted">
                      <Icon name="image" size={28} />
                    </div>
                  )}
                  <div className="p-2.5">
                    <div className="truncate text-sm font-semibold">{i.name}</div>
                    {i.price !== undefined && <div className="text-sm">{money(i.price, i.currency)}</div>}
                  </div>
                </li>
              ))}
            </ul>
          )}
          {self && (
            <div className="px-4 pt-3">
              <Link to="/me/menu" className="btn-secondary w-full">
                Edit menu
              </Link>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
