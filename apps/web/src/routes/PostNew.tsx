import {
  BUSINESS_POST_AUDIENCES,
  EXPERIENCE_PROMPTS,
  PERSONAL_POST_AUDIENCES,
  POST_AUDIENCE_LABELS,
  type Post,
  type PostAudience,
  type PublicProfile,
  type WalletEntry,
} from "@lcu/shared/core";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { ProfileAvatar } from "../components/contact";
import { Icon } from "../components/Icon";
import { Tip } from "../components/Tip";
import { ErrorNote, TopBar, toast } from "../components/ui";
import { api, mediaUrl } from "../lib/api";
import { money } from "../lib/format";
import { uploadImage } from "../lib/media";
import { useSession } from "../lib/session";

const BUSINESS_HINTS: Record<PostAudience, string> = {
  private: "Only you",
  met: "Only people who scanned you in person",
  followers: "Your followers and people you met",
  everyone: "Anyone on LetsCatchup",
};
const PERSONAL_HINTS: Record<PostAudience, string> = {
  private: "Only you can see it",
  met: "",
  followers: "People who follow you",
  everyone: "Anyone on LetsCatchup. A tagged shop also shows it on its page",
};
const EXAMPLES: Record<string, string> = {
  "Who did you meet?": "Met the team behind… at… They were…",
  "What did you buy?": "Got the… from… Worth it because…",
  "Where did you go?": "Spent the afternoon at… Loved…",
  "How was the service?": "They helped me with… Quick, friendly…",
};

const ANYTHING = "Write anything: a note, what it cost, a good deal, who you met…";

type Tagged = Pick<PublicProfile, "id" | "username" | "name" | "kind" | "logoKey">;

/**
 * F7: a business posts what's new, optionally tied to a menu item so people can order from it.
 * A personal profile shares an experience: someone they met, something they bought, a place they went,
 * optionally tagged with that shop or person. Personal posts start private.
 */
export default function PostNew() {
  const { profile } = useSession();
  const nav = useNavigate();
  const qc = useQueryClient();
  const [params] = useSearchParams();
  const personal = profile?.kind === "personal";
  const [text, setText] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [itemId, setItemId] = useState("");
  const [audience, setAudience] = useState<PostAudience>(personal ? "private" : "everyone");
  // Optional starters only: nothing is picked at first, and a second tap clears the pick.
  const [prompt, setPrompt] = useState<string | null>(null);
  const [tag, setTag] = useState<Tagged | null>(null);
  useEffect(() => setAudience(personal ? "private" : "everyone"), [personal]);
  // Opened from a shop's page: start with that shop tagged.
  const presetTag = params.get("tag");
  const preset = useQuery({
    queryKey: ["page-lite", presetTag],
    queryFn: () => api<{ profile: PublicProfile }>(`/profiles/${encodeURIComponent(presetTag!)}`),
    enabled: !!presetTag && personal,
  });
  useEffect(() => {
    if (preset.data && preset.data.profile.id !== profile?.id) setTag(preset.data.profile);
  }, [preset.data, profile?.id]);
  const menu = useQuery({
    queryKey: ["page-lite", profile?.username],
    queryFn: () => api<{ catalog: { id: string; name: string; price?: number; currency?: string; photoKey?: string }[] }>(`/profiles/${profile!.username}`),
    enabled: !!profile && !personal,
  });
  const preview = useMemo(() => (photo ? URL.createObjectURL(photo) : undefined), [photo]);
  useEffect(() => () => void (preview && URL.revokeObjectURL(preview)), [preview]);
  const post = useMutation({
    mutationFn: async () => {
      const photoKey = photo ? await uploadImage(photo) : undefined;
      return api<{ post: Post }>("/posts", {
        body: { text: text.trim() || undefined, photoKey, catalogItemId: personal ? undefined : itemId || undefined, audience, tag: personal ? tag?.username : undefined },
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["posts"] });
      qc.invalidateQueries({ queryKey: ["feed"] });
      toast(audience === "private" ? "Saved, only you can see it" : "Posted");
      nav(`/p/${profile!.username}`, { replace: true });
    },
  });
  const catalog = personal ? [] : (menu.data?.catalog ?? []);
  const audiences: readonly PostAudience[] = personal ? PERSONAL_POST_AUDIENCES : BUSINESS_POST_AUDIENCES;
  const hints = personal ? PERSONAL_HINTS : BUSINESS_HINTS;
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
        title={personal ? "Share an experience" : "New post"}
        right={
          <button className="btn-primary mr-1 h-9 px-4 text-sm" disabled={!ready}>
            {post.isPending ? "Posting…" : "Post"}
          </button>
        }
      />
      <div className="flex flex-col gap-5 px-4 pt-2">
        {personal ? (
          <div>
            <label className="label" htmlFor="ptext">
              Your post
            </label>
            <textarea
              id="ptext"
              className="field min-h-28"
              maxLength={1000}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={(prompt && EXAMPLES[prompt]) || ANYTHING}
            />
            <p className="mt-3 text-xs font-semibold text-muted">Need an idea? (optional)</p>
            <div className="-mx-4 mt-1.5 flex gap-2 overflow-x-auto px-4" role="group" aria-label="Ideas for your post, optional">
              {EXPERIENCE_PROMPTS.map((p) => (
                <button
                  key={p}
                  type="button"
                  aria-pressed={prompt === p}
                  className={`h-9 shrink-0 rounded-full border px-3.5 text-sm font-semibold ${prompt === p ? "border-ink bg-ink text-white" : "border-line"}`}
                  onClick={() => {
                    setPrompt(prompt === p ? null : p);
                    document.getElementById("ptext")?.focus();
                  }}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div>
            <label className="label" htmlFor="ptext">
              What's new?
            </label>
            <textarea id="ptext" className="field min-h-28" maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} placeholder="Fresh batch today, new flavour, where to find you this weekend…" />
          </div>
        )}
        {personal && <TagPicker value={tag} onChange={setTag} selfId={profile?.id} />}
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
          <Tip id={personal ? "postsPersonal" : "posts"} className="mb-2" />
          <div className="flex flex-col gap-2">
            {audiences.map((a) => (
              <label key={a} className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border px-3 py-2 ${audience === a ? "border-ink bg-fill" : "border-line"}`}>
                <input type="radio" name="aud" className="size-4 accent-[var(--color-ink)]" checked={audience === a} onChange={() => setAudience(a)} />
                <span>
                  <span className="block font-semibold">{POST_AUDIENCE_LABELS[a]}</span>
                  <span className="text-xs text-muted">{hints[a]}</span>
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

/** Tag the one shop, business or person the post is about: shops by search, people from those you met in person. */
function TagPicker({ value, onChange, selfId }: { value: Tagged | null; onChange: (t: Tagged | null) => void; selfId?: string }) {
  const [q, setQ] = useState("");
  const term = q.trim().replace(/^@/, "");
  const shops = useQuery({
    queryKey: ["tag-shops", term],
    queryFn: () => api<{ results: PublicProfile[] }>(`/search?q=${encodeURIComponent(term)}`),
    enabled: term.length >= 2,
    staleTime: 30_000,
  });
  const met = useQuery({
    queryKey: ["wallet", "all", term],
    queryFn: () => api<{ entries: WalletEntry[] }>(`/connections?filter=all&q=${encodeURIComponent(term)}`),
    enabled: term.length >= 2,
    staleTime: 30_000,
  });
  const options = useMemo(() => {
    const seen = new Set<string>();
    const out: Tagged[] = [];
    const add = (p: Tagged | null | undefined) => {
      if (p && p.id !== selfId && !seen.has(p.id)) {
        seen.add(p.id);
        out.push(p);
      }
    };
    // People only when met in person, as the server requires; shops either way.
    for (const e of met.data?.entries ?? []) if (e.profile && (e.profile.kind !== "personal" || e.via === "qr" || e.via === "nfc")) add(e.profile);
    for (const p of shops.data?.results ?? []) add(p);
    return out.slice(0, 6);
  }, [met.data, shops.data, selfId]);

  if (value)
    return (
      <div>
        <span className="label">About</span>
        <div className="flex items-center gap-3 rounded-xl border border-line px-3 py-2">
          <ProfileAvatar profile={value} name={value.name} size={36} />
          <span className="min-w-0 flex-1">
            <span className="block truncate font-semibold">{value.name}</span>
            <span className="block truncate text-xs text-muted">@{value.username}</span>
          </span>
          <button type="button" className="icon-btn" aria-label={`Remove ${value.name}`} onClick={() => onChange(null)}>
            <Icon name="x" />
          </button>
        </div>
      </div>
    );
  return (
    <div>
      <label className="label" htmlFor="ptag">
        Tag a shop or person (optional)
      </label>
      <input id="ptag" className="field" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name or @username" autoComplete="off" />
      {term.length >= 2 && options.length > 0 && (
        <ul className="mt-1 overflow-hidden rounded-xl border border-line">
          {options.map((p) => (
            <li key={p.id}>
              <button type="button" className="flex w-full items-center gap-3 px-3 py-2 text-left active:bg-wash" onClick={() => onChange(p)}>
                <ProfileAvatar profile={p} name={p.name} size={32} />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold">{p.name}</span>
                  <span className="block truncate text-xs text-muted">@{p.username}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-1 text-xs text-muted">People can be tagged once you've met them in person.</p>
    </div>
  );
}
