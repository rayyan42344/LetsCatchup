import jsQR from "jsqr";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router";
import { Icon } from "../components/Icon";
import { BusinessRow, useProfileSearch } from "../components/ProfileSearch";
import { ErrorNote, Switch } from "../components/ui";
import { Tip } from "../components/Tip";
import { codeFromScan, usernameFromScan } from "../lib/format";
import { useSession } from "../lib/session";
import { useConnect } from "../lib/useConnect";

type Mode = "qr" | "paper";

interface Detector {
  detect(source: CanvasImageSource): Promise<{ rawValue: string }[]>;
}

/** Reads QR codes from the camera with the built-in detector where available, else jsQR. */
function useQrCamera(active: boolean, onCode: (text: string) => void) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState<string | null>(null);
  const onCodeRef = useRef(onCode);
  onCodeRef.current = onCode;

  useEffect(() => {
    if (!active) return;
    let stream: MediaStream | null = null;
    let raf = 0;
    let stopped = false;
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    const BD = (window as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => Detector }).BarcodeDetector;
    const detector = BD ? new BD({ formats: ["qr_code"] }) : null;

    const loop = async () => {
      if (stopped) return;
      const v = videoRef.current;
      if (v && v.readyState >= 2 && ctx) {
        try {
          let text: string | null = null;
          if (detector) {
            const found = await detector.detect(v);
            text = found[0]?.rawValue ?? null;
          } else {
            const w = 480;
            const h = Math.round((v.videoHeight / v.videoWidth) * w) || 480;
            canvas.width = w;
            canvas.height = h;
            ctx.drawImage(v, 0, 0, w, h);
            text = jsQR(ctx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: "dontInvert" })?.data ?? null;
          }
          if (text) {
            stopped = true;
            navigator.vibrate?.(40);
            onCodeRef.current(text);
            return;
          }
        } catch {
          /* keep scanning */
        }
      }
      raf = requestAnimationFrame(loop);
    };

    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
        const v = videoRef.current;
        if (!v || stopped) return;
        v.srcObject = stream;
        await v.play();
        raf = requestAnimationFrame(loop);
      } catch {
        setError("Camera not available. Allow camera access in your browser settings, or search by username below.");
      }
    })();
    return () => {
      stopped = true;
      cancelAnimationFrame(raf);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [active]);

  return { videoRef, error };
}

/** Matches as they type, so nobody has to know that the keyboard's return key opens a profile. */
function SearchResults({ text }: { text: string }) {
  const typed = text.trim();
  const isLink = /^https?:|^p\./i.test(typed);
  const res = useProfileSearch(isLink ? "" : typed);
  if (isLink || typed.replace(/^@/, "").length < 2) return null;
  const results = res.data?.results ?? [];
  return (
    <div className="-mx-4 max-h-56 overflow-y-auto" aria-live="polite">
      {res.isFetching && !results.length ? (
        <p className="px-4 py-2 text-sm text-white/70">Searching…</p>
      ) : results.length === 0 ? (
        <p className="px-4 py-2 text-sm text-white/70">No one found with that name or username.</p>
      ) : (
        <ul>
          {results.slice(0, 8).map((p) => (
            <li key={p.id}>
              <BusinessRow p={p} dark />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function Scan() {
  const nav = useNavigate();
  const [mode, setMode] = useState<Mode>("qr");
  const [shareBack, setShareBack] = useState(true);
  const [search, setSearch] = useState("");
  const [badCode, setBadCode] = useState<string | null>(null);
  const connect = useConnect();
  const [scanKey, setScanKey] = useState(0);
  const { profile } = useSession();

  const { videoRef, error } = useQrCamera(mode === "qr" && !connect.isPending && !badCode, (text) => {
    const code = codeFromScan(text);
    if (!code) {
      setBadCode("That QR code is not a LetsCatchup card.");
      return;
    }
    // Not signed in yet: open their page first; sign-in is asked only when they tap Save.
    if (!profile) {
      const u = usernameFromScan(text);
      nav(`/save?code=${encodeURIComponent(code)}${u ? `&u=${encodeURIComponent(u)}` : ""}&via=qr`);
      return;
    }
    connect.mutate({ code, via: "qr", shareBack });
  });

  const submitSearch = (e: FormEvent) => {
    e.preventDefault();
    const code = codeFromScan(search);
    if (code) nav(`/p/${encodeURIComponent(code.replace(/^@/, ""))}`);
  };

  return (
    <div className="fixed inset-0 z-40 mx-auto flex max-w-[480px] flex-col bg-black text-white lg:max-w-none lg:px-[calc(50%-240px)]" key={scanKey}>
      <div className="relative flex-1 overflow-hidden">
        {mode === "qr" ? (
          <video ref={videoRef} className="absolute inset-0 size-full object-cover" playsInline muted aria-label="Camera view" />
        ) : null}
        <div className="safe-top absolute inset-x-0 top-0 flex items-center justify-between px-3 pt-2">
          <Link to={profile ? "/home" : "/explore"} className="icon-btn bg-white/15 text-white hover:bg-white/25" aria-label="Close scanner">
            <Icon name="x" />
          </Link>
          <Link to="/me/qr" className="flex h-11 items-center gap-2 rounded-full bg-white/15 px-4 text-sm font-semibold">
            <Icon name="qr" size={18} />
            My QR
          </Link>
        </div>

        {mode === "qr" && (
          <>
            <div className="pointer-events-none absolute left-1/2 top-[42%] size-64 -translate-x-1/2 -translate-y-1/2" aria-hidden>
              <span className="absolute left-0 top-0 size-9 rounded-tl-2xl border-l-4 border-t-4 border-white" />
              <span className="absolute right-0 top-0 size-9 rounded-tr-2xl border-r-4 border-t-4 border-white" />
              <span className="absolute bottom-0 left-0 size-9 rounded-bl-2xl border-b-4 border-l-4 border-white" />
              <span className="absolute bottom-0 right-0 size-9 rounded-br-2xl border-b-4 border-r-4 border-white" />
            </div>
            <p className="absolute inset-x-0 top-[calc(42%+150px)] px-8 text-center text-sm font-medium drop-shadow">
              {connect.isPending ? "Saving card…" : "Point at a LetsCatchup QR code"}
            </p>
            <div className="absolute inset-x-4 top-[calc(env(safe-area-inset-top)+64px)]">
              <Tip id="scanner" />
            </div>
          </>
        )}
        {mode === "paper" && (
          <div className="flex h-full items-center justify-center px-8 pt-16 text-center">
            <div>
              <Icon name="id" size={48} className="mx-auto" />
              <p className="mt-3 text-sm">Save someone who gave you a paper card. Type their details and we keep them with your moments.</p>
              <Link to="/paper" className="btn mt-5 bg-white text-ink">
                Enter paper card
              </Link>
            </div>
          </div>
        )}
      </div>

      <div className="safe-bottom flex flex-col gap-3.5 rounded-t-3xl bg-black px-5 pb-5 pt-5">
        {(error || badCode || connect.error) && (
          <div className="rounded-xl bg-white p-1 text-ink">
            <ErrorNote error={badCode ?? connect.error ?? error} />
            {(badCode || connect.error) && (
              <button
                className="btn w-full text-brand"
                onClick={() => {
                  setBadCode(null);
                  connect.reset();
                  setScanKey((k) => k + 1);
                }}
              >
                Scan again
              </button>
            )}
          </div>
        )}
        <div role="tablist" aria-label="Scan mode" className="flex gap-1.5 rounded-full bg-white/10 p-1">
          {(
            [
              ["qr", "QR code", "qr"],
              ["paper", "Paper card", "id"],
            ] as const
          ).map(([m, label, icon]) => (
            <button
              key={m}
              role="tab"
              aria-selected={mode === m}
              onClick={() => setMode(m)}
              className={`flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full text-sm font-semibold ${mode === m ? "bg-white text-ink" : "text-white"}`}
            >
              <Icon name={icon} size={18} />
              {label}
            </button>
          ))}
        </div>
        <form onSubmit={submitSearch} className="flex h-12 items-center gap-2.5 rounded-xl bg-white/10 px-3.5">
          <Icon name="search" size={20} className="text-white/70" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search @username or paste a card link"
            aria-label="Search by username or card link"
            className="h-11 flex-1 bg-transparent text-white placeholder:text-white/60 focus:outline-none"
            enterKeyHint="search"
            autoCapitalize="none"
            autoCorrect="off"
          />
        </form>
        <SearchResults text={search} />
        {profile && <div className="flex items-center gap-3">
          <span className="flex-1 text-sm">
            <b className="block">Send my card back</b>
            <span className="text-white/70">They get your card when you scan theirs</span>
          </span>
          <Switch on={shareBack} onChange={setShareBack} label="Send my card back" />
        </div>}
      </div>
    </div>
  );
}
