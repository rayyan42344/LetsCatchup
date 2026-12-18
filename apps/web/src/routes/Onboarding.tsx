import type { OwnProfile, ProfileKind } from "@lcu/shared";
import { INTRO_COLUMN } from "../components/WideIntro";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useEffect, useState, type FormEvent } from "react";
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from "react-router";
import { Icon, type IconName } from "../components/Icon";
import { QrImage } from "../components/QrImage";
import { BusinessCard, ErrorNote, toast } from "../components/ui";
import { activeProfile, api } from "../lib/api";
import { suggestUsername } from "../lib/format";
import { useGate } from "../lib/gate";
import { onboardingRedirect } from "../lib/onboarding";
import { prefs } from "../lib/prefs";
import { useSession } from "../lib/session";

const KINDS: { kind: ProfileKind; icon: IconName; title: string; text: string }[] = [
  { kind: "personal", icon: "user", title: "Personal", text: "Connect with people and businesses you've met." },
  { kind: "business", icon: "store", title: "Business", text: "A shop, brand, studio or company with its own page and card." },
  { kind: "home", icon: "home", title: "Home business", text: "Sell from home, no licence needed to start." },
];

const CATEGORIES = ["Food", "Crafts", "Fashion", "Beauty", "Services", "Retail"];

function Progress({ step }: { step: number }) {
  return (
    <div className="flex flex-1 gap-1.5 pr-4" aria-label={`Step ${step} of 3`}>
      {[1, 2, 3].map((i) => (
        <span key={i} className={`h-1 flex-1 rounded-full ${i <= step ? "bg-brand" : "bg-line"}`} />
      ))}
    </div>
  );
}

export default function Onboarding() {
  const { user, profiles, switchProfile, refresh } = useSession();
  const nav = useNavigate();
  const gate = useGate();
  const [params] = useSearchParams();
  const loc = useLocation();
  // Opened on purpose from "Add a profile". Anything else with a profile already made is a walk back through history.
  const adding = params.get("add") === "1";
  const finished = (loc.state as { done?: boolean } | null)?.done === true;
  // Chosen on the first start screen already, so go straight to the details.
  const preset = params.get("kind") as ProfileKind | null;
  const presetOk = preset === "personal" || preset === "business" || preset === "home";
  const [step, setStep] = useState(presetOk ? 2 : 1);
  const [kind, setKind] = useState<ProfileKind>(presetOk ? preset : "personal");
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [touchedUsername, setTouchedUsername] = useState(false);
  const [category, setCategory] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [eventName, setEventName] = useState("");
  const [stall, setStall] = useState("");
  const [created, setCreated] = useState<OwnProfile | null>(null);

  useEffect(() => {
    if (!touchedUsername) setUsername(suggestUsername(name));
  }, [name, touchedUsername]);

  const check = useQuery({
    queryKey: ["username", username],
    queryFn: () => api<{ available: boolean; reason?: string }>(`/profiles/username-available?u=${encodeURIComponent(username)}`),
    enabled: username.length >= 3,
    staleTime: 30_000,
  });

  const create = useMutation({
    mutationFn: () =>
      api<{ profile: OwnProfile }>("/profiles", {
        body: {
          kind,
          name,
          username,
          category: kind === "personal" ? undefined : category || undefined,
          whatsapp: whatsapp || undefined,
          phone: whatsapp || undefined,
          eventName: eventName || undefined,
          stall: stall || undefined,
          cardColor: kind === "personal" ? "ink" : kind === "home" ? "forest" : "ocean",
        },
      }),
    onSuccess: async (r) => {
      activeProfile.set(r.profile.id);
      setCreated(r.profile);
      // Mark this history entry as finished, so going back from My QR, Print or Edit card never reopens step 1.
      nav(loc.pathname + loc.search, { replace: true, state: { done: true } });
      await refresh();
      switchProfile(r.profile.id);
      setStep(3);
    },
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    prefs.set({ role: kind });
    gate(kind === "personal" ? "save your card" : "save your page", () => create.mutate(), { needProfile: false });
  };
  const pageUrl = created ? `${location.origin}/u/${created.username}` : "";
  const share = async () => {
    prefs.set({ shared: true });
    if (navigator.share) await navigator.share({ title: created?.name, url: pageUrl }).catch(() => {});
    else {
      await navigator.clipboard?.writeText(pageUrl).catch(() => {});
      toast("Link copied");
    }
  };

  const away = onboardingRedirect({ created: !!created, finished, hasProfile: profiles.length > 0, adding });
  if (away) return <Navigate to={away} replace />;

  if (step === 3 && created) {
    return (
      <div className={`mx-auto flex min-h-full max-w-[480px] flex-col ${INTRO_COLUMN}`}>
        <div className="safe-top flex h-14 items-center px-2">
          <span className="size-11" />
          <Progress step={3} />
        </div>
        <div className="flex flex-1 flex-col gap-5 px-5">
          <div className="flex items-center gap-3">
            <span className="flex size-11 items-center justify-center rounded-full bg-brand-tint text-brand-ink">
              <Icon name="check" />
            </span>
            <div>
              <h1 className="text-[22px] font-bold leading-7">Your card is ready</h1>
              <p className="text-sm text-muted">{created.kind === "personal" ? "Show your QR when you meet someone." : "Print the QR for your counter, or share your page."}</p>
            </div>
          </div>
          <BusinessCard profile={{ ...created, phone: created.whatsapp }} />
          {created.kind !== "personal" && (
            <div className="flex items-center gap-4 rounded-2xl border border-line p-3">
              <QrImage url={`${pageUrl}?via=qr`} size={96} label={`QR code for ${created.name}`} />
              <p className="flex-1 text-sm text-muted">This QR never changes, so you can print it once and keep it at your counter or on your packaging.</p>
            </div>
          )}
          <div className="grid grid-cols-2 gap-2.5">
            {created.kind !== "personal" ? (
              <Link to="/me/print" className="btn-secondary">
                <Icon name="download" size={20} />
                Print
              </Link>
            ) : (
              <Link to="/me/qr" className="btn-secondary">
                <Icon name="qr" size={20} />
                Show my QR
              </Link>
            )}
            <button className="btn-secondary" onClick={share}>
              <Icon name="share" size={20} />
              Share
            </button>
          </div>
          <Link to="/me/card" className="btn text-brand">
            <Icon name="edit" size={20} />
            Edit card
          </Link>
        </div>
        <div className="safe-bottom px-5 py-4">
          <button className="btn-primary w-full" onClick={() => nav("/home", { replace: true })}>
            Start exploring
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={`mx-auto flex min-h-full max-w-[480px] flex-col ${INTRO_COLUMN}`}>
      <div className="safe-top flex h-14 items-center gap-2 px-2">
        {step === 2 && !presetOk ? (
          <button className="icon-btn" aria-label="Back" onClick={() => setStep(1)}>
            <Icon name="left" />
          </button>
        ) : (
          <Link className="icon-btn" aria-label="Cancel" to={profiles.length ? "/me" : user ? "/explore" : "/"}>
            <Icon name="x" />
          </Link>
        )}
        <Progress step={step} />
      </div>

      {step === 1 ? (
        <div className="flex flex-1 flex-col gap-5 px-5 pt-2">
          <div>
            <p className="text-[13px] font-semibold text-brand-ink">Step 1 of 3</p>
            <h1 className="mt-1 text-[26px] font-bold leading-8">{profiles.length ? "Add another profile" : "What brings you here?"}</h1>
            <p className="mt-1.5 text-sm text-muted">You can add more profiles later and switch between them.</p>
          </div>
          <div role="radiogroup" aria-label="Profile type" className="flex flex-col gap-2.5">
            {KINDS.map((k) => {
              const on = kind === k.kind;
              return (
                <button
                  key={k.kind}
                  role="radio"
                  aria-checked={on}
                  onClick={() => setKind(k.kind)}
                  className={`flex items-start gap-3.5 rounded-2xl bg-white p-4 text-left ${on ? "border-2 border-ink" : "border border-line"}`}
                >
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-fill">
                    <Icon name={k.icon} size={22} />
                  </span>
                  <span className="flex-1">
                    <span className="block font-semibold">{k.title}</span>
                    <span className="block text-sm text-muted">{k.text}</span>
                  </span>
                  <span className={`mt-0.5 flex size-[22px] items-center justify-center rounded-full border-2 ${on ? "border-ink" : "border-[#C7C7C7]"}`}>
                    {on && <span className="size-2.5 rounded-full bg-ink" />}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="mt-auto pb-6 safe-bottom">
            <button className="btn-primary w-full" onClick={() => setStep(2)}>
              Continue
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={submit} className="flex flex-1 flex-col gap-4 px-5 pt-2">
          <div>
            <p className="text-[13px] font-semibold text-brand-ink">Step 2 of 3</p>
            <h1 className="mt-1 text-[24px] font-bold leading-[30px]">{kind === "personal" ? "Your card" : "Set up your page"}</h1>
          </div>
          <label>
            <span className="label">{kind === "personal" ? "Your name" : "Business name"}</span>
            <input className="field" required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} autoFocus />
          </label>
          <label>
            <span className="label">Username</span>
            <div className="flex items-center rounded-xl border border-line focus-within:border-ink">
              <span className="pl-4 text-muted">@</span>
              <input
                className="h-12 flex-1 rounded-xl bg-transparent px-1 focus:outline-none"
                required
                value={username}
                onChange={(e) => {
                  setTouchedUsername(true);
                  setUsername(e.target.value.toLowerCase());
                }}
                aria-describedby="username-help"
              />
            </div>
            <span id="username-help" className={`mt-1 block text-xs ${check.data && !check.data.available ? "text-error" : "text-muted"}`}>
              {username.length < 3
                ? "People can find you by this name."
                : check.data
                  ? check.data.available
                    ? "Available"
                    : (check.data.reason ?? "Already taken")
                  : "Checking…"}
            </span>
          </label>
          {kind !== "personal" && (
            <div>
              <span className="label" id="cat">Category</span>
              <div role="radiogroup" aria-labelledby="cat" className="flex flex-wrap gap-2">
                {CATEGORIES.map((c) => (
                  <button key={c} type="button" role="radio" aria-checked={category === c} aria-pressed={category === c} className="chip" onClick={() => setCategory(c)}>
                    {c}
                  </button>
                ))}
              </div>
            </div>
          )}
          <label>
            <span className="label">WhatsApp or phone, with country code</span>
            <input className="field" inputMode="tel" autoComplete="tel" placeholder="+971 50 123 4567" value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} />
            {kind === "personal" && <span className="mt-1 block text-xs text-muted">Only shared with people you approve.</span>}
          </label>
          {kind !== "personal" && (
            <div className="rounded-2xl border border-line bg-wash p-3.5">
              <p className="mb-2 text-sm font-semibold">At an event, market or mall right now? (optional)</p>
              <div className="flex gap-2">
                <input className="field h-11 flex-1" placeholder="Event or place" value={eventName} onChange={(e) => setEventName(e.target.value)} aria-label="Event or place" />
                <input className="field h-11 w-28" placeholder="Stall" value={stall} onChange={(e) => setStall(e.target.value)} aria-label="Stall or booth" />
              </div>
            </div>
          )}
          <ErrorNote error={create.error} />
          <div className="safe-bottom mt-auto pb-6">
            <button className="btn-primary w-full" disabled={create.isPending || !name || (check.data ? !check.data.available : true)}>
              {create.isPending ? "Creating…" : kind === "personal" ? "Create my card" : user ? "Create my page" : "Save my page"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
