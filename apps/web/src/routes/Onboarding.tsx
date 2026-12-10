import type { OwnProfile, ProfileKind } from "@lcu/shared";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router";
import { Icon, type IconName } from "../components/Icon";
import { BusinessCard, ErrorNote } from "../components/ui";
import { activeProfile, api } from "../lib/api";
import { useSession } from "../lib/session";

const KINDS: { kind: ProfileKind; icon: IconName; title: string; text: string }[] = [
  { kind: "personal", icon: "user", title: "Personal", text: "Collect cards, keep memories, share your experiences." },
  { kind: "business", icon: "store", title: "Business", text: "A shop, stall, studio or company with its own page and card." },
  { kind: "home", icon: "home", title: "Home business", text: "You sell from home. No licence or website needed to start." },
];

const CATEGORIES = ["Food", "Crafts", "Fashion", "Beauty", "Services", "Retail"];

const suggestUsername = (name: string) =>
  name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\w\s.]/g, "")
    .trim()
    .replace(/\s+/g, ".")
    .replace(/[^a-z0-9._]/g, "")
    .replace(/^[._]+|[._]+$/g, "")
    .slice(0, 24);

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
  const { profiles, switchProfile, refresh } = useSession();
  const nav = useNavigate();
  const [step, setStep] = useState(1);
  const [kind, setKind] = useState<ProfileKind>("personal");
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
      await refresh();
      switchProfile(r.profile.id);
      setStep(3);
    },
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    create.mutate();
  };

  if (step === 3 && created) {
    return (
      <div className="mx-auto flex min-h-full max-w-[480px] flex-col">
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
              <p className="text-sm text-muted">Share it, print the QR, or keep building your page.</p>
            </div>
          </div>
          <BusinessCard profile={{ ...created, phone: created.whatsapp }} />
          <div className="flex gap-2.5">
            <Link to="/me/qr" className="btn-secondary flex-1">
              <Icon name="qr" size={20} />
              Show my QR
            </Link>
            <Link to="/me/card" className="btn-secondary flex-1">
              <Icon name="edit" size={20} />
              Edit card
            </Link>
          </div>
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
    <div className="mx-auto flex min-h-full max-w-[480px] flex-col">
      <div className="safe-top flex h-14 items-center gap-2 px-2">
        {step === 2 ? (
          <button className="icon-btn" aria-label="Back" onClick={() => setStep(1)}>
            <Icon name="left" />
          </button>
        ) : profiles.length ? (
          <Link className="icon-btn" aria-label="Cancel" to="/me">
            <Icon name="x" />
          </Link>
        ) : (
          <span className="size-11" />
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
            <h1 className="mt-1 text-[24px] font-bold leading-[30px]">{kind === "personal" ? "Your card" : "Your first business card"}</h1>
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
            <input className="field" inputMode="tel" autoComplete="tel" placeholder="+91 98200 12345" value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} />
            {kind === "personal" && <span className="mt-1 block text-xs text-muted">Only shared with people you approve.</span>}
          </label>
          {kind !== "personal" && (
            <div className="rounded-2xl border border-line bg-wash p-3.5">
              <p className="mb-2 text-sm font-semibold">Part of an event, market or mall? (optional)</p>
              <div className="flex gap-2">
                <input className="field h-11 flex-1" placeholder="Event or place" value={eventName} onChange={(e) => setEventName(e.target.value)} aria-label="Event or place" />
                <input className="field h-11 w-28" placeholder="Stall" value={stall} onChange={(e) => setStall(e.target.value)} aria-label="Stall or booth" />
              </div>
            </div>
          )}
          <ErrorNote error={create.error} />
          <div className="safe-bottom mt-auto pb-6">
            <button className="btn-primary w-full" disabled={create.isPending || !name || (check.data ? !check.data.available : true)}>
              {create.isPending ? "Creating…" : "Create my card"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
