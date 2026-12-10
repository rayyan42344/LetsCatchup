import { useQuery } from "@tanstack/react-query";
import QRCode from "qrcode";
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";
import { Icon } from "../components/Icon";
import { Avatar, ErrorNote, toast } from "../components/ui";
import { api } from "../lib/api";
import { useSession } from "../lib/session";

/** Your code for others to scan. Personal codes change every minute so a screenshot cannot be reused later. */
export default function MyQR() {
  const { profile } = useSession();
  const nav = useNavigate();
  const q = useQuery({
    queryKey: ["myqr", profile?.id],
    queryFn: () => api<{ url: string; expiresAt: number | null }>("/profiles/me/qr"),
    refetchInterval: (query) => {
      const exp = query.state.data?.expiresAt;
      return exp ? Math.max(5_000, exp - Date.now() - 5_000) : false;
    },
    refetchIntervalInBackground: false,
  });
  const [img, setImg] = useState<string | null>(null);
  useEffect(() => {
    if (!q.data) return;
    QRCode.toDataURL(q.data.url, { margin: 1, width: 640, errorCorrectionLevel: "M", color: { dark: "#0A0A0A", light: "#FFFFFF" } }).then(setImg);
  }, [q.data]);

  if (!profile) return null;
  const publicLink = `${location.origin}/u/${profile.username}`;
  const rotating = profile.kind === "personal";

  const share = async () => {
    try {
      if (navigator.share) await navigator.share({ title: profile.name, text: `My card on LetsCatchup`, url: publicLink });
      else {
        await navigator.clipboard.writeText(publicLink);
        toast("Link copied");
      }
    } catch {
      /* the person closed the share sheet */
    }
  };

  return (
    <div className="brand-gradient safe-top safe-bottom flex min-h-dvh flex-col px-5 pb-6 pt-2 text-white">
      <div className="flex h-12 items-center">
        <button className="icon-btn text-white hover:bg-white/15" aria-label="Close" onClick={() => (history.length > 1 ? nav(-1) : nav("/me"))}>
          <Icon name="x" />
        </button>
        <span className="flex-1 text-center font-bold">My QR</span>
        <Link to="/scan" className="icon-btn text-white hover:bg-white/15" aria-label="Scan instead">
          <Icon name="scan" />
        </Link>
      </div>

      <div className="mx-auto mt-6 flex w-full max-w-[340px] flex-col items-center rounded-[28px] bg-white p-6 text-ink shadow-[0_20px_40px_rgba(0,0,0,.25)]">
        <div className="flex items-center gap-3 self-stretch">
          <Avatar name={profile.name} size={44} square={!rotating} color={rotating ? undefined : profile.cardColor} />
          <div className="min-w-0">
            <div className="truncate font-bold">{profile.name}</div>
            <div className="truncate text-sm text-muted">@{profile.username}</div>
          </div>
        </div>
        <div className="mt-5 aspect-square w-full">
          {img ? <img src={img} alt={`QR code for @${profile.username}`} className="size-full" /> : <div className="size-full animate-pulse rounded-xl bg-fill" />}
        </div>
        <ErrorNote error={q.error} />
        <p className="mt-4 flex items-center gap-1.5 text-center text-[13px] text-muted">
          <Icon name={rotating ? "sync" : "store"} size={15} />
          {rotating ? "Refreshes every minute so only people in front of you can scan it" : "Print it: this code never changes"}
        </p>
      </div>

      <div className="mx-auto mt-auto grid w-full max-w-[340px] grid-cols-2 gap-2.5 pt-8">
        <button className="btn bg-white/20 text-white" onClick={share}>
          <Icon name="share" size={20} />
          Share link
        </button>
        {img && !rotating ? (
          <a className="btn bg-white text-ink" href={img} download={`${profile.username}-qr.png`}>
            <Icon name="download" size={20} />
            Save image
          </a>
        ) : (
          <Link className="btn bg-white text-ink" to="/me/card">
            <Icon name="edit" size={20} />
            Edit card
          </Link>
        )}
      </div>
    </div>
  );
}
