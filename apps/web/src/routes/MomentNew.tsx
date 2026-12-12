import { QUICK_CHIPS, type ContactDetail, type MomentVisibility } from "@lcu/shared/core";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useNavigate, useParams } from "react-router";
import { Icon } from "../components/Icon";
import { Tip } from "../components/Tip";
import { ErrorNote, TopBar, toast } from "../components/ui";
import { api } from "../lib/api";
import { uploadPhoto } from "../lib/image";
import { checkVideo, clock, uploadMedia, useVoiceRecorder } from "../lib/media";
import { localCurrency } from "../lib/format";
import { useAddMoment } from "../lib/moments";

const VISIBILITY: { v: MomentVisibility; label: string; hint: string }[] = [
  { v: "private", label: "Only me", hint: "No one else sees it" },
  { v: "seller", label: "Me and them", hint: "They see it in their activity" },
  { v: "public", label: "Everyone", hint: "On their page and yours. Photos and videos wait for their OK" },
];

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
  const [selfie, setSelfie] = useState<File | null>(null);
  const [selfieUrl, setSelfieUrl] = useState<string | null>(null);
  const [video, setVideo] = useState<File | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [visibility, setVisibility] = useState<MomentVisibility>("private");
  const selfieRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLInputElement>(null);
  const voice = useVoiceRecorder();
  const [voiceUrl, setVoiceUrl] = useState<string | null>(null);
  const offline = id.startsWith("local:");
  const contact = useQuery({
    queryKey: ["contact", id],
    queryFn: () => api<{ contact: ContactDetail }>(`/connections/${encodeURIComponent(id)}`),
    enabled: !offline,
  });
  // A paper card has no one on the app to share with, so its moments stay with you.
  const canShare = !offline && !!contact.data?.contact.profile;
  const otherName = contact.data?.contact.profile?.name ?? "them";

  useEffect(() => {
    if (!voice.blob) return setVoiceUrl(null);
    const u = URL.createObjectURL(voice.blob);
    setVoiceUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [voice.blob]);

  const pickSelfie = (f?: File) => {
    if (!f) return;
    setSelfie(f);
    if (selfieUrl) URL.revokeObjectURL(selfieUrl);
    setSelfieUrl(URL.createObjectURL(f));
  };
  const pickVideo = async (f?: File) => {
    if (!f) return;
    const problem = await checkVideo(f);
    if (problem) return setError(problem);
    setError(null);
    setVideo(f);
    if (videoUrl) URL.revokeObjectURL(videoUrl);
    setVideoUrl(URL.createObjectURL(f));
  };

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
    const hasMedia = photo || selfie || video || voice.blob;
    if (!hasMedia && !product.trim() && p === undefined && !text.trim() && !chips.length) return setError("Add a photo, voice note, video, note, price or tag");
    if (voice.state === "recording") return setError("Stop the recording first");
    setBusy(true);
    try {
      const [photoKey, selfieKey, audioKey, videoKey] = offline
        ? []
        : await Promise.all([
            photo ? uploadPhoto(photo) : undefined,
            selfie ? uploadPhoto(selfie) : undefined,
            voice.blob ? uploadMedia(voice.blob, "audio") : undefined,
            video ? uploadMedia(video, "video") : undefined,
          ]);
      const r = await add.mutateAsync({
        photoKey,
        selfieKey,
        audioKey,
        videoKey,
        visibility: canShare ? visibility : "private",
        product: product.trim() || undefined,
        price: p,
        currency: p !== undefined ? currency : undefined,
        text: text.trim() || undefined,
        chips,
        remindAt: remind ? Date.now() + remind * 86_400_000 : undefined,
      });
      toast(
        r.queued
          ? "Saved, will sync when online"
          : r.moment?.sellerOk === "pending"
            ? `Saved. It shows on ${otherName}'s page once they approve it`
            : "Moment saved",
      );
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
        <Tip id="moment" />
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

        {!offline && (
          <div className="grid grid-cols-3 gap-2" role="group" aria-label="Add more">
            <button type="button" className="flex flex-col items-center gap-1 rounded-xl bg-fill py-3 text-xs font-semibold" onClick={() => selfieRef.current?.click()}>
              <Icon name="user" size={22} />
              {selfie ? "Change selfie" : "Selfie"}
            </button>
            <button
              type="button"
              className={`flex flex-col items-center gap-1 rounded-xl py-3 text-xs font-semibold ${voice.state === "recording" ? "bg-love text-white" : "bg-fill"}`}
              onClick={() => (voice.state === "recording" ? voice.stop() : voice.start())}
              aria-pressed={voice.state === "recording"}
            >
              <Icon name="mic" size={22} />
              {voice.state === "recording" ? `Stop ${clock(voice.seconds)}` : voice.blob ? "Record again" : "Voice note"}
            </button>
            <button type="button" className="flex flex-col items-center gap-1 rounded-xl bg-fill py-3 text-xs font-semibold" onClick={() => videoRef.current?.click()}>
              <Icon name="video" size={22} />
              {video ? "Change video" : "Video"}
            </button>
          </div>
        )}
        {/* capture="user" opens the front camera for a selfie; videos are capped at 30 s and 25 MB. */}
        <input ref={selfieRef} type="file" accept="image/*" capture="user" hidden onChange={(e) => pickSelfie(e.target.files?.[0])} />
        <input ref={videoRef} type="file" accept="video/*" capture="environment" hidden onChange={(e) => pickVideo(e.target.files?.[0])} />
        {voice.state === "denied" && (
          <p className="rounded-xl bg-wash p-3 text-sm">
            The microphone is blocked. Allow it for this site in your browser settings (on iPhone: Settings, Safari, Microphone), then try again.
          </p>
        )}
        {voice.state === "unsupported" && <p className="text-sm text-muted">This browser can't record voice notes. You can still add a video or a note.</p>}
        {(selfieUrl || voiceUrl || videoUrl) && (
          <div className="flex flex-col gap-2">
            {selfieUrl && (
              <div className="flex items-center gap-3">
                <img src={selfieUrl} alt="Your selfie" className="size-16 rounded-xl object-cover" />
                <button type="button" className="btn-secondary h-9 px-3" onClick={() => { setSelfie(null); setSelfieUrl(null); }}>
                  Remove selfie
                </button>
              </div>
            )}
            {voiceUrl && (
              <div className="flex items-center gap-2">
                <audio src={voiceUrl} controls className="h-10 flex-1" aria-label="Your voice note" />
                <button type="button" className="icon-btn" aria-label="Remove voice note" onClick={voice.reset}>
                  <Icon name="trash" size={20} />
                </button>
              </div>
            )}
            {videoUrl && (
              <div className="flex flex-col gap-2">
                <video src={videoUrl} controls playsInline className="max-h-64 w-full rounded-xl bg-black" aria-label="Your video" />
                <button type="button" className="btn-secondary h-9" onClick={() => { setVideo(null); setVideoUrl(null); }}>
                  Remove video
                </button>
              </div>
            )}
          </div>
        )}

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

        {canShare && (
          <fieldset className="flex flex-col gap-2">
            <legend className="label mb-2">Who can see this</legend>
            <Tip id="audience" className="mb-2" />
            <div className="flex flex-col gap-2">
              {VISIBILITY.map((o) => (
                <label key={o.v} className={`flex min-h-12 items-center gap-3 rounded-xl border px-3 py-2 ${visibility === o.v ? "border-ink" : "border-line"}`}>
                  <input type="radio" name="visibility" value={o.v} checked={visibility === o.v} onChange={() => setVisibility(o.v)} className="size-5 accent-[var(--color-brand)]" />
                  <span className="flex-1">
                    <span className="block text-sm font-semibold">{o.v === "seller" ? `Me and ${otherName}` : o.label}</span>
                    <span className="block text-xs text-muted">{o.hint}</span>
                  </span>
                  <Icon name={o.v === "private" ? "lock" : o.v === "seller" ? "people" : "globe"} size={20} />
                </label>
              ))}
            </div>
          </fieldset>
        )}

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
