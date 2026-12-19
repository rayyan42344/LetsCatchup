import type { OwnProfile } from "@lcu/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createContext, useCallback, useContext, useState, type FormEvent, type ReactNode } from "react";
import { Sheet } from "../components/Sheet";
import { ErrorNote } from "../components/ui";
import { SignInForm } from "../routes/SignIn";
import { activeProfile, api, ApiError } from "./api";
import { suggestUsername } from "./format";
import { useLang } from "./i18n";
import { prefs } from "./prefs";
import { useSession } from "./session";

/**
 * People can look around without an account. When they try something that needs one (save,
 * follow, order…), a sheet asks them to sign in, names what they were doing, and then does it.
 */
/** needProfile false: an account is enough (a new business makes its own page right after). */
type Gate = (label: string, action: () => void, opts?: { needProfile?: boolean }) => void;
const Ctx = createContext<Gate>((_, action) => action());

interface Me {
  user: { id: string } | null;
  profiles: OwnProfile[];
}

export function GateProvider({ children }: { children: ReactNode }) {
  const { user, profile } = useSession();
  const [pending, setPending] = useState<{ label: string; action: () => void; needProfile: boolean } | null>(null);
  const gate = useCallback<Gate>(
    (label, action, opts) => {
      const needProfile = opts?.needProfile ?? true;
      if (user && (profile || !needProfile)) action();
      else setPending({ label, action, needProfile });
    },
    [user, profile],
  );
  return (
    <Ctx.Provider value={gate}>
      {children}
      {pending && (
        <SignInSheet
          label={pending.label}
          needProfile={pending.needProfile}
          onClose={() => setPending(null)}
          onDone={() => {
            const run = pending.action;
            setPending(null);
            run();
          }}
        />
      )}
    </Ctx.Provider>
  );
}

export const useGate = () => useContext(Ctx);

function SignInSheet({ label, needProfile, onClose, onDone }: { label: string; needProfile: boolean; onClose: () => void; onDone: () => void }) {
  const qc = useQueryClient();
  const { user } = useSession();
  const { t } = useLang();
  // Signed in but no profile yet (they left onboarding): go straight to the name.
  const [needName, setNeedName] = useState(!!user);

  const afterSignIn = () => {
    const me = qc.getQueryData<Me>(["me"]);
    const profiles = me?.profiles ?? [];
    if (!needProfile && !profiles.length) return onDone();
    if (!profiles.length) return setNeedName(true);
    const stored = activeProfile.get();
    if (!profiles.some((p) => p.id === stored)) activeProfile.set(profiles[0]!.id);
    onDone();
  };

  return (
    <Sheet onClose={onClose}>
      <div className="px-1 pb-2 pt-2">
        {needName ? (
          <NameStep onDone={onDone} />
        ) : (
          <SignInForm title={`Sign in to ${label}`} sub={t("signin.sub")} newTitle={`Create an account to ${label}`} newSub={t("signin.newSub")} onDone={afterSignIn} />
        )}
      </div>
    </Sheet>
  );
}

/** Signed in for the first time: a name is all we need now. The rest can wait. */
function NameStep({ onDone }: { onDone: () => void }) {
  const [name, setName] = useState("");
  const { refresh, switchProfile } = useSession();
  const create = useMutation({
    mutationFn: async () => {
      const base = (suggestUsername(name) || "friend").slice(0, 20).replace(/[._]+$/, "") || "friend";
      for (let i = 0; i < 4; i++) {
        const username = `${base}.${Math.floor(1000 + Math.random() * 9000)}`;
        try {
          return await api<{ profile: OwnProfile }>("/profiles", { body: { kind: "personal", name: name.trim(), username, cardColor: "ink" } });
        } catch (e) {
          if (!(e instanceof ApiError && e.status === 409)) throw e;
        }
      }
      throw new Error("Couldn't find a free username. Please try again.");
    },
    onSuccess: async (r) => {
      activeProfile.set(r.profile.id);
      prefs.set({ role: "personal" });
      await refresh();
      switchProfile(r.profile.id);
      onDone();
    },
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (name.trim()) create.mutate();
  };
  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <h1 className="text-[24px] font-bold leading-8">What should we call you?</h1>
      <p className="-mt-2 text-sm text-muted">This goes on your card. You can add more details later.</p>
      <label>
        <span className="label">Your name</span>
        <input className="field" required maxLength={80} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} autoFocus />
      </label>
      <ErrorNote error={create.error} />
      <button className="btn-primary w-full" disabled={create.isPending || !name.trim()}>
        {create.isPending ? "Saving…" : "Continue"}
      </button>
    </form>
  );
}
