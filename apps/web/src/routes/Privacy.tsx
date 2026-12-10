import { SHAREABLE_FIELDS, type OwnProfile, type ShareableField, type Visibility } from "@lcu/shared/core";
import { useMutation } from "@tanstack/react-query";
import { ErrorNote, Switch, TopBar, toast } from "../components/ui";
import { api } from "../lib/api";
import { useSession } from "../lib/session";

const LABELS: Record<ShareableField, string> = {
  phone: "Phone",
  whatsapp: "WhatsApp",
  email: "Email",
  website: "Website",
  instagram: "Instagram",
  address: "Address",
};

const OPTIONS: { v: Visibility; label: string }[] = [
  { v: "public", label: "Everyone" },
  { v: "approval", label: "Approved" },
  { v: "private", label: "Only me" },
];

/** Who sees each contact detail. Saves as you tap. */
export default function Privacy() {
  const { profile, refresh } = useSession();
  const save = useMutation({
    mutationFn: (body: Partial<Pick<OwnProfile, "visibility" | "autoAccept">>) => api("/profiles/me", { method: "PATCH", body }),
    onSuccess: async () => {
      await refresh();
      toast("Saved");
    },
  });
  if (!profile) return null;
  const isPersonal = profile.kind === "personal";

  return (
    <div className="pb-10">
      <TopBar title="Privacy" back />
      <p className="px-4 pb-3 text-sm text-muted">
        {isPersonal
          ? "People who scan you see your name. They see the details below only as you choose."
          : "Your page is public. Choose which details everyone sees and which only approved contacts see."}
      </p>
      <div className="px-4">
        <ErrorNote error={save.error} />
      </div>
      <ul className="divide-y divide-line border-y border-line">
        {SHAREABLE_FIELDS.map((f) => (
          <li key={f} className="flex flex-col gap-2 px-4 py-3">
            <div className="flex items-baseline justify-between">
              <span className="font-semibold">{LABELS[f]}</span>
              <span className="truncate pl-3 text-sm text-muted">{profile[f] || "Not added"}</span>
            </div>
            <div role="radiogroup" aria-label={`Who sees your ${LABELS[f].toLowerCase()}`} className="flex gap-1 rounded-xl bg-fill p-1">
              {OPTIONS.map((o) => (
                <button
                  key={o.v}
                  role="radio"
                  aria-checked={profile.visibility[f] === o.v}
                  disabled={save.isPending}
                  onClick={() => save.mutate({ visibility: { ...profile.visibility, [f]: o.v } })}
                  className={`h-9 flex-1 rounded-lg text-sm font-semibold ${profile.visibility[f] === o.v ? "bg-white shadow-sm" : "text-muted"}`}
                >
                  {o.label}
                </button>
              ))}
            </div>
          </li>
        ))}
      </ul>

      {isPersonal && (
        <div className="mt-6 flex items-center gap-3 px-4">
          <span className="flex-1">
            <b className="block text-sm">Approve people I meet in person</b>
            <span className="text-sm text-muted">When someone scans your live QR in front of you, approve them automatically.</span>
          </span>
          <Switch on={profile.autoAccept} onChange={(v) => save.mutate({ autoAccept: v })} label="Approve people I meet in person" />
        </div>
      )}
    </div>
  );
}
