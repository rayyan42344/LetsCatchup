import { isAdmin } from "../lib/admin";
import { reportSchema, type ActivityItem } from "@lcu/shared";
import { Hono } from "hono";
import type { AppEnv, Env } from "../env";
import { newId } from "../lib/crypto";
import { body, fail, now } from "../lib/http";
import { minis, toMini } from "../lib/mini";
import { getProfileByUsername } from "../lib/profiles";
import { endSession, requireProfile, requireUser } from "../lib/session";
import { DEMO_PROFILE_IDS } from "../lib/demo";

interface ActivityRow {
  id: string;
  kind: ActivityItem["kind"];
  actor_profile_id: string | null;
  ref_id: string | null;
  text: string;
  created_at: number;
  read_at: number | null;
}


/** Deletes R2 objects in batches; R2 takes up to 1000 keys per call. */
async function deleteFiles(env: Env, keys: string[]) {
  for (let i = 0; i < keys.length; i += 1000) await env.MEDIA.delete(keys.slice(i, i + 1000));
}

export const account = new Hono<AppEnv>()
  /* ---------- F13 activity ---------- */
  .get("/activity", requireUser, requireProfile, async (c) => {
    const me = c.get("profile");
    const { results } = await c.env.DB.prepare("SELECT * FROM activity WHERE profile_id = ? ORDER BY created_at DESC LIMIT 100")
      .bind(me.id)
      .all<ActivityRow>();
    const people = await minis(c.env, results.map((r) => r.actor_profile_id));
    const items: ActivityItem[] = results.map((r) => ({
      id: r.id,
      kind: r.kind,
      actor: r.actor_profile_id ? people.get(r.actor_profile_id) : undefined,
      refId: r.ref_id ?? undefined,
      text: r.text,
      createdAt: r.created_at,
      read: r.read_at !== null,
    }));
    // Opening the list counts as seeing it; the items still show which were new this time.
    if (c.req.query("peek") !== "1")
      await c.env.DB.prepare("UPDATE activity SET read_at = ? WHERE profile_id = ? AND read_at IS NULL").bind(now(), me.id).run();
    return c.json({ items });
  })
  .get("/activity/unread", requireUser, requireProfile, async (c) => {
    const r = await c.env.DB.prepare("SELECT COUNT(*) AS n FROM activity WHERE profile_id = ? AND read_at IS NULL")
      .bind(c.get("profile").id)
      .first<{ n: number }>();
    return c.json({ unread: r?.n ?? 0 });
  })

  /* ---------- Blocking ---------- */
  .get("/blocks", requireUser, requireProfile, async (c) => {
    const { results } = await c.env.DB.prepare(
      "SELECT p.id, p.username, p.name, p.kind, p.logo_key FROM blocks b JOIN profiles p ON p.id = b.blocked_profile_id WHERE b.blocker_profile_id = ? ORDER BY b.created_at DESC",
    )
      .bind(c.get("profile").id)
      .all<{ id: string; username: string; name: string; kind: "personal" | "business" | "home"; logo_key: string | null }>();
    return c.json({ blocked: results.map(toMini) });
  })
  .post("/blocks/:username", requireUser, requireProfile, async (c) => {
    const me = c.get("profile");
    const target = await getProfileByUsername(c.env, c.req.param("username"));
    if (!target) return fail(404, "No one with that username");
    if (target.id === me.id) fail(400, "You can't block yourself");
    await c.env.DB.batch([
      c.env.DB.prepare("INSERT OR IGNORE INTO blocks (blocker_profile_id, blocked_profile_id, created_at) VALUES (?,?,?)").bind(me.id, target.id, now()),
      // Blocking also ends following both ways and withdraws any pending contact request between them.
      c.env.DB.prepare("DELETE FROM follows WHERE (follower_profile_id = ?1 AND followed_profile_id = ?2) OR (follower_profile_id = ?2 AND followed_profile_id = ?1)").bind(me.id, target.id),
      c.env.DB.prepare("DELETE FROM connections WHERE status = 'pending' AND ((owner_profile_id = ?1 AND contact_profile_id = ?2) OR (owner_profile_id = ?2 AND contact_profile_id = ?1))").bind(me.id, target.id),
    ]);
    return c.json({ blocked: true });
  })
  .delete("/blocks/:username", requireUser, requireProfile, async (c) => {
    const target = await getProfileByUsername(c.env, c.req.param("username"));
    if (target) await c.env.DB.prepare("DELETE FROM blocks WHERE blocker_profile_id = ? AND blocked_profile_id = ?").bind(c.get("profile").id, target.id).run();
    return c.json({ blocked: false });
  })

  /* ---------- Reports ---------- */
  .post("/reports", requireUser, requireProfile, async (c) => {
    const input = await body(c, reportSchema);
    const me = c.get("profile");
    const exists =
      input.targetType === "profile"
        ? await c.env.DB.prepare("SELECT id FROM profiles WHERE id = ?").bind(input.targetId).first()
        : input.targetType === "post"
          ? await c.env.DB.prepare("SELECT id FROM posts WHERE id = ?").bind(input.targetId).first()
          : await c.env.DB.prepare("SELECT id FROM moments WHERE id = ? AND (visibility = 'public' OR subject_profile_id = ?)").bind(input.targetId, me.id).first();
    if (!exists) fail(404, "Nothing to report there");
    await c.env.DB.prepare("INSERT INTO reports (id, reporter_profile_id, target_type, target_id, reason, created_at) VALUES (?,?,?,?,?,?)")
      .bind(newId(), me.id, input.targetType, input.targetId, input.reason, now())
      .run();
    return c.json({ ok: true }, 201);
  })
  /** The review list for the team; open only to ADMIN_EMAILS. */
  .get("/admin/reports", requireUser, async (c) => {
    if (!isAdmin(c.env, c.get("user").email)) return fail(403, "Not allowed");
    const status = c.req.query("status") === "resolved" ? "resolved" : "open";
    const { results } = await c.env.DB.prepare("SELECT * FROM reports WHERE status = ? ORDER BY created_at DESC LIMIT 200").bind(status).all();
    return c.json({ reports: results });
  })
  .post("/admin/reports/:id/resolve", requireUser, async (c) => {
    if (!isAdmin(c.env, c.get("user").email)) return fail(403, "Not allowed");
    await c.env.DB.prepare("UPDATE reports SET status = 'resolved' WHERE id = ?").bind(c.req.param("id")).run();
    return c.json({ ok: true });
  })

  /* ---------- Settings: export and delete ---------- */
  .get("/account/export", requireUser, async (c) => {
    const user = c.get("user");
    const q = (sql: string, ...args: unknown[]) => c.env.DB.prepare(sql).bind(...args).all().then((r) => r.results);
    const profiles = await q("SELECT * FROM profiles WHERE user_id = ?", user.id);
    const ids = profiles.map((p) => (p as { id: string }).id);
    const per = async (sql: string) => {
      if (!ids.length) return [];
      const times = sql.split("$IDS").length - 1;
      return q(sql.replaceAll("$IDS", ids.map(() => "?").join(",")), ...Array.from({ length: times }, () => ids).flat());
    };
    const data = {
      exportedAt: new Date().toISOString(),
      account: { email: user.email },
      profiles,
      contacts: await per("SELECT * FROM connections WHERE owner_profile_id IN ($IDS)"),
      moments: await per("SELECT * FROM moments WHERE owner_profile_id IN ($IDS)"),
      menu: await per("SELECT * FROM catalog_items WHERE profile_id IN ($IDS)"),
      following: await per("SELECT * FROM follows WHERE follower_profile_id IN ($IDS)"),
      posts: await per("SELECT * FROM posts WHERE author_profile_id IN ($IDS)"),
      orders: await per("SELECT * FROM requests WHERE from_profile_id IN ($IDS) OR to_profile_id IN ($IDS)"),
      orderMessages: await per(
        "SELECT m.* FROM request_messages m JOIN requests r ON r.id = m.request_id WHERE r.from_profile_id IN ($IDS) OR r.to_profile_id IN ($IDS)",
      ),
      chats: await per("SELECT * FROM chats WHERE a_profile_id IN ($IDS) OR b_profile_id IN ($IDS)"),
      chatMessages: await per(
        "SELECT m.* FROM chat_messages m JOIN chats ch ON ch.id = m.chat_id WHERE ch.a_profile_id IN ($IDS) OR ch.b_profile_id IN ($IDS)",
      ),
      feelings: await per("SELECT * FROM feelings WHERE rater_profile_id IN ($IDS)"),
      reactions: await per("SELECT * FROM reactions WHERE profile_id IN ($IDS)"),
      blocks: await per("SELECT * FROM blocks WHERE blocker_profile_id IN ($IDS)"),
      uploads: await q("SELECT key, content_type, size, created_at FROM uploads WHERE user_id = ?", user.id),
    };
    c.header("Content-Disposition", `attachment; filename="letscatchup-export-${new Date().toISOString().slice(0, 10)}.json"`);
    return c.json(data);
  })
  .delete("/account", requireUser, async (c) => {
    const user = c.get("user");
    if (user.demo) fail(403, "This is a shared demo account, so it can't be deleted.");
    const { results } = await c.env.DB.prepare("SELECT key FROM uploads WHERE user_id = ?").bind(user.id).all<{ key: string }>();
    await deleteFiles(c.env, results.map((r) => r.key));
    // Profiles, contacts, moments, posts, orders and sessions go with the user through ON DELETE CASCADE.
    await c.env.DB.batch([
      c.env.DB.prepare("DELETE FROM login_codes WHERE email = ?").bind(user.email),
      c.env.DB.prepare("DELETE FROM users WHERE id = ?").bind(user.id),
    ]);
    await endSession(c);
    return c.json({ ok: true });
  });
