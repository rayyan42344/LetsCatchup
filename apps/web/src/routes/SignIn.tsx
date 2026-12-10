import { useMutation } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { ErrorNote, TopBar } from "../components/ui";
import { api } from "../lib/api";
import { useSession } from "../lib/session";

export default function SignIn() {
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"email" | "code">("email");
  const [devCode, setDevCode] = useState<string | null>(null);
  const { refresh } = useSession();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const next = params.get("next") ?? "/home";

  const request = useMutation({
    mutationFn: () => api<{ ok: true; devCode?: string }>("/auth/request-code", { body: { email } }),
    onSuccess: (r) => {
      setDevCode(r.devCode ?? null);
      setStep("code");
    },
  });
  const verify = useMutation({
    mutationFn: () => api("/auth/verify", { body: { email, code } }),
    onSuccess: async () => {
      await refresh();
      nav(/^\/(?!\/)/.test(next) ? next : "/home", { replace: true });
    },
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (step === "email") request.mutate();
    else verify.mutate();
  };

  return (
    <div className="mx-auto min-h-full max-w-[480px]">
      <TopBar back={step === "code" ? undefined : "/"} title="" />
      <form onSubmit={submit} className="flex flex-col gap-4 px-5 pt-2">
        {step === "email" ? (
          <>
            <h1 className="text-[26px] font-bold leading-8">What's your email?</h1>
            <p className="-mt-2 text-sm text-muted">We'll send a code to sign you in. New here? This creates your account.</p>
            <label>
              <span className="label">Email</span>
              <input className="field" type="email" inputMode="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
            </label>
            <ErrorNote error={request.error} />
            <button className="btn-primary w-full" disabled={request.isPending || !email}>
              {request.isPending ? "Sending…" : "Send code"}
            </button>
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
    </div>
  );
}
