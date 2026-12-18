import { useLang, type TKey } from "../lib/i18n";
import { useSession } from "../lib/session";
import { useWide } from "../lib/wide";
import { Icon, type IconName } from "./Icon";
import { QrImage } from "./QrImage";

const POINTS: { icon: IconName; title: TKey; text: TKey }[] = [
  { icon: "explore", title: "intro.1.title", text: "intro.1.text" },
  { icon: "star", title: "intro.2.title", text: "intro.2.text" },
  { icon: "chat", title: "intro.3.title", text: "intro.3.text" },
  { icon: "scan", title: "intro.4.title", text: "intro.4.text" },
];

/** Classes for a first-start screen's column: centred on phones, on the right beside the panel on a laptop. */
export const INTRO_COLUMN = "lg:ml-auto lg:mr-10";

/**
 * On a laptop, the first-start screens (language, welcome, sign-in, setup) sit on the right and this
 * panel fills the left: what LetsCatchup is, and a QR to carry on on a phone. Nothing on phones.
 */
export function WideIntro() {
  const wide = useWide();
  const { t, dir, lang } = useLang();
  const { loading } = useSession();
  // Wait for the account check, so someone already signed in goes straight on without the panel flashing.
  if (!wide || loading) return null;
  return (
    <aside dir={dir} lang={lang} aria-label="About LetsCatchup" className="fixed inset-y-0 left-0 right-[560px] flex flex-col overflow-y-auto bg-brand-tint px-12 py-10 xl:px-20">
      <img src="/brand/lockup-light.svg" alt="LetsCatchup" className="block h-9 w-auto self-start" />
      <div className="my-auto max-w-[560px] py-10">
        <h2 className="text-[40px] font-bold leading-[46px] tracking-tight">{t("welcome.tagline")}</h2>
        <p className="mt-4 text-[17px] leading-7 text-subtle">{t("welcome.line")}</p>
        <ul className="mt-9 grid grid-cols-2 gap-x-8 gap-y-6">
          {POINTS.map((p) => (
            <li key={p.title} className="flex gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-white text-brand">
                <Icon name={p.icon} size={20} />
              </span>
              <span>
                <b className="block text-[15px]">{t(p.title)}</b>
                <span className="text-sm text-muted">{t(p.text)}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>
      <div className="flex max-w-[420px] items-center gap-4 self-start rounded-2xl bg-white p-4">
        <QrImage url={location.origin} size={88} label="QR code to open LetsCatchup on your phone" />
        <span>
          <b className="block">{t("wide.phone")}</b>
          <span className="text-sm text-muted">{t("wide.phoneSub")}</span>
        </span>
      </div>
    </aside>
  );
}
