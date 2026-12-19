import { useEffect, useSyncExternalStore } from "react";
import { useLang, type TKey } from "../lib/i18n";
import { prefs, usePrefs } from "../lib/prefs";
import { Icon } from "./Icon";

export type TipId = "scanner" | "moment" | "audience" | "feeling" | "wallet" | "ordering" | "orders" | "posts" | "postsPersonal" | "paper" | "partner";

// Tips that want to show, in the order they appeared. Only the first one shows, so there is
// never more than one tip on screen; dismissing it lets the next one through.
let waiting: TipId[] = [];
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
const firstWaiting = () => waiting[0] ?? null;

/** A one-line first-time tip. "Got it" hides it for good; Settings can bring tips back. */
export function Tip({ id, className = "" }: { id: TipId; className?: string }) {
  const { t, dir, lang } = useLang();
  const p = usePrefs();
  const done = !!p.tipsDone?.includes(id);
  useEffect(() => {
    if (done) return;
    waiting = [...waiting, id];
    emit();
    return () => {
      const i = waiting.indexOf(id);
      if (i >= 0) waiting = [...waiting.slice(0, i), ...waiting.slice(i + 1)];
      emit();
    };
  }, [id, done]);
  const first = useSyncExternalStore(subscribe, firstWaiting, firstWaiting);
  if (done || first !== id) return null;
  return (
    <div role="note" dir={dir} lang={lang} className={`flex items-start gap-2.5 rounded-2xl bg-ink px-3.5 py-3 text-sm text-white shadow-lg ${className}`}>
      <Icon name="info" size={18} className="mt-0.5 shrink-0" />
      <span className="flex-1 leading-5">{t(`tip.${id}` as TKey)}</span>
      <button className="-my-1 shrink-0 rounded-full bg-white/15 px-3 py-1 text-[13px] font-semibold" onClick={() => prefs.set({ tipsDone: [...(prefs.get().tipsDone ?? []), id] })}>
        {t("tip.got")}
      </button>
    </div>
  );
}

export const showTipsAgain = () => prefs.set({ tipsDone: [] });
