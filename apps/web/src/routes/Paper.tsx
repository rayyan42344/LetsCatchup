import type { WalletEntry } from "@lcu/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router";
import { Icon } from "../components/Icon";
import { Tip } from "../components/Tip";
import { ErrorNote, TopBar } from "../components/ui";
import { readCard } from "../lib/ocr";
import { api } from "../lib/api";
import { newClientId } from "../lib/offline";

/** Someone gave you a paper card: keep it next to your digital ones. */
export default function Paper() {
  const nav = useNavigate();
  const qc = useQueryClient();
  const [f, setF] = useState({ name: "", business: "", phone: "", email: "", place: "" });
  const [clientId] = useState(newClientId);
  const save = useMutation({
    mutationFn: () => api<{ entry: WalletEntry }>("/connections/paper", { body: { ...f, clientId } }),
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: ["wallet"] });
      nav(`/saved/${encodeURIComponent(r.entry.id)}`, { replace: true });
    },
  });
  const [reading, setReading] = useState<number | null>(null);
  const [readError, setReadError] = useState("");
  const [filled, setFilled] = useState(false);
  const scan = async (file: File) => {
    setReadError("");
    if (!navigator.onLine) {
      setReadError("Reading a card needs internet the first time. You can type it in now.");
      return;
    }
    setReading(0);
    try {
      const { fields } = await readCard(file, setReading);
      const found = { name: fields.name, business: fields.business, phone: fields.phone, email: fields.email };
      if (!Object.values(found).some(Boolean)) setReadError("Couldn't read that card. Try a closer, brighter photo, or type it in.");
      else {
        // Fill only what's empty, so nothing already typed is overwritten.
        setF((v) => ({
          ...v,
          name: v.name || found.name,
          business: v.business || found.business,
          phone: v.phone || found.phone,
          email: v.email || found.email,
        }));
        setFilled(true);
      }
    } catch {
      setReadError("Couldn't read that card. Try again or type it in.");
    } finally {
      setReading(null);
    }
  };
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((v) => ({ ...v, [k]: e.target.value }));
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (f.name.trim()) save.mutate();
  };

  return (
    <form onSubmit={submit}>
      <TopBar title="Paper card" back />
      <div className="flex flex-col gap-4 px-4 pb-8 pt-2">
        <Tip id="paper" />
        <label className={`btn-secondary h-12 cursor-pointer ${reading !== null ? "pointer-events-none opacity-60" : ""}`}>
          <Icon name="camera" size={20} />
          {reading !== null ? `Reading the card… ${Math.round(reading * 100)}%` : "Take a photo of the card"}
          <input
            type="file"
            accept="image/*"
            capture="environment"
            className="sr-only"
            disabled={reading !== null}
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) void scan(file);
            }}
          />
        </label>
        <p className="text-sm text-muted" aria-live="polite">
          {filled ? "Check what was read and fix anything that's off. Only you see it." : "Works with English and Arabic cards, or type what's on the card. Only you see it."}
        </p>
        {readError && <ErrorNote error={readError} />}
        {(
          [
            ["name", "Name", "Mariam Ahmed", "name", "text"],
            ["business", "Business", "Mariam Ceramics", "organization", "text"],
            ["phone", "Phone", "+971 50 123 4567", "tel", "tel"],
            ["email", "Email", "mariam@example.com", "email", "email"],
            ["place", "Where you met", "Saturday craft fair", "off", "text"],
          ] as const
        ).map(([k, label, ph, ac, type]) => (
          <label key={k} className="flex flex-col gap-1.5">
            <span className="label">
              {label}
              {k === "name" && <span className="text-error"> *</span>}
            </span>
            <input className="field" type={type} value={f[k]} onChange={set(k)} placeholder={ph} autoComplete={ac} required={k === "name"} />
          </label>
        ))}
        <ErrorNote error={save.error} />
        <button className="btn btn-primary" disabled={!f.name.trim() || save.isPending}>
          {save.isPending ? "Saving…" : "Save card"}
        </button>
      </div>
    </form>
  );
}
