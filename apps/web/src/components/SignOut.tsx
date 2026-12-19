import { useState } from "react";
import { useSession } from "../lib/session";
import { toast } from "./ui";

/** The one Sign out button, on Me and on Account settings. */
export function SignOutButton({ className = "" }: { className?: string }) {
  const { signOut } = useSession();
  const [busy, setBusy] = useState(false);
  return (
    <button
      className={`btn text-error ${className}`}
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        try {
          await signOut();
        } catch {
          setBusy(false);
          toast("Couldn't sign out. Check your connection and try again.");
        }
      }}
    >
      {busy ? "Signing out…" : "Sign out"}
    </button>
  );
}
