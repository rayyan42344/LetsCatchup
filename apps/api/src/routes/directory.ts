import { catalogItemSchema } from "@lcu/shared";
import { Hono, type Context } from "hono";
import type { AppEnv, ProfileRow } from "../env";
import { newId } from "../lib/crypto";
import { body, fail, now } from "../lib/http";
import { getProfileByUsername, profileStats, relationTo, toPublic } from "../lib/profiles";
import { readSession, requireProfile, requireUser } from "../lib/session";

interface CatalogRow {
  id: string;
  name: string;
  price: number | null;
  currency: string | null;
  photo_key: string | null;
  position: number;
}
const toItem = (r: CatalogRow) => ({
  id: r.id,
  name: r.name,
  price: r.price ?? undefined,
  currency: r.currency ?? undefined,
  photoKey: r.photo_key ?? undefined,
});

/** The viewer's acting profile, when signed in and the header names one of theirs. */
async function viewerProfileId(c: Context<AppEnv>) {
  const user = await readSession(c);
  const id = c.req.header("X-Profile-Id");
  if (!user || !id) return null;
  const own = await c.env.DB.prepare("SELECT id FROM profiles WHERE id = ? AND user_id = ?").bind(id, user.id).first<{ id: string }>();
  return own?.id ?? null;
}

export const directory = new Hono<AppEnv>()
  /** A public page: anyone can view; contact fields follow the owner's privacy settings. */
  .get("/profiles/:username", async (c) => {
    const row = await getProfileByUsername(c.env, c.req.param("username"));
    if (!row) return fail(404, "No one with that username");
    const viewer = await viewerProfileId(c);
    const relation = await relationTo(c.env, viewer, row);
    const profile = toPublic(row, relation, await profileStats(c.env, row.id));
    const { results } = await c.env.DB.prepare("SELECT * FROM catalog_items WHERE profile_id = ? ORDER BY position, created_at")
      .bind(row.id)
      .all<CatalogRow>();
    const conn = viewer
      ? await c.env.DB.prepare("SELECT id, status FROM connections WHERE owner_profile_id = ? AND contact_profile_id = ?")
          .bind(viewer, row.id)
          .first<{ id: string; status: string }>()
      : null;
    const following = viewer
      ? !!(await c.env.DB.prepare("SELECT 1 FROM follows WHERE follower_profile_id = ? AND followed_profile_id = ?").bind(viewer, row.id).first())
      : false;
    return c.json({ profile, catalog: results.map(toItem), connection: conn ?? null, following });
  })
  .get("/search", async (c) => {
    const q = (c.req.query("q") ?? "").trim().toLowerCase();
    const where = ["kind IN ('business','home')"];
    const args: unknown[] = [];
    if (q) {
      where.push("(LOWER(name) LIKE ? OR username LIKE ? OR LOWER(COALESCE(category,'')) LIKE ? OR LOWER(COALESCE(event_name,'')) LIKE ?)");
      const like = `%${q}%`;
      args.push(like, like, like, like);
    }
    const { results } = await c.env.DB.prepare(`SELECT * FROM profiles WHERE ${where.join(" AND ")} ORDER BY created_at DESC LIMIT 40`)
      .bind(...args)
      .all<ProfileRow>();
    return c.json({ results: results.map((r) => toPublic(r, "none")) });
  })
  .post("/follows/:username", requireUser, requireProfile, async (c) => {
    const row = await getProfileByUsername(c.env, c.req.param("username"));
    if (!row) return fail(404, "No one with that username");
    if (row.id === c.get("profile").id) fail(400, "You cannot follow yourself");
    await c.env.DB.prepare("INSERT OR IGNORE INTO follows (follower_profile_id, followed_profile_id, created_at) VALUES (?,?,?)")
      .bind(c.get("profile").id, row.id, now())
      .run();
    return c.json({ following: true });
  })
  .delete("/follows/:username", requireUser, requireProfile, async (c) => {
    const row = await getProfileByUsername(c.env, c.req.param("username"));
    if (row)
      await c.env.DB.prepare("DELETE FROM follows WHERE follower_profile_id = ? AND followed_profile_id = ?").bind(c.get("profile").id, row.id).run();
    return c.json({ following: false });
  })
  .post("/catalog", requireUser, requireProfile, async (c) => {
    const input = await body(c, catalogItemSchema);
    const me = c.get("profile");
    if (me.kind === "personal") fail(400, "Only business profiles have a menu or catalog");
    const n = await c.env.DB.prepare("SELECT COUNT(*) AS n FROM catalog_items WHERE profile_id = ?").bind(me.id).first<{ n: number }>();
    if ((n?.n ?? 0) >= 100) fail(400, "Up to 100 items");
    const id = newId();
    await c.env.DB.prepare("INSERT INTO catalog_items (id, profile_id, name, price, currency, photo_key, position, created_at) VALUES (?,?,?,?,?,?,?,?)")
      .bind(id, me.id, input.name, input.price ?? null, input.currency ?? null, input.photoKey ?? null, n?.n ?? 0, now())
      .run();
    return c.json({ item: { id, ...input } }, 201);
  })
  .delete("/catalog/:id", requireUser, requireProfile, async (c) => {
    await c.env.DB.prepare("DELETE FROM catalog_items WHERE id = ? AND profile_id = ?").bind(c.req.param("id"), c.get("profile").id).run();
    return c.json({ ok: true });
  });
