import { useRouteError } from "react-router";
import { isStaleVersionError, reloadForNewVersion } from "../lib/updates";
import { Icon } from "./Icon";

/**
 * Shown instead of a broken screen. When the cause is an old version of the app asking for files
 * that a newer version replaced, it reloads into the new version by itself (once), so most people
 * only see "Updating" for a moment.
 */
export function RouteError() {
  const err = useRouteError();
  const stale = isStaleVersionError(err);
  const reloading = stale && reloadForNewVersion();
  if (!stale) console.error(err);
  return (
    <div className="mx-auto flex min-h-dvh max-w-[480px] flex-col items-center justify-center gap-3 bg-white px-8 text-center">
      <span className="grid size-14 place-items-center rounded-full bg-fill text-brand">
        <Icon name={stale ? "sync" : "info"} size={28} />
      </span>
      <h1 className="text-xl font-bold">{stale ? "Updating LetsCatchup" : "Something went wrong"}</h1>
      <p className="text-sm text-muted">
        {reloading
          ? "A new version is ready. Opening it now."
          : stale
            ? "A new version is ready. Tap Reload to open it."
            : "This screen didn't load. Reloading usually fixes it."}
      </p>
      {!stale && err != null && (
        <p className="break-all text-[11px] text-muted" aria-label="Error details">
          {err instanceof Error ? err.message : String((err as { statusText?: string })?.statusText ?? err)}
        </p>
      )}
      {!reloading && (
        <div className="mt-2 flex w-full flex-col gap-2">
          <button className="btn-primary" onClick={() => location.reload()}>
            Reload
          </button>
          <a href="/home" className="btn-secondary">
            Go to Home
          </a>
        </div>
      )}
    </div>
  );
}
