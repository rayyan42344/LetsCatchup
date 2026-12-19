import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { ProfileAvatar } from "../components/contact";
import { Icon } from "../components/Icon";
import { Sheet } from "../components/Sheet";
import { ErrorNote, Spinner, TopBar, toast } from "../components/ui";
import { activeProfile, api } from "../lib/api";
import { showTipsAgain } from "../components/Tip";
import { useLang } from "../lib/i18n";
import { useSession } from "../lib/session";
import { BUILD_TIME, checkForUpdate } from "../lib/updates";
import { InstallSteps } from "../components/Install";
import { SignOutButton } from "../components/SignOut";

type Mini = { id: string; username: string; name: string; kind: "personal" | "business" | "home"; logoKey?: string };

/** S-01..S-03: blocked people, download my data, delete my account, and the legal pages. */
export default function Settings() {
  const { user, profile } = useSession();
  const qc = useQueryClient();
  const nav = useNavigate();
  const [confirm, setConfirm] = useState(false);
  const [typed, setTyped] = useState("");
  const blocked = useQuery({ queryKey: ["blocks", profile?.id], queryFn: () => api<{ blocked: Mini[] }>("/blocks") });
  const unblock = useMutation({
    mutationFn: (username: string) => api(`/blocks/${encodeURIComponent(username)}`, { method: "DELETE" }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["blocks"] });
      qc.invalidateQueries({ queryKey: ["page"] });
      toast("Unblocked");
    },
  });
  const remove = useMutation({
    mutationFn: () => api("/account", { method: "DELETE" }),
    onSuccess: () => {
      activeProfile.set(null);
      qc.clear();
      nav("/", { replace: true });
      location.reload();
    },
  });

  return (
    <div className="pb-10">
      <TopBar back title="Account" />
      <AppPrefs />
      <section className="px-4" aria-labelledby="bl-h">
        <h2 id="bl-h" className="pt-2 font-bold">
          Blocked{profile ? ` by ${profile.username}` : ""}
        </h2>
        {blocked.isPending ? (
          <Spinner />
        ) : blocked.data?.blocked.length ? (
          <ul className="mt-1">
            {blocked.data.blocked.map((b) => (
              <li key={b.id} className="flex min-h-14 items-center gap-3">
                <ProfileAvatar profile={b} name={b.name} size={40} />
                <span className="min-w-0 flex-1 truncate font-semibold">{b.name}</span>
                <button className="btn-secondary h-9 px-4 text-sm" onClick={() => unblock.mutate(b.username)} disabled={unblock.isPending}>
                  Unblock
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="pt-1 text-sm text-muted">No one. You can block someone from the ••• menu on their page.</p>
        )}
        <ErrorNote error={blocked.error ?? unblock.error} />
      </section>

      <nav className="mt-6 divide-y divide-line border-y border-line" aria-label="Your data">
        <a href="/api/account/export" download className="flex min-h-14 items-center gap-3.5 px-4">
          <Icon name="download" />
          <span className="flex-1">
            <span className="block font-medium">Download my data</span>
            <span className="block text-[13px] text-muted">Every profile, contact, moment and order, as a file</span>
          </span>
        </a>
        <Link to="/legal/privacy" className="flex min-h-14 items-center gap-3.5 px-4">
          <Icon name="lock" />
          <span className="flex-1 font-medium">Privacy policy</span>
          <Icon name="right" size={18} />
        </Link>
        <Link to="/legal/terms" className="flex min-h-14 items-center gap-3.5 px-4">
          <Icon name="doc" />
          <span className="flex-1 font-medium">Terms of use</span>
          <Icon name="right" size={18} />
        </Link>
        {user?.admin && (
          <Link to="/admin/reports" className="flex min-h-14 items-center gap-3.5 px-4">
            <Icon name="flag" />
            <span className="flex-1 font-medium">Review reports</span>
            <Icon name="right" size={18} />
          </Link>
        )}
      </nav>

      <div className="mt-8 px-4">
        {user?.demo ? (
          <p className="rounded-xl bg-fill px-3 py-2.5 text-sm text-ink">
            This is a shared demo account. Anyone who tries the app can sign in to it, so they see what you post and save here. It can't be deleted.
          </p>
        ) : (
          <button className="btn w-full text-error" onClick={() => setConfirm(true)}>
            <Icon name="trash" size={18} />
            Delete my account
          </button>
        )}
        <p className="mt-1 text-center text-xs text-muted">Signed in as {user?.email}</p>
        <SignOutButton className="mt-2 w-full" />
      </div>

      {confirm && (
        <Sheet title="Delete your account?" onClose={() => setConfirm(false)}>
          <p className="text-sm">
            This deletes every profile on this account, with its contacts, moments, posts, orders and photos. It can't be undone. Download your data first if you want a copy.
          </p>
          <label className="label mt-4" htmlFor="del">
            Type DELETE to confirm
          </label>
          <input id="del" className="field" autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value)} />
          <ErrorNote error={remove.error} />
          <button className="btn mt-3 w-full bg-error text-white" disabled={typed.trim().toUpperCase() !== "DELETE" || remove.isPending} onClick={() => remove.mutate()}>
            {remove.isPending ? "Deleting…" : "Delete everything"}
          </button>
        </Sheet>
      )}
    </div>
  );
}

interface Report {
  id: string;
  reporter_profile_id: string | null;
  target_type: "profile" | "post" | "moment";
  target_id: string;
  reason: string;
  status: string;
  created_at: number;
}

/** Admin-only list of reports (S-05). The API refuses anyone not in ADMIN_EMAILS. */
export function AdminReports() {
  const qc = useQueryClient();
  const [status, setStatus] = useState<"open" | "resolved">("open");
  const q = useQuery({ queryKey: ["admin-reports", status], queryFn: () => api<{ reports: Report[] }>(`/admin/reports?status=${status}`) });
  const resolve = useMutation({
    mutationFn: (id: string) => api(`/admin/reports/${id}/resolve`, { method: "POST" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin-reports"] }),
  });
  return (
    <div className="pb-8">
      <TopBar back title="Reports" />
      <div className="mx-4 grid grid-cols-2 rounded-xl bg-fill p-1" role="group" aria-label="Show">
        {(["open", "resolved"] as const).map((s) => (
          <button key={s} aria-pressed={status === s} className={`h-9 rounded-lg text-sm font-semibold capitalize ${status === s ? "bg-white shadow-sm" : "text-muted"}`} onClick={() => setStatus(s)}>
            {s}
          </button>
        ))}
      </div>
      {q.isPending ? (
        <Spinner />
      ) : q.error ? (
        <div className="p-4">
          <ErrorNote error={q.error} />
        </div>
      ) : q.data.reports.length === 0 ? (
        <p className="p-4 text-sm text-muted">Nothing here.</p>
      ) : (
        <ul className="mt-2 divide-y divide-line">
          {q.data.reports.map((r) => (
            <li key={r.id} className="flex flex-col gap-1 px-4 py-3">
              <span className="text-xs font-semibold uppercase text-muted">
                {r.target_type} · {new Date(r.created_at).toLocaleString()}
              </span>
              <span className="text-sm">{r.reason}</span>
              <span className="break-all text-xs text-muted">Target id: {r.target_id}</span>
              {r.status === "open" && (
                <button className="btn-secondary mt-1 h-9 self-start px-4 text-sm" onClick={() => resolve.mutate(r.id)} disabled={resolve.isPending}>
                  Mark resolved
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Language for the first-start screens and tips, and a way to see the tips again. */
function AppPrefs() {
  const { lang, setLang, t } = useLang();
  const [installOpen, setInstallOpen] = useState(false);
  return (
    <section className="px-4 pb-4" aria-labelledby="app-h">
      <h2 id="app-h" className="pt-2 font-bold">
        App
      </h2>
      <div role="group" aria-label="Language" className="mt-2 grid grid-cols-2 rounded-xl bg-fill p-1">
        {(
          [
            ["en", "English"],
            ["ar", "العربية"],
          ] as const
        ).map(([id, label]) => (
          <button key={id} lang={id} aria-pressed={lang === id} className={`h-10 rounded-lg text-sm font-semibold ${lang === id ? "bg-white shadow-sm" : "text-muted"}`} onClick={() => setLang(id)}>
            {label}
          </button>
        ))}
      </div>
      <p className="mt-1.5 text-xs text-muted">Arabic covers the welcome screens and tips for now.</p>
      <button
        className="mt-2 flex min-h-12 w-full items-center gap-3 text-left"
        onClick={() => {
          showTipsAgain();
          toast("Tips will show again");
        }}
      >
        <Icon name="info" />
        <span className="flex-1 font-medium">Show tips again</span>
      </button>
      <button className="flex min-h-12 w-full items-center gap-3 text-left" onClick={() => setInstallOpen(true)}>
        <Icon name="download" />
        <span className="flex-1 font-medium">{t("install.title")}</span>
      </button>
      {installOpen && (
        <Sheet title={t("install.title")} onClose={() => setInstallOpen(false)}>
          <InstallSteps />
        </Sheet>
      )}
      <button
        className="flex min-h-12 w-full items-center gap-3 text-left"
        onClick={async () => {
          toast("Checking for a new version");
          await checkForUpdate();
        }}
      >
        <Icon name="sync" />
        <span className="flex-1">
          <span className="block font-medium">Check for updates</span>
          {BUILD_TIME && <span className="block text-xs text-muted">This version: {new Date(BUILD_TIME).toLocaleString()}</span>}
        </span>
      </button>
    </section>
  );
}
