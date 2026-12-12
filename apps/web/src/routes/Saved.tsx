import { displayName, QUICK_CHIPS, type ContactDetail } from "@lcu/shared/core";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { Link, useParams } from "react-router";
import { MetBadge, metInPerson, momentSummary, VerifiedBadge } from "../components/contact";
import { FeelingSlider } from "../components/Feeling";
import { Icon } from "../components/Icon";
import { Tip } from "../components/Tip";
import { BusinessCard, ErrorNote, Spinner, toast } from "../components/ui";
import { api } from "../lib/api";
import { uploadPhoto } from "../lib/image";
import { useAddMoment } from "../lib/moments";

/** Right after a scan: confirm the save and capture a moment while it is fresh. */
export default function Saved() {
  const id = decodeURIComponent(useParams().id ?? "");
  const local = id.startsWith("local:");
  const q = useQuery({
    queryKey: ["contact", id],
    queryFn: () => api<{ contact: ContactDetail }>(`/connections/${encodeURIComponent(id)}`),
    enabled: !local,
  });
  const add = useAddMoment(id);
  const [picked, setPicked] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<unknown>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [followed, setFollowed] = useState(false);
  const [felt, setFelt] = useState<number | null>(null);
  const username = q.data?.contact.profile?.username;
  const follow = useMutation({
    mutationFn: () => api(`/follows/${encodeURIComponent(username!)}`, { method: "POST" }),
    onSuccess: () => {
      setFollowed(true);
      toast(`Following ${username}`);
    },
  });
  const feel = useMutation({
    mutationFn: (value: number) => api(`/feelings/${encodeURIComponent(username!)}`, { method: "PUT", body: { value } }),
    onSuccess: (_, v) => {
      setFelt(v);
      toast("Thanks. Only the overall share is shown, never your name.");
    },
  });

  const c = q.data?.contact;
  const name = c ? displayName(c) : "Card";

  const tapChip = (chip: string) => {
    if (picked.includes(chip)) return;
    setPicked((p) => [...p, chip]);
    add.mutate({ chips: [chip] }, { onSuccess: (r) => toast(r.queued ? "Saved, will sync when online" : `Noted: ${chip}`) });
  };

  const onPhoto = async (file?: File) => {
    if (!file) return;
    setUploadError(null);
    setUploading(true);
    try {
      const photoKey = await uploadPhoto(file);
      await add.mutateAsync({ photoKey, chips: [] });
      toast("Photo added");
    } catch (e) {
      setUploadError(e);
    } finally {
      setUploading(false);
    }
  };

  if (!local && q.isPending) return <Spinner />;
  if (!local && q.error) return <div className="p-4"><ErrorNote error={q.error} /></div>;

  return (
    <div className="safe-top flex min-h-full flex-col px-5 pb-6 pt-4">
      <div className="flex items-center gap-3">
        <span className="flex size-10 items-center justify-center rounded-full bg-ink text-white">
          <Icon name="check" size={22} />
        </span>
        <div>
          <h1 className="text-xl font-bold">{local ? "Saved offline" : c?.status === "pending" ? "Request sent" : "Card saved"}</h1>
          <p className="text-sm text-muted">
            {local
              ? "It will sync when you have signal."
              : c?.status === "pending"
                ? `${name} approves before you see their details.`
                : "It is in your wallet."}
          </p>
        </div>
      </div>

      {c?.profile && (
        <div className="mt-5">
          <BusinessCard profile={{ ...c.profile, phone: c.profile.contact.phone }} />
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            {metInPerson(c) && <MetBadge />}
            {c.profile.verified && <VerifiedBadge />}
            {c.place && (
              <span className="flex items-center gap-1 text-[13px] text-muted">
                <Icon name="pin" size={14} />
                {c.place}
              </span>
            )}
          </div>
        </div>
      )}

      <section className="mt-6" aria-labelledby="moment-h">
        <h2 id="moment-h" className="font-bold">
          Remember this moment
        </h2>
        <p className="text-sm text-muted">What you bought, a price, a photo. Only you see it.</p>
        <Tip id="moment" className="mt-3" />
        <div className="mt-3 flex flex-wrap gap-2">
          {QUICK_CHIPS.map((chip) => (
            <button key={chip} className="chip" aria-pressed={picked.includes(chip)} onClick={() => tapChip(chip)}>
              {picked.includes(chip) && <Icon name="check" size={16} />}
              {chip}
            </button>
          ))}
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2.5">
          <button className="btn btn-secondary" onClick={() => fileRef.current?.click()} disabled={uploading}>
            <Icon name="camera" size={20} />
            {uploading ? "Adding…" : "Photo"}
          </button>
          <Link className="btn btn-secondary" to={`/moment/${encodeURIComponent(id)}`}>
            <Icon name="tag" size={20} />
            Note or price
          </Link>
        </div>
        <input ref={fileRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => onPhoto(e.target.files?.[0])} />
        <div className="mt-3">
          <ErrorNote error={uploadError ?? add.error} />
        </div>
        {c && c.moments.length > 0 && (
          <ul className="mt-3 flex flex-col gap-1.5">
            {c.moments.map((m) => (
              <li key={m.id} className="flex items-center gap-2 rounded-lg bg-moment-tint px-3 py-2 text-sm text-moment-ink">
                <Icon name="note" size={16} />
                <span className="truncate">{momentSummary(m)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {c?.profile && c.profile.kind !== "personal" && metInPerson(c) && (
        <section className="mt-6" aria-label="How did the visit feel?">
          <Tip id="feeling" className="mb-3" />
          <FeelingSlider name={c.profile.name} value={felt} onSave={(v) => feel.mutate(v)} saving={feel.isPending} />
          <ErrorNote error={feel.error} />
        </section>
      )}

      <div className="mt-auto pt-8">
        <p className="text-center text-sm text-muted">{local ? "Saved on this phone. It moves to your wallet when you're online." : `Saved. You'll find ${name} in your wallet.`}</p>
        <div className="mt-3 flex flex-col gap-2.5">
          {c?.profile && c.profile.kind !== "personal" && !followed && (
            <button className="btn btn-primary" onClick={() => follow.mutate()} disabled={follow.isPending}>
              <Icon name="heart" size={20} />
              Follow {c.profile.name}
            </button>
          )}
          <Link className={`btn ${c?.profile && c.profile.kind !== "personal" && !followed ? "btn-secondary" : "btn-primary"}`} to={local ? "/wallet" : `/wallet/${encodeURIComponent(id)}`}>
            Open in wallet
          </Link>
          <div className="grid grid-cols-2 gap-2.5">
            <Link className="btn text-ink" to="/explore">
              Explore
            </Link>
            <Link className="btn text-ink" to="/scan">
              Scan another
            </Link>
          </div>
          <ErrorNote error={follow.error} />
        </div>
      </div>
    </div>
  );
}
