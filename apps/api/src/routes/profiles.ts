import { defaultVisibility, profileInputSchema, profileUpdateSchema, usernameSchema } from "@lcu/shared";
import { Hono } from "hono";
import type { AppEnv, ProfileRow } from "../env";
import { newId } from "../lib/crypto";
import { body, fail, now } from "../lib/http";
import { getProfileByUsername, profileStats, toOwn, visibilityOf } from "../lib/profiles";
import { personalToken } from "../lib/qr";
import { requireProfile, requireUser } from "../lib/session";
import { DEMO_PROFILE_IDS } from "../lib/demo";

const MAX_PROFILES_PER_USER = 5;

/** Columns a client may set, mapped from the API's camelCase names. */
const COLUMNS: Record<string, string> = {
  username: "username",
  name: "name",
  category: "category",
  bio: "bio",
  phone: "phone",
  whatsapp: "whatsapp",
  email: "email",
  website: "website",
  instagram: "instagram",
  address: "address",
  hours: "hours",
  eventName: "event_name",
  stall: "stall",
  cardColor: "card_color",
  cardLayout: "card_layout",
};

async function usernameTaken(db: D1Database, username: string, exceptId?: string) {
  const row = await db.prepare("SELECT id FROM profiles WHERE username = ?").bind(username).first<{ id: string }>();
  return !!row && row.id !== exceptId;
}

// Most of this router needs a signed-in user, but GET /profiles/:username (in directory.ts) is
// a public page, so sign-in is required route by route rather than for the whole prefix.
export const profiles = new Hono<AppEnv>()
  /** Public, so a new business can pick its name before signing in. */
  .get("/username-available", async (c) => {
    const parsed = usernameSchema.safeParse(c.req.query("u") ?? "");
    if (!parsed.success) return c.json({ available: false, reason: parsed.error.issues[0]?.message });
    return c.json({ available: !(await usernameTaken(c.env.DB, parsed.data)) });
  })
  .post("/", requireUser, async (c) => {
    const input = await body(c, profileInputSchema);
    const user = c.get("user");
    const count = await c.env.DB.prepare("SELECT COUNT(*) AS n FROM profiles WHERE user_id = ?").bind(user.id).first<{ n: number }>();
    if ((count?.n ?? 0) >= MAX_PROFILES_PER_USER) fail(400, `You can have up to ${MAX_PROFILES_PER_USER} profiles`);
    if (await usernameTaken(c.env.DB, input.username)) fail(409, "That username is taken");

    const id = newId();
    const visibility = { ...defaultVisibility(input.kind), ...(input.visibility ?? {}) };
    await c.env.DB.prepare(
      `INSERT INTO profiles (id, user_id, kind, username, name, category, bio, phone, whatsapp, email, website, instagram,
        address, hours, event_name, stall, card_color, card_layout, visibility, auto_accept, created_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    )
      .bind(
        id, user.id, input.kind, input.username, input.name, input.category ?? null, input.bio ?? null,
        input.phone ?? null, input.whatsapp ?? null, input.email ?? null, input.website ?? null, input.instagram ?? null,
        input.address ?? null, input.hours ?? null, input.eventName ?? null, input.stall ?? null,
        input.cardColor ?? (input.kind === "personal" ? "ink" : "ocean"), input.cardLayout ?? "classic",
        JSON.stringify(visibility), input.autoAccept ? 1 : 0, now(),
      )
      .run();
    const row = await c.env.DB.prepare("SELECT * FROM profiles WHERE id = ?").bind(id).first<ProfileRow>();
    return c.json({ profile: toOwn(row!) }, 201);
  })
  .patch("/me", requireUser, requireProfile, async (c) => {
    const input = await body(c, profileUpdateSchema);
    const current = c.get("profile");
    if (input.username && input.username !== current.username && (await usernameTaken(c.env.DB, input.username, current.id)))
      fail(409, "That username is taken");

    const sets: string[] = [];
    const values: unknown[] = [];
    for (const [key, col] of Object.entries(COLUMNS)) {
      if (key in input) {
        sets.push(`${col} = ?`);
        values.push((input as Record<string, unknown>)[key] ?? null);
      }
    }
    if (input.visibility) {
      sets.push("visibility = ?");
      values.push(JSON.stringify({ ...visibilityOf(current), ...input.visibility }));
    }
    if (input.cardImageKey && current.kind === "personal") fail(400, "Only business pages can use their own card design");
    for (const [key, col] of [["logoKey", "logo_key"], ["coverKey", "cover_key"], ["cardImageKey", "card_image_key"]] as const) {
      const v = input[key];
      if (v === undefined) continue;
      if (v !== null) {
        const up = await c.env.DB.prepare("SELECT key FROM uploads WHERE key = ? AND user_id = ?").bind(v, c.get("user").id).first();
        if (!up || !v.startsWith("p/")) fail(400, "Unknown upload");
      }
      sets.push(`${col} = ?`);
      values.push(v);
    }
    if (input.autoAccept !== undefined) {
      sets.push("auto_accept = ?");
      values.push(input.autoAccept ? 1 : 0);
    }
    if (sets.length)
      await c.env.DB.prepare(`UPDATE profiles SET ${sets.join(", ")} WHERE id = ?`).bind(...values, current.id).run();
    const row = await c.env.DB.prepare("SELECT * FROM profiles WHERE id = ?").bind(current.id).first<ProfileRow>();
    return c.json({ profile: toOwn(row!, await profileStats(c.env, current.id)) });
  })
  .get("/me/qr", requireUser, requireProfile, async (c) => {
    const p = c.get("profile");
    const origin = new URL(c.req.url).origin;
    // Business cards are printed, so their QR never changes. Personal ones rotate.
    if (p.kind !== "personal") return c.json({ url: `${origin}/u/${p.username}?via=qr`, expiresAt: null });
    const { token, expiresAt } = await personalToken(c.env.SESSION_SECRET, p.id);
    return c.json({ url: `${origin}/u/${p.username}?t=${encodeURIComponent(token)}`, expiresAt });
  })
  .delete("/me", requireUser, requireProfile, async (c) => {
    // Every demo visitor starts on these, so they stay. Profiles a visitor adds can still be deleted.
    if (DEMO_PROFILE_IDS.includes(c.get("profile").id)) fail(403, "This is the demo account's own profile, so it can't be deleted.");
    await c.env.DB.prepare("DELETE FROM profiles WHERE id = ?").bind(c.get("profile").id).run();
    return c.json({ ok: true });
  })
  .get("/by-username/:username", requireUser, async (c) => {
    const row = await getProfileByUsername(c.env, c.req.param("username"));
    if (!row) fail(404, "No one with that username");
    return c.json({ id: row!.id });
  });
