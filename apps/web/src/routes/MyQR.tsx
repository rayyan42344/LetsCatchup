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

  // Colour the browser's top bar and the page behind it to match, so the gradient runs under the status bar.
  useEffect(() => {
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    const before = meta?.content;
    const bg = document.body.style.backgroundColor;
    if (meta) meta.content = "#1f66e5";
    document.documentElement.style.backgroundColor = "#1f66e5";
    document.body.style.backgroundColor = "#1f66e5";
    return () => {
      if (meta && before) meta.content = before;
      document.documentElement.style.backgroundColor = "";
      document.body.style.backgroundColor = bg;
    };
  }, []);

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
    <div
      className="brand-gradient fixed inset-0 z-30 mx-auto flex max-w-[480px] flex-col overflow-y-auto px-5 text-white lg:max-w-none lg:px-[calc(50%-220px)]"
      style={{ paddingTop: "max(env(safe-area-inset-top), 8px)", paddingBottom: "max(env(safe-area-inset-bottom), 16px)" }}
    >
      <div className="flex h-12 shrink-0 items-center">
        <button className="icon-btn text-white hover:bg-white/15" aria-label="Close" onClick={() => (history.length > 1 ? nav(-1) : nav("/me"))}>
          <Icon name="x" />
        </button>
        <h1 className="flex-1 text-center text-[17px] font-bold text-white">My QR</h1>
        <Link to="/scan" className="icon-btn text-white hover:bg-white/15" aria-label="Scan instead">
          <Icon name="scan" />
        </Link>
      </div>

      <div className="flex flex-1 flex-col items-center justify-center gap-5 py-4">
        <div className="flex w-full max-w-[340px] flex-col items-center rounded-[28px] bg-white p-5 text-ink shadow-[0_20px_40px_rgba(0,0,0,.25)]">
          <div className="flex items-center gap-3 self-stretch">
            <Avatar name={profile.name} size={44} square={!rotating} color={rotating ? undefined : profile.cardColor} />
            <div className="min-w-0">
              <div className="truncate font-bold">{profile.name}</div>
              <div className="truncate text-sm text-muted">@{profile.username}</div>
            </div>
          </div>
          <div className="mt-4 aspect-square w-full max-w-[min(300px,calc(100dvh-380px))] min-w-[180px]">
            {img ? <img src={img} alt={`QR code for @${profile.username}`} className="size-full" /> : <div className="size-full animate-pulse rounded-xl bg-fill" />}
          </div>
          <ErrorNote error={q.error} />
          <p className="mt-3 flex items-center justify-center gap-1.5 text-[13px] text-muted">
            <Icon name={rotating ? "sync" : "store"} size={15} className="shrink-0" />
            <span>{rotating ? "Changes every minute, so only people near you can scan it" : "Print it: this code never changes"}</span>
          </p>
        </div>

        <div className="grid w-full max-w-[340px] grid-cols-2 gap-2.5">
          <button className="btn bg-white font-semibold text-brand shadow-[0_6px_16px_rgba(0,0,0,.15)]" onClick={share}>
            <Icon name="share" size={20} />
            Share link
          </button>
          {img && !rotating ? (
            <a className="btn bg-white/15 text-white ring-1 ring-white/60 ring-inset" href={img} download={`${profile.username}-qr.png`}>
              <Icon name="download" size={20} />
              Save image
            </a>
          ) : (
            <Link className="btn bg-white/15 text-white ring-1 ring-white/60 ring-inset" to="/me/card">
              <Icon name="edit" size={20} />
              Edit card
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
