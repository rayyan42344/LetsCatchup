import type { WalletEntry } from "@lcu/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router";
import { ErrorNote, TopBar } from "../components/ui";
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
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((v) => ({ ...v, [k]: e.target.value }));
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (f.name.trim()) save.mutate();
  };

  return (
    <form onSubmit={submit}>
      <TopBar title="Paper card" back />
      <div className="flex flex-col gap-4 px-4 pb-8 pt-2">
        <p className="text-sm text-muted">Type what is on the card. Only you see it.</p>
        {(
          [
            ["name", "Name", "Ana Lima", "name", "text"],
            ["business", "Business", "Lima Ceramics", "organization", "text"],
            ["phone", "Phone", "+55 11 91234 5678", "tel", "tel"],
            ["email", "Email", "ana@example.com", "email", "email"],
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
