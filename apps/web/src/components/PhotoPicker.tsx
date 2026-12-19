import type { OwnProfile } from "@lcu/shared/core";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api, mediaUrl } from "../lib/api";
import { compressImage } from "../lib/image";
import { uploadImage, uploadMedia } from "../lib/media";
import { useSession } from "../lib/session";
import { Icon } from "./Icon";
import { ErrorNote, toast } from "./ui";

/** Logo and cover photo for a business page. Each saves as soon as it's picked. */
export function PagePhotos({ profile }: { profile: OwnProfile }) {
  const { refresh } = useSession();
  const qc = useQueryClient();
  const set = useMutation({
    mutationFn: async ({ field, file }: { field: "logoKey" | "coverKey"; file: File | null }) => {
      const key = file ? await uploadImage(file) : null;
      return api("/profiles/me", { method: "PATCH", body: { [field]: key } });
    },
    onSuccess: async (_, v) => {
      await refresh();
      qc.invalidateQueries({ queryKey: ["page"] });
      toast(v.file ? (v.field === "logoKey" ? "Logo updated" : "Cover updated") : "Removed");
    },
  });
  const pick = (field: "logoKey" | "coverKey") => (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (file) set.mutate({ field, file });
  };
  const busy = set.isPending ? set.variables?.field : undefined;
  return (
    <section className="flex flex-col gap-3 px-4" aria-labelledby="photos-h">
      <h2 id="photos-h" className="label mb-0">
        Logo and cover photo
      </h2>
      <div className="relative">
        <label className="block cursor-pointer overflow-hidden rounded-2xl border border-line">
          {profile.coverKey ? (
            <img src={mediaUrl(profile.coverKey)} alt="Cover photo" className="aspect-[16/7] w-full object-cover" />
          ) : (
            <span className="flex aspect-[16/7] w-full flex-col items-center justify-center gap-1 bg-wash text-muted">
              <Icon name="image" />
              <span className="text-sm font-semibold">{busy === "coverKey" ? "Uploading…" : "Add a cover photo"}</span>
            </span>
          )}
          <input type="file" accept="image/*" className="sr-only" onChange={pick("coverKey")} aria-label="Choose cover photo" />
        </label>
        <label className="absolute -bottom-6 left-3 flex size-20 cursor-pointer items-center justify-center overflow-hidden rounded-[22px] border-4 border-white bg-fill">
          {profile.logoKey ? (
            <img src={mediaUrl(profile.logoKey)} alt="Logo" className="size-full object-cover" />
          ) : (
            <span className="flex flex-col items-center text-[11px] font-semibold text-muted">
              <Icon name="camera" size={20} />
              {busy === "logoKey" ? "…" : "Logo"}
            </span>
          )}
          <input type="file" accept="image/*" className="sr-only" onChange={pick("logoKey")} aria-label="Choose logo" />
        </label>
      </div>
      <div className="flex justify-end gap-4 text-sm font-semibold">
        {profile.logoKey && (
          <button type="button" className="text-error" onClick={() => set.mutate({ field: "logoKey", file: null })} disabled={set.isPending}>
            Remove logo
          </button>
        )}
        {profile.coverKey && (
          <button type="button" className="text-error" onClick={() => set.mutate({ field: "coverKey", file: null })} disabled={set.isPending}>
            Remove cover
          </button>
        )}
      </div>
      <ErrorNote error={set.error} />
    </section>
  );
}

/**
 * A business's own card design (a photo or image of the card it already has). It shows in place of the
 * coloured card on its page and in people's saved cards. Saves as soon as it's picked.
 */
export function CardImagePicker({ profile }: { profile: OwnProfile }) {
  const { refresh } = useSession();
  const qc = useQueryClient();
  const set = useMutation({
    mutationFn: async (file: File | null) => {
      // Cards carry small print, so keep more detail than a photo, and give see-through designs a white background.
      const key = file ? await uploadMedia(await compressImage(file, 1800, 0.88, "#ffffff"), "image") : null;
      return api("/profiles/me", { method: "PATCH", body: { cardImageKey: key } });
    },
    onSuccess: async (_, file) => {
      await refresh();
      qc.invalidateQueries({ queryKey: ["page"] });
      toast(file ? "Card design updated" : "Card design removed");
    },
  });
  const pick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (file) set.mutate(file);
  };
  const busy = set.isPending && set.variables !== null;
  return (
    <section className="flex flex-col gap-3 px-4" aria-labelledby="card-image-h">
      <div>
        <h2 id="card-image-h" className="label mb-0">
          Your own card design
        </h2>
        <p className="mt-1 text-[13px] leading-5 text-muted">
          Already have a printed card or a design you like? Add it and it shows as your card. Everyone who opens your page can see it, so anything on it is public.
        </p>
      </div>
      {profile.cardImageKey && (
        <img src={mediaUrl(profile.cardImageKey)} alt="Your card design" className="block max-h-80 w-full rounded-2xl border border-line bg-fill object-contain" />
      )}
      <div className="grid grid-cols-2 gap-2">
        <label className={`btn-secondary cursor-pointer ${set.isPending ? "pointer-events-none opacity-60" : ""}`}>
          <Icon name="image" size={18} />
          {busy ? "Uploading…" : profile.cardImageKey ? "Replace" : "Upload image"}
          <input type="file" accept="image/*" className="sr-only" onChange={pick} disabled={set.isPending} />
        </label>
        {profile.cardImageKey ? (
          <button type="button" className="btn-secondary text-error!" onClick={() => set.mutate(null)} disabled={set.isPending}>
            Remove
          </button>
        ) : (
          <label className={`btn-secondary cursor-pointer ${set.isPending ? "pointer-events-none opacity-60" : ""}`}>
            <Icon name="camera" size={18} />
            Take a photo
            <input type="file" accept="image/*" capture="environment" className="sr-only" onChange={pick} disabled={set.isPending} />
          </label>
        )}
      </div>
      <ErrorNote error={set.error} />
    </section>
  );
}
