import {
  BUSINESS_POST_AUDIENCES,
  PERSONAL_POST_AUDIENCES,
  REACTION_EMOJIS,
  feelingSchema,
  postSchema,
  reactionSchema,
  type Post,
  type ReactionEmoji,
  type ReactionSummary,
} from "@lcu/shared";
import { Hono, type Context } from "hono";
import type { AppEnv, Env, ProfileRow } from "../env";
import { addActivity } from "../lib/activity";
import { newId } from "../lib/crypto";
import { body, fail, now } from "../lib/http";
import { metInPerson, notBlockedSql, refuseIfBlocked } from "../lib/relations";
import { getProfileByUsername, profileStats } from "../lib/profiles";
import { readSession, requireProfile, requireUser } from "../lib/session";

const FEED_PAGE = 20;

interface PostRow {
  id: string;
  author_profile_id: string;
  text: string | null;
  photo_key: string | null;
  catalog_item_id: string | null;
  audience: Post["audience"];
  tagged_profile_id: string | null;
  created_at: number;
  a_username: string;
  a_name: string;
  a_kind: ProfileRow["kind"];
  a_logo: string | null;
  a_category: string | null;
  i_name: string | null;
  i_price: number | null;
  i_currency: string | null;
  i_photo: string | null;
  t_username: string | null;
  t_name: string | null;
  t_kind: ProfileRow["kind"] | null;
  t_logo: string | null;
  proof_met: number;
  proof_ordered: number;
}

/**
 * Proof on a tag comes from what the app saw happen, never from the post itself:
 * met means one of them scanned the other in person; ordered means the author's order was accepted or done.
 */
const POST_SELECT = `SELECT p.*, a.username AS a_username, a.name AS a_name, a.kind AS a_kind, a.logo_key AS a_logo, a.category AS a_category,
  i.name AS i_name, i.price AS i_price, i.currency AS i_currency, i.photo_key AS i_photo,
  t.username AS t_username, t.name AS t_name, t.kind AS t_kind, t.logo_key AS t_logo,
  (t.id IS NOT NULL AND EXISTS (SELECT 1 FROM connections pc WHERE pc.via IN ('qr','nfc') AND
     ((pc.owner_profile_id = p.author_profile_id AND pc.contact_profile_id = t.id) OR (pc.owner_profile_id = t.id AND pc.contact_profile_id = p.author_profile_id)))) AS proof_met,
  (t.id IS NOT NULL AND EXISTS (SELECT 1 FROM requests pr WHERE pr.kind = 'order' AND pr.from_profile_id = p.author_profile_id
     AND pr.to_profile_id = t.id AND pr.status IN ('accepted','done'))) AS proof_ordered
  FROM posts p JOIN profiles a ON a.id = p.author_profile_id LEFT JOIN catalog_items i ON i.id = p.catalog_item_id
  LEFT JOIN profiles t ON t.id = p.tagged_profile_id`;

const toPost = (r: PostRow, viewer: string | null): Post => ({
  id: r.id,
  author: {
    id: r.author_profile_id,
    username: r.a_username,
    name: r.a_name,
    kind: r.a_kind,
    logoKey: r.a_logo ?? undefined,
    category: r.a_category ?? undefined,
  },
  text: r.text ?? undefined,
  photoKey: r.photo_key ?? undefined,
  item:
    r.catalog_item_id && r.i_name
      ? { id: r.catalog_item_id, name: r.i_name, price: r.i_price ?? undefined, currency: r.i_currency ?? undefined, photoKey: r.i_photo ?? undefined }
      : undefined,
  audience: r.audience,
  tag:
    r.tagged_profile_id && r.t_username
      ? { id: r.tagged_profile_id, username: r.t_username, name: r.t_name ?? r.t_username, kind: r.t_kind ?? "personal", logoKey: r.t_logo ?? undefined }
      : undefined,
  proof: r.tagged_profile_id && r.t_username ? { met: !!r.proof_met, ordered: !!r.proof_ordered } : undefined,
  createdAt: r.created_at,
  mine: viewer === r.author_profile_id,
});

/**
 * SQL deciding whether viewer ?1 may see post p.
 * Private: only the author. Everyone: anyone. Followers: people who follow the author.
 * A business's posts also reach people it met in person, for Met and Followers alike;
 * a personal profile's Followers posts mean followers only, as the person chose.
 */
const MAY_SEE = `(p.author_profile_id = ?1 OR p.audience = 'everyone'
  OR (p.audience IN ('met','followers') AND a.kind <> 'personal' AND EXISTS (SELECT 1 FROM connections mc WHERE mc.via IN ('qr','nfc') AND
       ((mc.owner_profile_id = ?1 AND mc.contact_profile_id = p.author_profile_id) OR (mc.owner_profile_id = p.author_profile_id AND mc.contact_profile_id = ?1))))
  OR (p.audience = 'followers' AND EXISTS (SELECT 1 FROM follows f WHERE f.follower_profile_id = ?1 AND f.followed_profile_id = p.author_profile_id)))`;

/** Cursor is "createdAt_id" of the last post on the previous page. */
function cursorSql(cursor: string | undefined) {
  if (!cursor) return { sql: "", args: [] as unknown[] };
  const [t, id] = cursor.split("_");
  const at = Number(t);
  if (!Number.isFinite(at) || !id) return fail(400, "Bad cursor");
  return { sql: " AND (p.created_at < ? OR (p.created_at = ? AND p.id < ?))", args: [at, at, id] };
}

async function viewerProfileId(c: Context<AppEnv>) {
  const user = await readSession(c);
  const id = c.req.header("X-Profile-Id");
  if (!user || !id) return null;
  const own = await c.env.DB.prepare("SELECT id FROM profiles WHERE id = ? AND user_id = ?").bind(id, user.id).first<{ id: string }>();
  return own?.id ?? null;
}

export async function reactionSummary(env: Env, targetId: string, viewer: string | null): Promise<ReactionSummary> {
  const { results } = await env.DB.prepare(
    "SELECT emoji, COUNT(*) AS n FROM reactions WHERE target_profile_id = ? GROUP BY emoji ORDER BY n DESC, emoji",
  )
    .bind(targetId)
    .all<{ emoji: ReactionEmoji; n: number }>();
  const mine = viewer
    ? await env.DB.prepare("SELECT emoji FROM reactions WHERE profile_id = ? AND target_profile_id = ?").bind(viewer, targetId).first<{ emoji: ReactionEmoji }>()
    : null;
  return { total: results.reduce((a, r) => a + r.n, 0), counts: results, mine: mine?.emoji };
}

async function businessByUsername(env: Env, username: string) {
  const row = await getProfileByUsername(env, username);
  if (!row) return fail(404, "No one with that username");
  return row;
}

export const social = new Hono<AppEnv>()
  /* ---------- F5 feelings ---------- */
  .put("/feelings/:username", requireUser, requireProfile, async (c) => {
    const { value } = await body(c, feelingSchema);
    const me = c.get("profile");
    const target = await businessByUsername(c.env, c.req.param("username"));
    if (target.id === me.id || target.user_id === me.user_id) fail(400, "You can't rate your own page");
    if (target.kind === "personal") fail(400, "Only business pages can be rated");
    await refuseIfBlocked(c.env, me.id, target.id);
    if (!(await metInPerson(c.env, me.id, target.id))) fail(403, "You can rate a business only after meeting them in person");
    await c.env.DB.prepare(
      `INSERT INTO feelings (rater_profile_id, business_profile_id, value, updated_at) VALUES (?,?,?,?)
       ON CONFLICT (rater_profile_id, business_profile_id) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
    )
      .bind(me.id, target.id, value, now())
      .run();
    return c.json({ value, stats: await profileStats(c.env, target.id) });
  })
  .delete("/feelings/:username", requireUser, requireProfile, async (c) => {
    const target = await businessByUsername(c.env, c.req.param("username"));
    await c.env.DB.prepare("DELETE FROM feelings WHERE rater_profile_id = ? AND business_profile_id = ?").bind(c.get("profile").id, target.id).run();
    return c.json({ value: null, stats: await profileStats(c.env, target.id) });
  })

  /* ---------- F6 reactions ---------- */
  .put("/reactions/:username", requireUser, requireProfile, async (c) => {
    const { emoji } = await body(c, reactionSchema);
    const me = c.get("profile");
    const target = await businessByUsername(c.env, c.req.param("username"));
    if (target.id === me.id) fail(400, "You can't react to your own page");
    if (target.kind === "personal") fail(400, "Reactions are for business pages");
    await refuseIfBlocked(c.env, me.id, target.id);
    await c.env.DB.prepare(
      `INSERT INTO reactions (profile_id, target_profile_id, emoji, created_at) VALUES (?,?,?,?)
       ON CONFLICT (profile_id, target_profile_id) DO UPDATE SET emoji = excluded.emoji, created_at = excluded.created_at`,
    )
      .bind(me.id, target.id, emoji, now())
      .run();
    return c.json({ reactions: await reactionSummary(c.env, target.id, me.id) });
  })
  .delete("/reactions/:username", requireUser, requireProfile, async (c) => {
    const target = await businessByUsername(c.env, c.req.param("username"));
    await c.env.DB.prepare("DELETE FROM reactions WHERE profile_id = ? AND target_profile_id = ?").bind(c.get("profile").id, target.id).run();
    return c.json({ reactions: await reactionSummary(c.env, target.id, c.get("profile").id) });
  })
  /** The full list behind "+N": who reacted with what, newest first. */
  .get("/reactions/:username", async (c) => {
    const target = await businessByUsername(c.env, c.req.param("username"));
    const viewer = await viewerProfileId(c);
    const { results } = await c.env.DB.prepare(
      `SELECT r.emoji, r.created_at, p.id, p.username, p.name, p.kind, p.logo_key FROM reactions r JOIN profiles p ON p.id = r.profile_id
       WHERE r.target_profile_id = ? ORDER BY r.created_at DESC LIMIT 200`,
    )
      .bind(target.id)
      .all<{ emoji: string; created_at: number; id: string; username: string; name: string; kind: string; logo_key: string | null }>();
    return c.json({
      summary: await reactionSummary(c.env, target.id, viewer),
      people: results.map((r) => ({ emoji: r.emoji, profile: { id: r.id, username: r.username, name: r.name, kind: r.kind, logoKey: r.logo_key ?? undefined } })),
    });
  })

  /* ---------- F7 posts and feed ---------- */
  .post("/posts", requireUser, requireProfile, async (c) => {
    const input = await body(c, postSchema);
    const me = c.get("profile");
    const personal = me.kind === "personal";
    const audience = input.audience ?? (personal ? "private" : "everyone");
    const allowed: readonly string[] = personal ? PERSONAL_POST_AUDIENCES : BUSINESS_POST_AUDIENCES;
    if (!allowed.includes(audience)) fail(400, personal ? "Choose Only me, Followers or Everyone" : "Choose People I met, Followers or Everyone");
    if (input.catalogItemId && personal) fail(400, "Menu items are for business pages");
    let tagged: ProfileRow | null = null;
    if (input.tag) {
      if (!personal) fail(400, "Tags are for personal posts");
      const t = (await getProfileByUsername(c.env, input.tag)) ?? fail(404, "No one with that username");
      if (t.id === me.id || t.user_id === me.user_id) fail(400, "Tag someone else");
      await refuseIfBlocked(c.env, me.id, t.id);
      // Anyone can post about a shop, but a person only after meeting them, so strangers can't be named in posts.
      if (t.kind === "personal" && !(await metInPerson(c.env, me.id, t.id))) fail(403, "You can tag a person only after meeting them in person");
      tagged = t;
    }
    if (input.photoKey) {
      const up = await c.env.DB.prepare("SELECT key FROM uploads WHERE key = ? AND user_id = ?").bind(input.photoKey, c.get("user").id).first();
      if (!up || !input.photoKey.startsWith("p/")) fail(400, "Unknown upload");
    }
    if (input.catalogItemId) {
      const it = await c.env.DB.prepare("SELECT id FROM catalog_items WHERE id = ? AND profile_id = ?").bind(input.catalogItemId, me.id).first();
      if (!it) fail(400, "That item is not on your menu");
    }
    const id = newId();
    // Strictly increasing timestamps per author keep paging stable when two posts land in the same millisecond.
    const last = await c.env.DB.prepare("SELECT MAX(created_at) AS t FROM posts WHERE author_profile_id = ?").bind(me.id).first<{ t: number | null }>();
    const at = Math.max(now(), (last?.t ?? 0) + 1);
    await c.env.DB.prepare(
      "INSERT INTO posts (id, author_profile_id, text, photo_key, catalog_item_id, audience, tagged_profile_id, created_at) VALUES (?,?,?,?,?,?,?,?)",
    )
      .bind(id, me.id, input.text ?? null, input.photoKey ?? null, input.catalogItemId ?? null, audience, tagged?.id ?? null, at)
      .run();
    if (tagged && audience === "everyone") await addActivity(c.env, tagged.id, "tagged", `${me.name} posted about you`, me.id, id);
    const row = await c.env.DB.prepare(`${POST_SELECT} WHERE p.id = ?`).bind(id).first<PostRow>();
    return c.json({ post: toPost(row!, me.id) }, 201);
  })
  .delete("/posts/:id", requireUser, requireProfile, async (c) => {
    const res = await c.env.DB.prepare("DELETE FROM posts WHERE id = ? AND author_profile_id = ?").bind(c.req.param("id"), c.get("profile").id).run();
    if (!res.meta.changes) fail(404, "Post not found");
    return c.json({ ok: true });
  })
  /** Every post shared with everyone, newest first: what Explore shows, signed in or not. */
  .get("/posts/public", async (c) => {
    const viewer = await viewerProfileId(c);
    const cur = cursorSql(c.req.query("cursor"));
    // An optional word matches the caption, the item, or who wrote or is tagged in it. Only Everyone posts ever show.
    const term = (c.req.query("q") ?? "").trim().replace(/^@/, "").toLowerCase().slice(0, 80);
    const match = term
      ? ` AND (LOWER(COALESCE(p.text,'')) LIKE ?2 OR LOWER(COALESCE(i.name,'')) LIKE ?2 OR LOWER(a.name) LIKE ?2 OR a.username LIKE ?2
           OR LOWER(COALESCE(t.name,'')) LIKE ?2 OR COALESCE(t.username,'') LIKE ?2)`
      : "";
    const { results } = await c.env.DB.prepare(
      `${POST_SELECT} WHERE p.audience = 'everyone' AND ${notBlockedSql("?1", "p.author_profile_id")}${match}${cur.sql}
       ORDER BY p.created_at DESC, p.id DESC LIMIT ${FEED_PAGE}`,
    )
      .bind(viewer ?? "", ...(term ? [`%${term}%`] : []), ...cur.args)
      .all<PostRow>();
    const lastPost = results.at(-1);
    return c.json({
      posts: results.map((r) => toPost(r, viewer)),
      next: results.length === FEED_PAGE && lastPost ? `${lastPost.created_at}_${lastPost.id}` : null,
    });
  })
  .get("/posts/by/:username", async (c) => {
    const author = await businessByUsername(c.env, c.req.param("username"));
    const viewer = await viewerProfileId(c);
    const cur = cursorSql(c.req.query("cursor"));
    const { results } = await c.env.DB.prepare(
      `${POST_SELECT} WHERE p.author_profile_id = ?2 AND ${MAY_SEE} AND ${notBlockedSql("?1", "p.author_profile_id")}${cur.sql}
       ORDER BY p.created_at DESC, p.id DESC LIMIT ${FEED_PAGE}`,
    )
      .bind(viewer ?? "", author.id, ...cur.args)
      .all<PostRow>();
    const posts = results.map((r) => toPost(r, viewer));
    const lastPost = results.at(-1);
    return c.json({ posts, next: results.length === FEED_PAGE && lastPost ? `${lastPost.created_at}_${lastPost.id}` : null });
  })
  /** Everyone posts that tag this profile: what visitors and customers say about a shop, like reviews. */
  .get("/posts/about/:username", async (c) => {
    const subject = await businessByUsername(c.env, c.req.param("username"));
    const viewer = await viewerProfileId(c);
    const cur = cursorSql(c.req.query("cursor"));
    const { results } = await c.env.DB.prepare(
      `${POST_SELECT} WHERE p.tagged_profile_id = ?2 AND p.audience = 'everyone'
         AND ${notBlockedSql("?1", "p.author_profile_id")} AND ${notBlockedSql("?2", "p.author_profile_id")}${cur.sql}
       ORDER BY p.created_at DESC, p.id DESC LIMIT ${FEED_PAGE}`,
    )
      .bind(viewer ?? "", subject.id, ...cur.args)
      .all<PostRow>();
    const lastPost = results.at(-1);
    return c.json({
      posts: results.map((r) => toPost(r, viewer)),
      next: results.length === FEED_PAGE && lastPost ? `${lastPost.created_at}_${lastPost.id}` : null,
    });
  })
  .get("/feed", requireUser, requireProfile, async (c) => {
    const me = c.get("profile");
    const cur = cursorSql(c.req.query("cursor"));
    const { results } = await c.env.DB.prepare(
      `${POST_SELECT} WHERE (p.author_profile_id = ?1
          OR EXISTS (SELECT 1 FROM follows f WHERE f.follower_profile_id = ?1 AND f.followed_profile_id = p.author_profile_id)
          OR EXISTS (SELECT 1 FROM connections mc WHERE mc.via IN ('qr','nfc') AND
               ((mc.owner_profile_id = ?1 AND mc.contact_profile_id = p.author_profile_id) OR (mc.owner_profile_id = p.author_profile_id AND mc.contact_profile_id = ?1))))
        AND ${MAY_SEE} AND ${notBlockedSql("?1", "p.author_profile_id")}${cur.sql}
       ORDER BY p.created_at DESC, p.id DESC LIMIT ${FEED_PAGE}`,
    )
      .bind(me.id, ...cur.args)
      .all<PostRow>();
    const lastPost = results.at(-1);
    return c.json({
      posts: results.map((r) => toPost(r, me.id)),
      next: results.length === FEED_PAGE && lastPost ? `${lastPost.created_at}_${lastPost.id}` : null,
    });
  });

export const isReaction = (e: string): e is ReactionEmoji => (REACTION_EMOJIS as readonly string[]).includes(e);
