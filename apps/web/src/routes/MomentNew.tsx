import { QUICK_CHIPS } from "@lcu/shared/core";
import { useRef, useState, type FormEvent } from "react";
import { useNavigate, useParams } from "react-router";
import { Icon } from "../components/Icon";
import { ErrorNote, TopBar, toast } from "../components/ui";
import { uploadPhoto } from "../lib/image";
import { localCurrency } from "../lib/format";
import { useAddMoment } from "../lib/moments";

const REMINDERS = [
  { label: "None", days: 0 },
  { label: "Tomorrow", days: 1 },
  { label: "In a week", days: 7 },
  { label: "In a month", days: 30 },
];

/** A full moment: photo, product, price, note, tags and an optional reminder. */
export default function MomentNew() {
  const id = decodeURIComponent(useParams().id ?? "");
  const nav = useNavigate();
  const add = useAddMoment(id);
  const fileRef = useRef<HTMLInputElement>(null);
  const [photo, setPhoto] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [product, setProduct] = useState("");
  const [price, setPrice] = useState("");
  const [currency, setCurrency] = useState(localCurrency);
  const [text, setText] = useState("");
  const [chips, setChips] = useState<string[]>([]);
  const [remind, setRemind] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const offline = id.startsWith("local:");

  const pick = (f?: File) => {
    if (!f) return;
    setPhoto(f);
    if (preview) URL.revokeObjectURL(preview);
    setPreview(URL.createObjectURL(f));
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const p = price.trim() ? Number(price.replace(",", ".")) : undefined;
    if (p !== undefined && (Number.isNaN(p) || p < 0)) return setError("Enter a price as a number");
    if (!photo && !product.trim() && p === undefined && !text.trim() && !chips.length) return setError("Add a photo, note, price or tag");
    setBusy(true);
    try {
      const photoKey = photo && !offline ? await uploadPhoto(photo) : undefined;
      const r = await add.mutateAsync({
        photoKey,
        product: product.trim() || undefined,
        price: p,
        currency: p !== undefined ? currency : undefined,
        text: text.trim() || undefined,
        chips,
        remindAt: remind ? Date.now() + remind * 86_400_000 : undefined,
      });
      toast(r.queued ? "Saved, will sync when online" : "Moment saved");
      nav(offline ? "/wallet" : `/wallet/${encodeURIComponent(id)}`, { replace: true });
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="flex min-h-full flex-col">
      <TopBar
        title="New moment"
        back
      />
      <div className="flex flex-1 flex-col gap-5 px-4 pt-2">
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="relative flex aspect-[4/3] w-full items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed border-line bg-wash text-muted"
          aria-label={preview ? "Change photo" : "Add a photo"}
          disabled={offline}
        >
          {preview ? (
            <img src={preview} alt="" className="absolute inset-0 size-full object-cover" />
          ) : (
            <span className="flex flex-col items-center gap-1.5 text-sm font-semibold">
              <Icon name="camera" size={32} />
              {offline ? "Photos need signal" : "Add a photo"}
            </span>
          )}
        </button>
        <input ref={fileRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => pick(e.target.files?.[0])} />

        <label className="flex flex-col gap-1.5">
          <span className="label">What was it?</span>
          <input className="field" value={product} onChange={(e) => setProduct(e.target.value)} placeholder="Wildflower honey, 500 g" maxLength={120} />
        </label>

        <div className="flex gap-2.5">
          <label className="flex flex-1 flex-col gap-1.5">
            <span className="label">Price</span>
            <input className="field" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="0.00" />
          </label>
          <label className="flex w-28 flex-col gap-1.5">
            <span className="label">Currency</span>
            <input
              className="field uppercase"
              value={currency}
              onChange={(e) => setCurrency(e.target.value.toUpperCase().slice(0, 3))}
              maxLength={3}
              aria-describedby="cur-hint"
            />
          </label>
        </div>
        <p id="cur-hint" className="-mt-3 text-xs text-muted">
          Three letters, like USD, EUR, INR or AED.
        </p>

        <label className="flex flex-col gap-1.5">
          <span className="label">Note</span>
          <textarea
            className="field min-h-24 py-3"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Ask for the 10% regulars discount next time"
            maxLength={1000}
          />
        </label>

        <fieldset className="flex flex-col gap-2">
          <legend className="label mb-2">Tags</legend>
          <div className="flex flex-wrap gap-2">
            {QUICK_CHIPS.map((c) => (
              <button
                key={c}
                type="button"
                className="chip"
                aria-pressed={chips.includes(c)}
                onClick={() => setChips((cs) => (cs.includes(c) ? cs.filter((x) => x !== c) : [...cs, c]))}
              >
                {c}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset className="flex flex-col gap-2">
          <legend className="label mb-2">Remind me</legend>
          <div className="flex flex-wrap gap-2">
            {REMINDERS.map((r) => (
              <button key={r.label} type="button" className="chip" aria-pressed={remind === r.days} onClick={() => setRemind(r.days)}>
                {r.label}
              </button>
            ))}
          </div>
        </fieldset>

        <ErrorNote error={error} />
        <div className="sticky bottom-0 -mx-4 mt-auto border-t border-[#f0f0f0] bg-white px-4 pb-[calc(12px+env(safe-area-inset-bottom))] pt-2.5">
          <button type="submit" className="btn-primary w-full" disabled={busy}>
            {busy ? "Saving…" : "Save moment"}
          </button>
        </div>
      </div>
    </form>
  );
}
