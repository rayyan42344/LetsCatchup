import type { WalletEntry } from "@lcu/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "react-router";
import { Icon } from "../components/Icon";
import { Tip } from "../components/Tip";
import { ErrorNote, Spinner, TopBar } from "../components/ui";
import { api, ApiError } from "../lib/api";
import { withScheme } from "../lib/format";
import { emptyCard, readCard, type CardRead } from "../lib/ocr";
import { newClientId } from "../lib/offline";

type Field = keyof CardRead | "place";
const MAIN: [Field, string, string, string, string][] = [
  ["name", "Name", "Their name", "name", "text"],
  ["business", "Business", "Shop or company", "organization", "text"],
  ["phone", "Phone", "+971 …", "tel", "tel"],
  ["email", "Email", "name@company.com", "email", "email"],
  ["website", "Website", "company.com", "url", "text"],
];
const MORE: [Field, string, string, string, string][] = [
  ["title", "Job title", "What they do", "organization-title", "text"],
  ["whatsapp", "WhatsApp", "+971 …", "tel", "tel"],
  ["instagram", "Instagram", "@handle", "off", "text"],
  ["address", "Address", "Area, city", "street-address", "text"],
  ["other", "Other details", "Anything else on the card", "off", "text"],
];

/** Someone gave you a paper card: snap or upload it, check what was read, and keep it next to your digital ones. */
export default function Paper() {
  const nav = useNavigate();
  const qc = useQueryClient();
  const [f, setF] = useState<CardRead & { place: string }>({ ...emptyCard(), place: "" });
  const [more, setMore] = useState(false);
  const [clientId] = useState(newClientId);
  const save = useMutation({
    mutationFn: () => api<{ entry: WalletEntry }>("/connections/paper", { body: { ...f, name: f.name.trim() || f.business.trim(), website: f.website ? withScheme(f.website) : "", clientId } }),
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: ["wallet"] });
      nav(`/saved/${encodeURIComponent(r.entry.id)}`, { replace: true });
    },
  });
  const [stage, setStage] = useState<null | "reading" | "on-phone">(null);
  const [photo, setPhoto] = useState<string | null>(null);
  const [readError, setReadError] = useState("");
  const [filled, setFilled] = useState(false);
  useEffect(() => () => void (photo && URL.revokeObjectURL(photo)), [photo]);

  const scan = async (file: File) => {
    setReadError("");
    setFilled(false);
    setPhoto(URL.createObjectURL(file));
    if (!navigator.onLine) {
      setReadError("Reading a card needs internet. You can type it in now.");
      return;
    }
    try {
      const card = await readCard(file, setStage);
      if (!Object.values(card).some(Boolean)) {
        setReadError("Couldn't find any details on that photo. Try a closer, brighter one, or type them in.");
        return;
      }
      // A new card replaces what was read before; where you met stays.
      setF((v) => ({ ...card, place: v.place }));
      if (card.title || card.whatsapp || card.instagram || card.address || card.other) setMore(true);
      setFilled(true);
    } catch (e) {
      setReadError(e instanceof ApiError ? e.message : "Couldn't read that card. Try again or type it in.");
    } finally {
      setStage(null);
    }
  };
  const set = (k: Field) => (e: { target: { value: string } }) => setF((v) => ({ ...v, [k]: e.target.value }));
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (f.name.trim() || f.business.trim()) save.mutate();
  };
  // A card can carry only a business name, so either one is enough to save.
  const canSave = !!(f.name.trim() || f.business.trim());
  const busy = stage !== null;

  const pick = (capture: boolean) => (
    <label className={`btn-secondary h-12 flex-1 cursor-pointer ${busy ? "pointer-events-none opacity-60" : ""}`}>
      <Icon name={capture ? "camera" : "image"} size={20} />
      {capture ? "Take a photo" : "Upload a photo"}
      <input
        type="file"
        accept="image/*"
        {...(capture ? { capture: "environment" as const } : {})}
        className="sr-only"
        disabled={busy}
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) void scan(file);
        }}
      />
    </label>
  );

  const field = ([k, label, ph, ac, type]: [Field, string, string, string, string]) => (
    <label key={k} className="flex flex-col gap-1.5">
      <span className="label">
        {label}
        {k === "name" && !f.business.trim() && <span className="text-error"> *</span>}
      </span>
      <input
        className="field"
        type={type}
        inputMode={k === "website" ? "url" : undefined}
        autoCapitalize={k === "website" || k === "email" || k === "instagram" ? "off" : undefined}
        autoCorrect={k === "website" || k === "email" || k === "instagram" ? "off" : undefined}
        dir="auto"
        value={f[k]}
        onChange={set(k)}
        placeholder={ph}
        autoComplete={ac}
      />
    </label>
  );

  return (
    <form onSubmit={submit}>
      <TopBar title="Paper card" back />
      <div className="flex flex-col gap-4 px-4 pb-8 pt-2">
        <Tip id="paper" />
        <div className="flex gap-2">
          {pick(true)}
          {pick(false)}
        </div>
        {photo && (
          <div className="relative overflow-hidden rounded-xl bg-fill">
            <img src={photo} alt="The card you picked" className={`max-h-48 w-full object-contain ${busy ? "opacity-50" : ""}`} />
            {busy && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-sm font-semibold" role="status">
                <Spinner />
                {stage === "on-phone" ? "Reading on your phone…" : "Reading the card…"}
              </div>
            )}
          </div>
        )}
        <p className="text-sm text-muted" aria-live="polite">
          {filled
            ? "Check what was read and fix anything that's off. Only you see it."
            : "Snap or upload a card in any language, and the details fill in for you. Or type them. Only you see it."}
        </p>
        {readError && <ErrorNote error={readError} />}
        <fieldset disabled={busy} className="flex flex-col gap-4">
          {MAIN.map(field)}
          {more ? (
            MORE.map(field)
          ) : (
            <button type="button" className="btn h-10 self-start px-0 text-brand" onClick={() => setMore(true)}>
              <Icon name="plus" size={18} />
              More details
            </button>
          )}
          {field(["place", "Where you met", "Event, shop or place", "off", "text"])}
        </fieldset>
        <ErrorNote error={save.error} />
        <button className="btn btn-primary" disabled={!canSave || save.isPending || busy}>
          {save.isPending ? "Saving…" : "Save card"}
        </button>
      </div>
    </form>
  );
}
