import { useEffect, useState } from "react";
import { useLang } from "../lib/i18n";
import { bannerAllowed, currentPlatform, dismissBanner, promptInstall, useCanPromptInstall, type InstallPlatform } from "../lib/install";
import { usePrefs } from "../lib/prefs";
import { useUpdateReady } from "../lib/updates";
import { Icon } from "./Icon";
import { Sheet } from "./Sheet";

/** iOS's Share symbol: a square with an arrow up, so people spot the same button in Safari. */
function ShareSymbol() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="inline-block align-[-3px]">
      <path d="M12 3v12M8 7l4-4 4 4M5 11v8a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-8" />
    </svg>
  );
}

/** The steps for this phone, in the chosen language. Used by the banner's sheet and by Settings. */
export function InstallSteps({ platform = currentPlatform() }: { platform?: InstallPlatform }) {
  const { t, dir, lang } = useLang();
  const canPrompt = useCanPromptInstall();
  if (platform === "installed" || platform === "desktop")
    return (
      <p dir={dir} lang={lang} className="pb-2 text-center text-sm text-muted">
        {t(platform === "installed" ? "install.installed" : "install.desktop")}
      </p>
    );
  const ios = platform === "ios" || platform === "ios-inapp";
  const steps = ios ? (["install.ios.1", "install.ios.2", "install.ios.3"] as const) : (["install.android.1", "install.android.2", "install.android.3"] as const);
  return (
    <div dir={dir} lang={lang} className="flex flex-col gap-3 pb-2">
      {platform === "ios-inapp" && <p className="rounded-xl bg-brand-tint p-3 text-sm text-brand-ink">{t("install.iosInapp")}</p>}
      {platform === "android-inapp" && <p className="rounded-xl bg-brand-tint p-3 text-sm text-brand-ink">{t("install.androidInapp")}</p>}
      {platform === "android" && canPrompt && (
        <button className="btn-primary w-full" onClick={() => void promptInstall()}>
          <Icon name="download" size={18} />
          {t("install.install")}
        </button>
      )}
      <ol className="flex flex-col gap-3">
        {steps.map((k, i) => (
          <li key={k} className="flex gap-3 text-sm">
            <span className="grid size-6 shrink-0 place-items-center rounded-full bg-ink text-xs font-bold text-white">{i + 1}</span>
            <span className="leading-5">
              {t(k)} {ios && i === 0 && <ShareSymbol />}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/**
 * A small bar above the tabs for people using the site in a phone browser. Waits a few seconds so it
 * never greets a first visit, and stays away for two weeks once closed. Never shown in the installed app.
 */
export function InstallBanner() {
  const { t, dir, lang } = useLang();
  const p = usePrefs();
  const updating = useUpdateReady();
  const canPrompt = useCanPromptInstall();
  const [platform] = useState(currentPlatform);
  const [due, setDue] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setDue(true), 6000);
    return () => clearTimeout(id);
  }, []);
  if (!bannerAllowed(platform, p.installDismissedAt) || updating) return null;
  return (
    <>
      {due && !open && (
        <div
          role="region"
          aria-label={t("install.banner")}
          dir={dir}
          lang={lang}
          className="fixed inset-x-3 bottom-[calc(58px+env(safe-area-inset-bottom))] z-40 mx-auto flex max-w-[456px] items-center gap-3 rounded-2xl border border-line bg-white p-3 shadow-lg lg:bottom-6 lg:start-[244px]"
        >
          <img src="/icon-192.png" alt="" className="size-10 rounded-xl" />
          <span className="min-w-0 flex-1">
            <b className="block text-sm">{t("install.banner")}</b>
            <span className="text-xs text-muted">{t("install.bannerSub")}</span>
          </span>
          <button
            className="btn-primary h-9 px-3 text-sm"
            onClick={async () => {
              if (platform === "android" && canPrompt) {
                if (await promptInstall()) dismissBanner();
              } else setOpen(true);
            }}
          >
            {platform === "android" && canPrompt ? t("install.install") : t("install.how")}
          </button>
          <button className="icon-btn -m-2 size-9" aria-label={t("install.close")} onClick={dismissBanner}>
            <Icon name="x" size={18} />
          </button>
        </div>
      )}
      {open && (
        <Sheet title={t("install.title")} onClose={() => setOpen(false)}>
          <InstallSteps platform={platform} />
        </Sheet>
      )}
    </>
  );
}
