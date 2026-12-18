import { useMutation, useQuery } from "@tanstack/react-query";
import { INTRO_COLUMN } from "../components/WideIntro";
import { useState, type FormEvent, type ReactNode } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { ErrorNote, TopBar } from "../components/ui";
import { api } from "../lib/api";
import { useLang } from "../lib/i18n";
import { useSession } from "../lib/session";

/**
 * Email, then the 6-digit code. Used by the sign-in page and by the sign-in sheet.
 * The same email and code create an account for a new address, so "Create an account"
 * only changes the wording; whoever is new sets up their profile right after the code.
 */
export function SignInForm({
  title,
  sub,
  newTitle,
  newSub,
  startNew = false,
  onDone,
  onBackToStart,
}: {
  title: ReactNode;
  sub?: ReactNode;
  /** With these, the form offers "New to LetsCatchup? Create an account" and back. */
  newTitle?: ReactNode;
  newSub?: ReactNode;
  startNew?: boolean;
  onDone: () => void | Promise<void>;
  onBackToStart?: () => void;
}) {
  const { t, dir } = useLang();
  const [isNew, setIsNew] = useState(startNew && !!newTitle);
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"email" | "code">("email");
  const [devCode, setDevCode] = useState<string | null>(null);
  const { refresh } = useSession();

  const request = useMutation({
    mutationFn: async () => {
      const r = await api<{ ok: true; devCode?: string; signedIn?: boolean }>("/auth/request-code", { body: { email } });
      // A demo address signs straight in, with no code.
      if (r.signedIn) await refresh();
      return r;
    },
    onSuccess: (r) => {
      if (r.signedIn) return void onDone();
      setDevCode(r.devCode ?? null);
      setStep("code");
    },
  });
  const demo = useQuery({
    queryKey: ["demo-accounts"],
    queryFn: () => api<{ enabled: boolean; accounts: { kind: "personal" | "business"; email: string }[] }>("/auth/demo"),
    staleTime: 5 * 60_000,
  });
  const tryDemo = useMutation({
    mutationFn: async (kind: "personal" | "business") => {
      await api("/auth/demo", { body: { kind } });
      await refresh();
    },
    onSuccess: () => onDone(),
  });
  const busy = request.isPending || tryDemo.isPending;
  const verify = useMutation({
    mutationFn: async () => {
      await api("/auth/verify", { body: { email, code } });
      await refresh();
    },
    onSuccess: () => onDone(),
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (step === "email") request.mutate();
    else verify.mutate();
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      {step === "email" ? (
        <>
          <h1 className="text-[26px] font-bold leading-8">{isNew ? newTitle : title}</h1>
          {(isNew ? newSub : sub) && <p className="-mt-2 text-sm text-muted">{isNew ? newSub : sub}</p>}
          <label>
            <span className="label">Email</span>
            <input className="field" type="email" inputMode="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
          </label>
          <ErrorNote error={request.error} />
          <button className="btn-primary w-full" disabled={busy || !email}>
            {request.isPending ? "Sending…" : "Send code"}
          </button>
          {newTitle && (
            <p dir={dir} className="text-center text-sm text-muted">
              {isNew ? t("signin.haveAsk") : t("signin.newAsk")}{" "}
              <button
                type="button"
                className="font-semibold text-brand underline-offset-2 hover:underline"
                onClick={() => {
                  request.reset();
                  setIsNew(!isNew);
                }}
              >
                {isNew ? t("signin.haveLink") : t("signin.newLink")}
              </button>
            </p>
          )}
          {onBackToStart && (
            <button type="button" className="btn text-muted" onClick={onBackToStart}>
              Not now
            </button>
          )}
          {demo.data?.enabled && demo.data.accounts.length > 0 && (
            <div className="mt-2 border-t border-line pt-4">
              <p className="text-sm font-semibold">Just trying it out?</p>
              <p className="text-sm text-muted">Use a ready-made demo account. No email needed.</p>
              <div className="mt-3 grid grid-cols-2 gap-2">
                {demo.data.accounts.map((a) => (
                  <button key={a.kind} type="button" className="btn-secondary h-11 w-full justify-center text-[15px]" disabled={busy} onClick={() => tryDemo.mutate(a.kind)}>
                    {tryDemo.isPending && tryDemo.variables === a.kind ? "Signing in…" : a.kind === "personal" ? "Personal" : "Business"}
                  </button>
                ))}
              </div>
              <ErrorNote error={tryDemo.error} />
            </div>
          )}
        </>
      ) : (
        <>
          <h1 className="text-[26px] font-bold leading-8">Enter your code</h1>
          <p className="-mt-2 text-sm text-muted">
            Sent to <b className="text-ink">{email}</b>. It works for 10 minutes.
          </p>
          {devCode && (
            <p className="rounded-xl bg-fill px-3 py-2.5 text-sm text-ink">
              Test mode: your code is <b>{devCode}</b>
            </p>
          )}
          <label>
            <span className="label">6-digit code</span>
            <input
              className="field text-center text-2xl tracking-[0.4em]"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="\d{6}"
              maxLength={6}
              required
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
              autoFocus
            />
          </label>
          <ErrorNote error={verify.error} />
          <button className="btn-primary w-full" disabled={verify.isPending || code.length !== 6}>
            {verify.isPending ? "Checking…" : "Continue"}
          </button>
          <button type="button" className="btn text-brand" onClick={() => { setCode(""); setStep("email"); }}>
            Use a different email
          </button>
        </>
      )}
    </form>
  );
}

export default function SignIn() {
  const nav = useNavigate();
  const [params] = useSearchParams();
  const next = params.get("next") ?? "/home";
  const startNew = params.get("new") === "1";
  const { t, dir } = useLang();
  return (
    <div className={`mx-auto min-h-full max-w-[480px] ${INTRO_COLUMN}`}>
      <TopBar back={true} title="" />
      <div className="px-5 pt-2">
        <SignInForm
          title={<span dir={dir}>{t("signin.title")}</span>}
          sub={<span dir={dir}>{t("signin.sub")}</span>}
          newTitle={<span dir={dir}>{t("signin.newTitle")}</span>}
          newSub={<span dir={dir}>{t("signin.newSub")}</span>}
          startNew={startNew}
          onDone={() => nav(/^\/(?!\/)/.test(next) ? next : "/home", { replace: true })}
        />
      </div>
    </div>
  );
}
