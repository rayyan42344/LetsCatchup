import { POST_AUDIENCE_LABELS, POST_AUDIENCES, type Post, type PostAudience } from "@lcu/shared/core";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { Icon } from "../components/Icon";
import { Tip } from "../components/Tip";
import { ErrorNote, TopBar, toast } from "../components/ui";
import { api, mediaUrl } from "../lib/api";
import { money } from "../lib/format";
import { uploadImage } from "../lib/media";
import { useSession } from "../lib/session";

const HINTS: Record<PostAudience, string> = {
  met: "Only people who scanned you in person",
  followers: "Your followers and people you met",
  everyone: "Anyone on LetsCatchup",
};

/** F7: a business posts what's new, optionally tied to a menu item so people can order from it. */
export default function PostNew() {
  const { profile } = useSession();
  const nav = useNavigate();
  const qc = useQueryClient();
  const [text, setText] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [itemId, setItemId] = useState("");
  const [audience, setAudience] = useState<PostAudience>("everyone");
  const menu = useQuery({
    queryKey: ["page-lite", profile?.username],
    queryFn: () => api<{ catalog: { id: string; name: string; price?: number; currency?: string; photoKey?: string }[] }>(`/profiles/${profile!.username}`),
    enabled: !!profile,
  });
  const preview = useMemo(() => (photo ? URL.createObjectURL(photo) : undefined), [photo]);
  useEffect(() => () => void (preview && URL.revokeObjectURL(preview)), [preview]);
  const post = useMutation({
    mutationFn: async () => {
      const photoKey = photo ? await uploadImage(photo) : undefined;
      return api<{ post: Post }>("/posts", { body: { text: text.trim() || undefined, photoKey, catalogItemId: itemId || undefined, audience } });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["posts"] });
      qc.invalidateQueries({ queryKey: ["feed"] });
      toast("Posted");
      nav(`/p/${profile!.username}`, { replace: true });
    },
  });
  if (profile?.kind === "personal")
    return (
      <>
        <TopBar back title="New post" />
        <p className="p-4 text-sm text-muted">Posts are for business pages. Switch to your business page from Profile to post.</p>
      </>
    );
  const catalog = menu.data?.catalog ?? [];
  const ready = (text.trim() || photo || itemId) && !post.isPending;
  return (
    <form
      className="pb-8"
      onSubmit={(e) => {
        e.preventDefault();
        if (ready) post.mutate();
      }}
    >
      <TopBar
        back
        title="New post"
        right={
          <button className="btn-primary mr-1 h-9 px-4 text-sm" disabled={!ready}>
            {post.isPending ? "Posting…" : "Post"}
          </button>
        }
      />
      <div className="flex flex-col gap-5 px-4 pt-2">
        <div>
          <label className="label" htmlFor="ptext">
            What's new?
          </label>
          <textarea id="ptext" className="field min-h-28" maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} placeholder="Fresh batch today, new flavour, where to find you this weekend…" />
        </div>
        <div>
          <span className="label">Photo</span>
          {preview ? (
            <div className="relative">
              <img src={preview} alt="Chosen photo" className="aspect-square w-full rounded-2xl object-cover" />
              <button type="button" className="icon-btn absolute right-2 top-2 bg-white/90" aria-label="Remove photo" onClick={() => setPhoto(null)}>
                <Icon name="x" />
              </button>
            </div>
          ) : (
            <label className="flex h-28 cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-line text-muted">
              <Icon name="camera" />
              <span className="text-sm font-semibold">Add a photo</span>
              <input type="file" accept="image/*" className="sr-only" onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} />
            </label>
          )}
        </div>
        {catalog.length > 0 && (
          <div>
            <label className="label" htmlFor="pitem">
              Link a menu item (people can order it from the post)
            </label>
            <select id="pitem" className="field" value={itemId} onChange={(e) => setItemId(e.target.value)}>
              <option value="">None</option>
              {catalog.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.name}
                  {i.price !== undefined ? ` · ${money(i.price, i.currency)}` : ""}
                </option>
              ))}
            </select>
            {!photo && catalog.find((i) => i.id === itemId)?.photoKey && (
              <img src={mediaUrl(catalog.find((i) => i.id === itemId)!.photoKey)} alt="" className="mt-2 size-20 rounded-xl object-cover" />
            )}
          </div>
        )}
        <fieldset>
          <legend className="label">Who sees it</legend>
          <Tip id="posts" className="mb-2" />
          <div className="flex flex-col gap-2">
            {POST_AUDIENCES.map((a) => (
              <label key={a} className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border px-3 py-2 ${audience === a ? "border-ink bg-fill" : "border-line"}`}>
                <input type="radio" name="aud" className="size-4 accent-[var(--color-ink)]" checked={audience === a} onChange={() => setAudience(a)} />
                <span>
                  <span className="block font-semibold">{POST_AUDIENCE_LABELS[a]}</span>
                  <span className="text-xs text-muted">{HINTS[a]}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <ErrorNote error={post.error} />
      </div>
    </form>
  );
}
