import type { PublicProfile } from "@lcu/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef, useState, type FormEvent } from "react";
import { Icon } from "../components/Icon";
import { Empty, ErrorNote, Spinner, TopBar, toast } from "../components/ui";
import { api, mediaUrl } from "../lib/api";
import { localCurrency, money } from "../lib/format";
import { uploadPhoto } from "../lib/image";
import { useSession } from "../lib/session";

interface Item {
  id: string;
  name: string;
  price?: number;
  currency?: string;
  photoKey?: string;
}

/** The menu or product list shown on a business page. */
export default function Menu() {
  const { profile } = useSession();
  const qc = useQueryClient();
  const key = ["page", profile?.username, profile?.id];
  const q = useQuery({
    queryKey: key,
    queryFn: () => api<{ profile: PublicProfile; catalog: Item[] }>(`/profiles/${profile!.username}`),
    enabled: !!profile,
  });
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const currency = q.data?.catalog.find((i) => i.currency)?.currency ?? localCurrency();

  const add = useMutation({
    mutationFn: async () => {
      const p = price.trim() ? Number(price.replace(",", ".")) : undefined;
      if (p !== undefined && Number.isNaN(p)) throw new Error("Enter the price as a number");
      const photoKey = photo ? await uploadPhoto(photo) : undefined;
      return api("/catalog", { body: { name: name.trim(), price: p, currency: p !== undefined ? currency : undefined, photoKey } });
    },
    onSuccess: () => {
      setName("");
      setPrice("");
      setPhoto(null);
      qc.invalidateQueries({ queryKey: ["page"] });
      toast("Added");
    },
  });
  const remove = useMutation({
    mutationFn: (id: string) => api(`/catalog/${id}`, { method: "DELETE" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["page"] }),
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (name.trim()) add.mutate();
  };
  const items = q.data?.catalog ?? [];

  return (
    <div className="pb-10">
      <TopBar title="Menu and products" back />
      <form onSubmit={submit} className="mx-4 flex flex-col gap-3 rounded-2xl border border-line p-3.5">
        <div className="flex gap-3">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="flex size-[76px] shrink-0 items-center justify-center overflow-hidden rounded-xl bg-fill text-muted"
            aria-label={photo ? "Change photo" : "Add photo"}
          >
            {photo ? <img src={URL.createObjectURL(photo)} alt="" className="size-full object-cover" /> : <Icon name="camera" />}
          </button>
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} />
          <div className="flex flex-1 flex-col gap-2">
            <input className="field h-11" value={name} onChange={(e) => setName(e.target.value)} placeholder="Item name" aria-label="Item name" maxLength={80} />
            <input
              className="field h-11"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              placeholder={`Price in ${currency}`}
              aria-label={`Price in ${currency}`}
              inputMode="decimal"
            />
          </div>
        </div>
        <ErrorNote error={add.error} />
        <button className="btn-primary" disabled={!name.trim() || add.isPending}>
          {add.isPending ? "Adding…" : "Add item"}
        </button>
      </form>

      {q.isPending ? (
        <Spinner />
      ) : items.length === 0 ? (
        <Empty icon="receipt" title="No items yet" text="Add what you sell. Visitors see it on your page." />
      ) : (
        <ul className="mt-4 divide-y divide-line">
          {items.map((i) => (
            <li key={i.id} className="flex items-center gap-3 px-4 py-2.5">
              {i.photoKey ? (
                <img src={mediaUrl(i.photoKey)} alt="" className="size-12 rounded-lg object-cover" />
              ) : (
                <span className="flex size-12 items-center justify-center rounded-lg bg-fill text-muted">
                  <Icon name="image" size={20} />
                </span>
              )}
              <span className="flex-1">
                <b className="block text-sm">{i.name}</b>
                {i.price !== undefined && <span className="text-sm text-muted">{money(i.price, i.currency)}</span>}
              </span>
              <button className="icon-btn" aria-label={`Delete ${i.name}`} onClick={() => remove.mutate(i.id)}>
                <Icon name="trash" size={20} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
