import type { OwnProfile } from "@lcu/shared/core";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api, mediaUrl } from "../lib/api";
import { uploadImage } from "../lib/media";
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
