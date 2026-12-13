import { CARD_COLORS as COLOR_KEYS, type CardColor, type OwnProfile } from "@lcu/shared/core";
import type { ProfileUpdate } from "@lcu/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router";
import { PagePhotos } from "../components/PhotoPicker";
import { BusinessCard, CARD_COLORS, ErrorNote, TopBar, toast } from "../components/ui";
import { api } from "../lib/api";
import { useSession } from "../lib/session";

type Field = { key: keyof ProfileUpdate & keyof OwnProfile; label: string; ph: string; type?: string; ac?: string; biz?: boolean; area?: boolean };

const FIELDS: Field[] = [
  { key: "name", label: "Name", ph: "Hill Honey Co.", ac: "name" },
  { key: "username", label: "Username", ph: "hillhoney", ac: "off" },
  { key: "category", label: "What you do", ph: "Raw honey and beeswax", biz: true },
  { key: "bio", label: "Bio", ph: "Small-batch honey from our own hives.", area: true },
  { key: "phone", label: "Phone", ph: "+971 4 123 4567", type: "tel", ac: "tel" },
  { key: "whatsapp", label: "WhatsApp", ph: "+971 50 123 4567", type: "tel", ac: "tel" },
  { key: "email", label: "Email", ph: "hello@example.com", type: "email", ac: "email" },
  { key: "website", label: "Website", ph: "example.com", type: "url", ac: "url" },
  { key: "instagram", label: "Instagram", ph: "@hillhoney" },
  { key: "address", label: "Address", ph: "Shop 4, Al Wasl Road, Dubai", ac: "street-address", biz: true },
  { key: "hours", label: "Opening hours", ph: "Sat–Sun, 9:00–15:00", biz: true },
  { key: "eventName", label: "Event or market", ph: "Sunday Farmers Market", biz: true },
  { key: "stall", label: "Stall or booth", ph: "B12", biz: true },
];

/** Edit what your card and page say, with a live preview. */
export default function CardEditor() {
  const { profile, refresh } = useSession();
  const nav = useNavigate();
  const qc = useQueryClient();
  const isBiz = profile?.kind !== "personal";
  const [form, setForm] = useState<Record<string, string>>(() =>
    Object.fromEntries(FIELDS.map((f) => [f.key, String((profile as unknown as Record<string, unknown>)?.[f.key] ?? "")])),
  );
  const [color, setColor] = useState<CardColor>(profile?.cardColor ?? "ocean");
  const save = useMutation({
    mutationFn: () => {
      const body: Record<string, unknown> = { cardColor: color };
      for (const f of FIELDS) if (!f.biz || isBiz) body[f.key] = form[f.key]?.trim() ?? "";
      return api<{ profile: OwnProfile }>("/profiles/me", { method: "PATCH", body });
    },
    onSuccess: async () => {
      await refresh();
      qc.invalidateQueries({ queryKey: ["page"] });
      toast("Card updated");
      nav(-1);
    },
  });
  if (!profile) return null;
  const submit = (e: FormEvent) => {
    e.preventDefault();
    save.mutate();
  };

  return (
    <form onSubmit={submit} className="flex min-h-full flex-col">
      <TopBar
        title="Edit card"
        back
      />
      <div className="sticky top-[calc(56px+env(safe-area-inset-top))] z-10 bg-white px-4 pb-3">
        <BusinessCard
          profile={{
            kind: profile.kind,
            name: form.name || "Your name",
            username: form.username || "username",
            category: form.category || undefined,
            eventName: form.eventName || undefined,
            stall: form.stall || undefined,
            cardColor: color,
            phone: form.phone || undefined,
          }}
        />
      </div>

      {isBiz && <PagePhotos profile={profile} />}

      <fieldset className="mt-4 px-4">
        <legend className="label">Card colour</legend>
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
