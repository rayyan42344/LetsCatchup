import { initials } from "@lcu/shared/core";
import { useQuery } from "@tanstack/react-query";
import QRCode from "qrcode";
import { useEffect, useState } from "react";
import { CARD_COLORS, ErrorNote, Spinner, TopBar } from "../components/ui";
import { api, mediaUrl } from "../lib/api";
import { prefs } from "../lib/prefs";
import { useSession } from "../lib/session";

type Layout = "single" | "sheet";

/**
 * F12: a print-ready business card, 85 × 55 mm, with the QR on the back.
 * "single" prints one front and one back page at card size; "sheet" puts 10 on A4 with the backs mirrored for double-sided printing.
 */
export default function PrintCard() {
  const { profile } = useSession();
  const [layout, setLayout] = useState<Layout>("sheet");
  // Businesses print their fixed code. Personal codes rotate every minute, so paper gets the public card link instead.
  const qr = useQuery({ queryKey: ["myqr", profile?.id], queryFn: () => api<{ url: string; expiresAt: number | null }>("/profiles/me/qr"), enabled: !!profile });
  const url = profile ? (qr.data && !qr.data.expiresAt ? qr.data.url : `${location.origin}/u/${profile.username}`) : "";
  const [svg, setSvg] = useState("");
  useEffect(() => {
    if (url) QRCode.toString(url, { type: "svg", margin: 0, errorCorrectionLevel: "M", color: { dark: "#0A0A0A", light: "#FFFFFF" } }).then(setSvg);
  }, [url]);
  if (!profile) return null;
  const c = CARD_COLORS[profile.cardColor] ?? CARD_COLORS.ocean;
  const where = [profile.stall, profile.eventName].filter(Boolean).join(" · ");
  const lines = [profile.phone, profile.email, profile.website, profile.instagram, where].filter(Boolean) as string[];

  const Front = () => (
    <div className="lcu-card flex flex-col justify-between" style={{ background: c.bg, color: c.fg }}>
      <div className="flex items-center gap-[3mm]">
        {profile.logoKey ? (
          <img src={mediaUrl(profile.logoKey)} alt="" className="size-[13mm] rounded-[3mm] object-cover" />
        ) : (
          <span className="flex size-[13mm] items-center justify-center rounded-[3mm] text-[5mm] font-bold" style={{ background: c.logoBg, color: c.logoFg }}>
            {initials(profile.name)}
          </span>
        )}
        <div className="min-w-0">
          <div className="truncate text-[4.6mm] font-bold leading-tight">{profile.name}</div>
          {profile.category && <div className="truncate text-[3mm] opacity-90">{profile.category}</div>}
        </div>
      </div>
      <div className="text-[2.8mm] leading-[4mm] opacity-95">
        {lines.slice(0, 4).map((l) => (
          <div key={l} className="truncate">
            {l}
          </div>
        ))}
        <div className="truncate">@{profile.username}</div>
      </div>
    </div>
  );
  const Back = () => (
    <div className="lcu-card flex items-center gap-[4mm] bg-white text-ink">
      <div className="size-[36mm] shrink-0 [&>svg]:size-full" dangerouslySetInnerHTML={{ __html: svg }} aria-label="QR code" role="img" />
      <div className="flex min-w-0 flex-col gap-[1.5mm]">
        <div className="text-[3.6mm] font-bold leading-tight">Scan to save {profile.kind === "personal" ? "me" : "us"}</div>
        <div className="text-[2.6mm] leading-[3.6mm] text-muted">Keep this card with a note of where we met, on LetsCatchup.</div>
        <img src="/brand/lockup-light.svg" alt="LetsCatchup" className="mt-[1mm] h-[4mm] w-auto self-start" />
      </div>
    </div>
  );

  return (
    <div className="pb-10">
      <style>{`
        .lcu-card { width: 85mm; height: 55mm; padding: 5mm; box-sizing: border-box; overflow: hidden; border-radius: 0; }
        .lcu-sheet { width: 170mm; display: grid; grid-template-columns: 85mm 85mm; grid-auto-rows: 55mm; }
        .lcu-sheet .lcu-card { outline: 0.1mm dashed #bbb; }
        @media print {
          @page { size: ${layout === "single" ? "85mm 55mm" : "A4"}; margin: ${layout === "single" ? "0" : "11mm 20mm"}; }
          body * { visibility: hidden; }
          .lcu-print, .lcu-print * { visibility: visible; }
          .lcu-print { position: absolute; inset: 0 auto auto 0; }
          .lcu-page { break-after: page; }
          .lcu-page:last-child { break-after: auto; }
          * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        }
      `}</style>
      <div className="print:hidden">
        <TopBar back title="Print my card" />
        <div className="flex flex-col gap-4 px-4">
          <p className="text-sm text-muted">Standard business card size, 85 × 55 mm. Print at 100% scale (turn off "fit to page").</p>
          <div className="grid grid-cols-2 rounded-xl bg-fill p-1" role="radiogroup" aria-label="Layout">
            {(
              [
                ["sheet", "10 on A4"],
                ["single", "One card"],
              ] as const
            ).map(([v, label]) => (
              <button key={v} role="radio" aria-checked={layout === v} className={`h-9 rounded-lg text-sm font-semibold ${layout === v ? "bg-white shadow-sm" : "text-muted"}`} onClick={() => setLayout(v)}>
                {label}
              </button>
            ))}
          </div>
          {layout === "sheet" && <p className="text-xs text-muted">Page 1 is the fronts and page 2 the backs, mirrored so they line up when printed double-sided (flip on long edge).</p>}
          {profile.kind === "personal" && <p className="text-xs text-muted">Your in-app QR changes every minute, so the printed one opens your public card instead.</p>}
          <ErrorNote error={qr.error} />
          {!svg ? (
            <Spinner />
          ) : (
            <div className="flex flex-col items-center gap-3 overflow-x-auto">
              <div className="origin-top scale-[.85] shadow-lg">
                <Front />
              </div>
              <div className="origin-top scale-[.85] shadow-lg">
                <Back />
              </div>
            </div>
          )}
          <button className="btn-primary h-12" disabled={!svg} onClick={() => {
            prefs.set({ printed: true });
            window.print();
          }}>
            Print
          </button>
        </div>
      </div>
      {svg && (
        <div className="lcu-print hidden print:block" aria-hidden>
          {layout === "single" ? (
            <>
              <div className="lcu-page">
                <Front />
              </div>
              <div className="lcu-page">
                <Back />
              </div>
            </>
          ) : (
            <>
              <div className="lcu-page lcu-sheet">
                {Array.from({ length: 10 }, (_, i) => (
                  <Front key={i} />
                ))}
              </div>
              <div className="lcu-page lcu-sheet" style={{ direction: "rtl" }}>
                {Array.from({ length: 10 }, (_, i) => (
                  <div key={i} style={{ direction: "ltr" }}>
                    <Back />
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
