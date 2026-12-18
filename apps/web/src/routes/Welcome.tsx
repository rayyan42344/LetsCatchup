import { useState, type ReactNode } from "react";
import { useNavigate } from "react-router";
import { Icon, type IconName } from "../components/Icon";
import { useLang, type Lang, type TKey } from "../lib/i18n";
import { prefs, usePrefs } from "../lib/prefs";
import { INTRO_COLUMN } from "../components/WideIntro";

type Stage = "lang" | "welcome" | "intro" | "role";

/**
 * First start, for someone who opened the app directly: language, welcome, a short intro shown
 * once, then what brings them here. Nobody needs an account to look around.
 */
export default function Welcome() {
  const { chosen, dir, lang } = useLang();
  const p = usePrefs();
  const [stage, setStage] = useState<Stage>(chosen ? "welcome" : "lang");
  const nav = useNavigate();

  return (
    <div dir={dir} lang={lang} className={`safe-top safe-bottom mx-auto flex min-h-dvh max-w-[480px] flex-col bg-white px-6 pb-8 pt-3 ${INTRO_COLUMN}`}>
      {stage === "lang" && <LanguageStep onDone={() => setStage("welcome")} />}
      {stage === "welcome" && <WelcomeStep onStart={() => setStage(p.introSeen ? "role" : "intro")} onHave={() => nav("/signin?next=/home")} />}
      {stage === "intro" && (
        <Intro
          onDone={() => {
            prefs.set({ introSeen: true });
            setStage("role");
          }}
        />
      )}
      {stage === "role" && (
        <RoleStep
          onDone={(role) => {
            prefs.set({ role });
            nav(role === "personal" ? "/explore" : `/onboarding?kind=${role}`, { replace: true });
          }}
        />
      )}
    </div>
  );
}

function Logo() {
  return (
    <div className="flex h-11 items-center">
      <img src="/brand/lockup-light.svg" alt="LetsCatchup" className="block h-7 w-auto" />
    </div>
  );
}

function LanguageStep({ onDone }: { onDone: () => void }) {
  const { lang, t, setLang } = useLang();
  const [pick, setPick] = useState<Lang>(lang);
  const options: { id: Lang; label: string; hint: string }[] = [
    { id: "en", label: "English", hint: "English" },
    { id: "ar", label: "العربية", hint: "Arabic" },
  ];
  return (
    <>
      <Logo />
      <div className="flex flex-1 flex-col justify-center gap-5">
        <span className="flex size-14 items-center justify-center rounded-2xl bg-brand-tint text-brand-ink" aria-hidden>
          <Icon name="globe" size={30} />
        </span>
        <div>
          <h1 className="text-[26px] font-bold leading-8">{t("lang.title")}</h1>
          <p className="mt-1 text-sm text-muted">{t("lang.sub")}</p>
        </div>
        <div role="radiogroup" aria-label="Language" className="flex flex-col gap-2.5">
          {options.map((o) => {
            const on = pick === o.id;
            return (
              <button
                key={o.id}
                role="radio"
                aria-checked={on}
                lang={o.id}
                dir={o.id === "ar" ? "rtl" : "ltr"}
                onClick={() => {
                  setPick(o.id);
                  setLang(o.id);
                }}
                className={`flex min-h-14 items-center gap-3 rounded-2xl px-4 text-start text-lg font-semibold ${on ? "border-2 border-ink" : "border border-line"}`}
              >
                <span className="flex-1">{o.label}</span>
                <span className={`flex size-[22px] items-center justify-center rounded-full border-2 ${on ? "border-ink" : "border-[#C7C7C7]"}`}>
                  {on && <span className="size-2.5 rounded-full bg-ink" />}
                </span>
              </button>
            );
          })}
        </div>
      </div>
      <button
        className="btn-primary w-full"
        onClick={() => {
          setLang(pick);
          onDone();
        }}
      >
        {t("lang.continue")}
      </button>
    </>
  );
}

function WelcomeStep({ onStart, onHave }: { onStart: () => void; onHave: () => void }) {
  const { t } = useLang();
  return (
    <>
      <Logo />
      <div className="relative flex flex-1 items-center justify-center py-8" aria-hidden>
        <Art kind="welcome" />
      </div>
      <h1 className="text-[30px] font-bold leading-9 tracking-tight">{t("welcome.tagline")}</h1>
      <p className="mb-6 mt-3 text-base text-muted">{t("welcome.line")}</p>
      <button className="btn-primary w-full" onClick={onStart}>
        {t("welcome.start")}
      </button>
      <button className="btn mt-2 w-full text-brand" onClick={onHave}>
        {t("welcome.have")}
      </button>
    </>
  );
}

const SLIDES: { art: ArtKind; title: TKey; text: TKey }[] = [
  { art: "discover", title: "intro.1.title", text: "intro.1.text" },
  { art: "reviews", title: "intro.2.title", text: "intro.2.text" },
  { art: "connect", title: "intro.3.title", text: "intro.3.text" },
  { art: "moment", title: "intro.4.title", text: "intro.4.text" },
];

function Intro({ onDone }: { onDone: () => void }) {
  const { t, dir } = useLang();
  const [i, setI] = useState(0);
  const [touchX, setTouchX] = useState<number | null>(null);
  const last = i === SLIDES.length - 1;
  const go = (n: number) => setI(Math.max(0, Math.min(SLIDES.length - 1, n)));
  const s = SLIDES[i]!;
  return (
    <div
      className="flex flex-1 flex-col"
      onTouchStart={(e) => setTouchX(e.touches[0]!.clientX)}
      onTouchEnd={(e) => {
        if (touchX === null) return;
        const dx = e.changedTouches[0]!.clientX - touchX;
        setTouchX(null);
        if (Math.abs(dx) < 40) return;
        // In Arabic the next slide is to the left, so a swipe right moves forward.
        const forward = dir === "rtl" ? dx > 0 : dx < 0;
        if (forward) {
          if (last) onDone();
          else go(i + 1);
        } else go(i - 1);
      }}
    >
      <div className="flex h-11 items-center justify-between">
        {i > 0 ? (
          <button className="icon-btn" aria-label="Back" onClick={() => go(i - 1)}>
            <Icon name={dir === "rtl" ? "right" : "left"} />
          </button>
        ) : (
          <span className="size-11" />
        )}
        <button className="h-11 px-2 text-sm font-semibold text-muted" onClick={onDone}>
          {t("intro.skip")}
        </button>
      </div>
      <div className="flex flex-1 items-center justify-center py-6" aria-hidden>
        <Art kind={s.art} />
      </div>
      <div aria-live="polite">
        <h1 className="text-[28px] font-bold leading-9 tracking-tight">{t(s.title)}</h1>
        <p className="mt-2 min-h-12 text-base text-muted">{t(s.text)}</p>
      </div>
      <div className="mb-5 mt-6 flex justify-center gap-2" role="tablist" aria-label="Intro">
        {SLIDES.map((_, n) => (
          <button
            key={n}
            role="tab"
            aria-selected={n === i}
            aria-label={`${n + 1} / ${SLIDES.length}`}
            onClick={() => go(n)}
            className={`h-2 rounded-full transition-all ${n === i ? "w-6 bg-ink" : "w-2 bg-line"}`}
          />
        ))}
      </div>
      <button className="btn-primary w-full" onClick={() => (last ? onDone() : go(i + 1))}>
        {last ? t("intro.done") : t("intro.next")}
      </button>
    </div>
  );
}

const ROLES: { id: "personal" | "business" | "home"; icon: IconName; title: TKey; text: TKey }[] = [
  { id: "personal", icon: "user", title: "role.personal", text: "role.personal.text" },
  { id: "business", icon: "store", title: "role.business", text: "role.business.text" },
  { id: "home", icon: "home", title: "role.home", text: "role.home.text" },
];

function RoleStep({ onDone }: { onDone: (role: "personal" | "business" | "home") => void }) {
  const { t } = useLang();
  const [pick, setPick] = useState<"personal" | "business" | "home">(prefs.get().role ?? "personal");
  return (
    <>
      <Logo />
      <div className="flex flex-1 flex-col gap-5 pt-6">
        <div>
          <h1 className="text-[26px] font-bold leading-8">{t("role.title")}</h1>
          <p className="mt-1 text-sm text-muted">{t("role.sub")}</p>
        </div>
        <div role="radiogroup" aria-label={t("role.title")} className="flex flex-col gap-2.5">
          {ROLES.map((r) => {
            const on = pick === r.id;
            return (
              <button
                key={r.id}
                role="radio"
                aria-checked={on}
                onClick={() => setPick(r.id)}
                className={`flex items-start gap-3.5 rounded-2xl bg-white p-4 text-start ${on ? "border-2 border-ink" : "border border-line"}`}
              >
                <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-fill">
                  <Icon name={r.icon} size={22} />
                </span>
                <span className="flex-1">
                  <span className="block font-semibold">{t(r.title)}</span>
                  <span className="block text-sm text-muted">{t(r.text)}</span>
                </span>
                <span className={`mt-0.5 flex size-[22px] items-center justify-center rounded-full border-2 ${on ? "border-ink" : "border-[#C7C7C7]"}`}>
                  {on && <span className="size-2.5 rounded-full bg-ink" />}
                </span>
              </button>
            );
          })}
        </div>
      </div>
      <button className="btn-primary mt-6 w-full" onClick={() => onDone(pick)}>
        {t("role.continue")}
      </button>
    </>
  );
}

type ArtKind = "welcome" | "discover" | "reviews" | "connect" | "moment";

function Card({ className = "", children }: { className?: string; children: ReactNode }) {
  return <div className={`rounded-[18px] border border-line bg-white p-4 shadow-[0_12px_32px_rgba(0,0,0,.10)] ${className}`}>{children}</div>;
}

function Row({ initials, name, sub, tint = "bg-fill" }: { initials: string; name: string; sub: string; tint?: string }) {
  return (
    <div className="flex items-center gap-3" dir="ltr">
      <span className={`flex size-11 shrink-0 items-center justify-center rounded-full font-bold ${tint}`}>{initials}</span>
      <div className="min-w-0 text-left">
        <div className="truncate font-semibold">{name}</div>
        <div className="truncate text-[13px] text-muted">{sub}</div>
      </div>
    </div>
  );
}

/** Simple drawings in the app's own card style, one per intro screen. Example names only. */
function Art({ kind }: { kind: ArtKind }) {
  switch (kind) {
    case "welcome":
      return (
        <div className="relative">
          <div className="absolute h-40 w-64 -translate-x-4 -translate-y-8 -rotate-6 rounded-[18px] bg-fill" />
          <Card className="relative w-[290px]">
            <Row initials="HH" name="Hill Honey Co." sub="Raw honey · Home business" tint="bg-brand-tint text-brand-ink" />
            <div className="mt-3 flex gap-1.5" dir="ltr">
              <span className="badge-met">
                <Icon name="people" size={14} />
                Met in person
              </span>
              <span className="badge-plain">92% felt good</span>
            </div>
            <div className="mt-3 flex gap-2" dir="ltr">
              {(["heart", "chat", "receipt"] as IconName[]).map((n) => (
                <span key={n} className="flex h-9 flex-1 items-center justify-center rounded-full bg-fill">
                  <Icon name={n} size={18} />
                </span>
              ))}
            </div>
          </Card>
        </div>
      );
    case "discover":
      return (
        <div className="relative h-56 w-[290px] rounded-[22px] bg-brand-tint" dir="ltr">
          <div className="absolute inset-0 opacity-40 [background-image:linear-gradient(#fff_1px,transparent_1px),linear-gradient(90deg,#fff_1px,transparent_1px)] [background-size:28px_28px]" />
          {[
            { x: "18%", y: "22%", i: "store" },
            { x: "62%", y: "16%", i: "home" },
            { x: "40%", y: "52%", i: "calendar" },
            { x: "74%", y: "60%", i: "store" },
          ].map((p, n) => (
            <span key={n} className="absolute flex size-11 items-center justify-center rounded-full bg-white text-brand-ink shadow-md" style={{ left: p.x, top: p.y }}>
              <Icon name={p.i as IconName} size={20} />
            </span>
          ))}
          <span className="absolute bottom-4 left-4 flex size-5 items-center justify-center rounded-full bg-brand ring-4 ring-white" />
        </div>
      );
    case "reviews":
      return (
        <Card className="w-[290px]">
          <Row initials="LC" name="Lima Ceramics" sub="Pottery studio" />
          <div className="mt-4 h-3 w-full overflow-hidden rounded-full bg-fill" dir="ltr">
            <div className="h-full w-[88%] rounded-full bg-brand" />
          </div>
          <div className="mt-2 flex justify-between text-[13px]" dir="ltr">
            <b>88% felt good</b>
            <span className="text-muted">41 real visitors</span>
          </div>
          <div className="mt-3 flex items-center gap-1.5" dir="ltr">
            <span className="badge-met">
              <Icon name="verified" size={14} />
              Only people who visited
            </span>
          </div>
        </Card>
      );
    case "connect":
      return (
        <Card className="w-[290px]">
          <Row initials="NB" name="Noor Bakes" sub="Cakes to order" tint="bg-moment-tint text-moment-ink" />
          <div className="mt-4 grid grid-cols-2 gap-2" dir="ltr">
            {[
              ["heart", "Follow"],
              ["chat", "Chat"],
              ["receipt", "Order"],
              ["people", "Partner"],
            ].map(([i, l]) => (
              <span key={l} className="flex h-10 items-center justify-center gap-1.5 rounded-xl bg-fill text-sm font-semibold">
                <Icon name={i as IconName} size={18} />
                {l}
              </span>
            ))}
          </div>
        </Card>
      );
    case "moment":
      return (
        <div className="relative">
          <span className="absolute -left-6 -top-6 flex size-16 items-center justify-center rounded-2xl bg-ink text-white shadow-lg" dir="ltr">
            <Icon name="qr" size={34} />
          </span>
          <Card className="w-[280px]">
            <Row initials="SA" name="Sara A." sub="Met today" />
            <div className="mt-3 flex items-center gap-2.5 rounded-xl bg-moment-tint p-2.5 text-moment-ink" dir="ltr">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-white/70">
                <Icon name="camera" size={20} />
              </span>
              <div className="text-left text-[13px]">
                <div className="font-semibold">Your moment</div>
                <div className="flex items-center gap-1">
                  <Icon name="mic" size={14} /> 0:12 · <Icon name="tag" size={14} /> AED 45
                </div>
              </div>
            </div>
          </Card>
        </div>
      );
  }
}
