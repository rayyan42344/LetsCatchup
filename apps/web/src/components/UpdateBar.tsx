import { applyUpdate, useUpdateReady } from "../lib/updates";

/** Shown only when a new version arrived while someone was typing, so nothing is lost by reloading. */
export function UpdateBar() {
  const ready = useUpdateReady();
  if (!ready) return null;
  return (
    <div
      role="status"
      className="fixed inset-x-0 bottom-[calc(58px+env(safe-area-inset-bottom))] z-40 mx-auto flex max-w-[456px] lg:bottom-6 items-center gap-3 rounded-2xl bg-ink px-4 py-3 text-white shadow-lg"
    >
      <span className="flex-1 text-sm font-semibold">A new version of LetsCatchup is ready</span>
      <button className="h-9 rounded-full bg-white px-4 text-sm font-semibold text-ink" onClick={applyUpdate}>
        Update
      </button>
    </div>
  );
}
