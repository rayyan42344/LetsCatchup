import { CARD_COLORS as COLOR_KEYS, type CardColor, type OwnProfile } from "@lcu/shared/core";
import type { ProfileUpdate } from "@lcu/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { useLocation, useNavigate } from "react-router";
import { CardImagePicker, PagePhotos } from "../components/PhotoPicker";
import { BusinessCard, CARD_COLORS, ErrorNote, TopBar, toast } from "../components/ui";
import { api } from "../lib/api";
import { withScheme } from "../lib/format";
import { cardEditorExit } from "../lib/layout";
import { useSession } from "../lib/session";

type Field = { key: keyof ProfileUpdate & keyof OwnProfile; label: string; ph: string; type?: string; ac?: string; mode?: "url"; biz?: boolean; area?: boolean };

const FIELDS: Field[] = [
  { key: "name", label: "Name", ph: "Your name or business name", ac: "name" },
  { key: "username", label: "Username", ph: "yourname", ac: "off" },
  { key: "category", label: "What you do", ph: "What you sell or do", biz: true },
  { key: "bio", label: "Bio", ph: "A line or two about you", area: true },
  { key: "phone", label: "Phone", ph: "+971 4 123 4567", type: "tel", ac: "tel" },
  { key: "whatsapp", label: "WhatsApp", ph: "+971 50 123 4567", type: "tel", ac: "tel" },
  { key: "email", label: "Email", ph: "hello@example.com", type: "email", ac: "email" },
  { key: "website", label: "Website", ph: "yourshop.ae", ac: "url", mode: "url" },
  { key: "instagram", label: "Instagram", ph: "@yourhandle" },
  { key: "address", label: "Address", ph: "Shop 4, Al Wasl Road, Dubai", ac: "street-address", biz: true },
  { key: "hours", label: "Opening hours", ph: "Sat–Sun, 9:00–15:00", biz: true },
  { key: "eventName", label: "Event or market", ph: "Sunday Farmers Market", biz: true },
  { key: "stall", label: "Stall or booth", ph: "B12", biz: true },
];

/** Edit what your card and page say, with a live preview. */
export default function CardEditor() {
  const { profile, refresh } = useSession();
  const nav = useNavigate();
  const loc = useLocation();
  const qc = useQueryClient();
  const leave = () => (cardEditorExit(loc.state) === "back" ? nav(-1) : nav("/me", { replace: true }));
  const isBiz = profile?.kind !== "personal";
  const [form, setForm] = useState<Record<string, string>>(() =>
    Object.fromEntries(FIELDS.map((f) => [f.key, String((profile as unknown as Record<string, unknown>)?.[f.key] ?? "")])),
  );
  const [color, setColor] = useState<CardColor>(profile?.cardColor ?? "ocean");
  const save = useMutation({
    mutationFn: () => {
      const body: Record<string, unknown> = { cardColor: color };
      for (const f of FIELDS) if (!f.biz || isBiz) body[f.key] = f.key === "website" ? withScheme(form[f.key] ?? "") : (form[f.key]?.trim() ?? "");
      return api<{ profile: OwnProfile }>("/profiles/me", { method: "PATCH", body });
    },
    onSuccess: async () => {
      await refresh();
      qc.invalidateQueries({ queryKey: ["page"] });
      toast("Card updated");
      leave();
    },
  });
  if (!profile) return null;
  const submit = (e: FormEvent) => {
    e.preventDefault();
    save.mutate();
  };

  return (
    <form onSubmit={submit} className="flex min-h-full flex-col">
      <TopBar title="Edit card" back onBack={leave} />
      <div className="px-4 pb-3 pt-1">
        <BusinessCard
          profile={{
            kind: profile.kind,
            name: form.name || "Your name",
            username: form.username || "username",
            category: (isBiz && form.category) || undefined,
            bio: form.bio || undefined,
            eventName: (isBiz && form.eventName) || undefined,
            stall: (isBiz && form.stall) || undefined,
            cardColor: color,
            logoKey: profile.logoKey,
            cardImageKey: profile.cardImageKey,
            phone: form.phone || undefined,
            whatsapp: form.whatsapp || undefined,
            email: form.email || undefined,
            website: form.website || undefined,
            instagram: form.instagram || undefined,
            address: (isBiz && form.address) || undefined,
            hours: (isBiz && form.hours) || undefined,
          }}
        />
      </div>

      {isBiz && <PagePhotos profile={profile} />}
      {isBiz && (
        <div className="mt-6">
          <CardImagePicker profile={profile} />
        </div>
      )}

      <fieldset className="mt-4 px-4">
        <legend className="label">Card colour</legend>
        {isBiz && profile.cardImageKey && <p className="-mt-1 mb-2 text-[13px] text-muted">Your own design shows in place of this colour.</p>}
        <div className="flex flex-wrap gap-3">
          {COLOR_KEYS.map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setColor(k)}
              aria-pressed={color === k}
              aria-label={CARD_COLORS[k].label}
              className={`size-11 rounded-full border ${color === k ? "ring-2 ring-ink ring-offset-2" : "border-line"}`}
              style={{ background: CARD_COLORS[k].bg }}
            />
          ))}
        </div>
      </fieldset>

      <div className="mt-5 flex flex-col gap-4 px-4">
        {FIELDS.filter((f) => !f.biz || isBiz).map((f) => (
          <label key={f.key}>
            <span className="label">{f.label}</span>
            {f.area ? (
              <textarea
                className="field min-h-20 py-3"
                value={form[f.key]}
                maxLength={300}
                onChange={(e) => setForm((v) => ({ ...v, [f.key]: e.target.value }))}
                placeholder={f.ph}
              />
            ) : (
              <input
                className="field"
                type={f.type ?? "text"}
                inputMode={f.mode}
                autoCapitalize={f.mode ? "off" : undefined}
                autoCorrect={f.mode ? "off" : undefined}
                autoComplete={f.ac}
                value={form[f.key]}
                onChange={(e) => setForm((v) => ({ ...v, [f.key]: f.key === "username" ? e.target.value.toLowerCase() : e.target.value }))}
                placeholder={f.ph}
                required={f.key === "name" || f.key === "username"}
              />
            )}
          </label>
        ))}
        <ErrorNote error={save.error} />
        <div className="sticky bottom-0 -mx-4 mt-auto border-t border-[#f0f0f0] bg-white px-4 pb-[calc(12px+env(safe-area-inset-bottom))] pt-2.5">
          <button className="btn-primary w-full" disabled={save.isPending}>
            {save.isPending ? "Saving…" : "Save card"}
          </button>
        </div>
      </div>
    </form>
  );
}
