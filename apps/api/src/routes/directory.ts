import { catalogItemSchema, FEELING_GOOD_AT } from "@lcu/shared";
import { Hono, type Context } from "hono";
import type { AppEnv, MomentRow, ProfileRow } from "../env";
import { newId } from "../lib/crypto";
import { body, fail, now } from "../lib/http";
import { getProfileById, getProfileByUsername, profileStats, relationTo, toPublic } from "../lib/profiles";
import { holdTicket, verifyPersonalToken } from "../lib/qr";
import { readSession, requireProfile, requireUser } from "../lib/session";
import { addActivity } from "../lib/activity";
import { toMini } from "../lib/mini";
import { isBlocked, metInPerson, notBlockedSql, refuseIfBlocked } from "../lib/relations";
import { PUBLIC_MOMENT_SQL, toShared } from "./moments";
import { reactionSummary } from "./social";

/** Events we know details for. Sellers join an event by setting its name on their page. */
export const EVENTS: { slug: string; name: string; dates?: string; place?: string; about?: string; start?: string; end?: string }[] = [
  {
    slug: "liwa",
    name: "Liwa Festival",
    dates: "December 2026",
    place: "Liwa, Al Dhafra, Abu Dhabi",
    about: "Local makers, food and crafts at the Liwa date and heritage festival.",
  },
  // Dates and places below were checked on 15 Dec 2026 against the organiser's site or a news listing.
  {
    slug: "dsf",
    name: "Dubai Shopping Festival",
    dates: "4 December 2026 to 17 January 2027",
    place: "Malls, markets and venues across Dubai",
    about: "The 32nd Dubai Shopping Festival: deals, markets, shows and drone displays across the city.",
    start: "2026-12-04",
    end: "2027-01-17",
  },
  {
    slug: "madinat-festive-market",
    name: "Madinat Jumeirah Festive Market",
    dates: "4 to 27 December 2026",
    place: "Fort Island, Madinat Jumeirah, Dubai",
    about: "A Christmas market with food stalls, gifts and a giant festive tree.",
    start: "2026-12-04",
    end: "2026-12-27",
  },
  {
    slug: "winter-city",
    name: "Winter City",
    dates: "11 to 31 December 2026",
    place: "Al Wasl Plaza, Expo City Dubai",
    about: "Expo City's winter festival, this year with Disney themed experiences.",
    start: "2026-12-11",
    end: "2026-12-31",
  },
  {
    slug: "winter-district",
    name: "Winter District",
    dates: "12 to 27 December 2026",
    place: "Jumeirah Emirates Towers, next to the Museum of the Future, Dubai",
    about: "A festive market in the city centre.",
    start: "2026-12-12",
    end: "2026-12-27",
  },
  {
    slug: "gitex",
    name: "GITEX Global",
    dates: "8 to 11 December 2026",
    place: "Dubai Exhibition Centre, Expo City Dubai",
    about: "The world's big tech and startup show, held at Expo City Dubai for the first time this year.",
    start: "2026-12-08",
    end: "2026-12-11",
  },
];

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

/** An event is on when today falls between its start and end dates (YYYY-MM-DD, inclusive). */
const gulfDay = (at: number) => new Date(at + 4 * 3600_000).toISOString().slice(0, 10); // Gulf time, where the first events are

export function eventLive(e: { start?: string; end?: string }, at = Date.now()) {
  if (!e.start || !e.end) return false;
  const day = gulfDay(at);
  return e.start <= day && day <= e.end;
}

/** An event whose last day has passed. It stays listed so its sellers can still be found. */
export const eventEnded = (e: { end?: string }, at = Date.now()) => !!e.end && e.end < gulfDay(at);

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
    const [reactions, mine, met, blocked] = await Promise.all([
      reactionSummary(c.env, row.id, viewer),
      viewer
        ? c.env.DB.prepare("SELECT value FROM feelings WHERE rater_profile_id = ? AND business_profile_id = ?").bind(viewer, row.id).first<{ value: number }>()
        : null,
      viewer && viewer !== row.id ? metInPerson(c.env, viewer, row.id) : false,
      viewer && viewer !== row.id ? isBlocked(c.env, viewer, row.id) : false,
    ]);
    return c.json({
      profile,
      catalog: results.map(toItem),
      connection: conn ?? null,
      following,
      reactions,
      myFeeling: mine?.value ?? null,
      metInPerson: met,
      blocked,
    });
  })
  /**
   * Public moments: for a business, the Visitors tab (moments about it, approved where needed);
   * for a person, the public moments they made.
   */
  .get("/profiles/:username/moments", async (c) => {
    const row = await getProfileByUsername(c.env, c.req.param("username"));
    if (!row) return fail(404, "No one with that username");
    const viewer = await viewerProfileId(c);
    const col = c.req.query("as") === "author" || row.kind === "personal" ? "m.owner_profile_id" : "m.subject_profile_id";
    const { results } = await c.env.DB.prepare(
      `SELECT m.* FROM moments m WHERE ${col} = ?1 AND ${PUBLIC_MOMENT_SQL}
         AND ${notBlockedSql("?2", "m.owner_profile_id")} AND ${notBlockedSql("?2", "?1")}
       ORDER BY m.created_at DESC LIMIT 60`,
    )
      .bind(row.id, viewer ?? "")
      .all<MomentRow>();
    return c.json({ moments: await toShared(c.env, results) });
  })
  .get("/search", async (c) => {
    const q = (c.req.query("q") ?? "").trim().toLowerCase();
    const category = (c.req.query("category") ?? "").trim().toLowerCase();
    const event = (c.req.query("event") ?? "").trim().toLowerCase();
    // People are found by their username or name only, so a word search never lists everyone.
    const where: string[] = [];
    const args: unknown[] = [];
    const term = q.replace(/^@/, "");
    if (term) {
      const like = `%${term}%`;
      where.push(`((kind IN ('business','home') AND (LOWER(name) LIKE ? OR username LIKE ? OR LOWER(COALESCE(category,'')) LIKE ? OR LOWER(COALESCE(event_name,'')) LIKE ?
          OR LOWER(COALESCE(bio,'')) LIKE ? OR id IN (SELECT profile_id FROM catalog_items WHERE LOWER(name) LIKE ?)))
        OR (kind = 'personal' AND (username LIKE ? OR LOWER(name) LIKE ?)))`);
      args.push(like, like, like, like, like, like, like, like);
    } else where.push("kind IN ('business','home')");
    if (category) {
      where.push("LOWER(COALESCE(category,'')) LIKE ?");
      args.push(`%${category}%`);
    }
    if (event) {
      where.push("LOWER(COALESCE(event_name,'')) = ?");
      args.push(event);
    }
    const viewer = await viewerProfileId(c);
    where.push(notBlockedSql("?", "profiles.id"));
    args.push(viewer ?? "", viewer ?? "");
    const { results } = await c.env.DB.prepare(
      `SELECT * FROM profiles WHERE ${where.join(" AND ")} ORDER BY (username = ?) DESC, (username LIKE ?) DESC, created_at DESC LIMIT 60`,
    )
      .bind(...args, term, `${term}%`)
      .all<ProfileRow>();
    return c.json({ results: results.map((r) => toPublic(r, "none")) });
  })
  /**
   * Businesses loved by real visitors: ranked by good feelings from people who met them in person.
   * Until anyone has rated, it falls back to the newest pages so the home screen is never empty.
   */
  .get("/loved", async (c) => {
    const viewer = await viewerProfileId(c);
    const { results } = await c.env.DB.prepare(
      `SELECT p.*, (SELECT COUNT(*) FROM feelings f WHERE f.business_profile_id = p.id AND f.value >= ?1) AS good
       FROM profiles p WHERE p.kind IN ('business','home') AND ${notBlockedSql("?2", "p.id")}
       ORDER BY good DESC, p.created_at DESC LIMIT 10`,
    )
      .bind(FEELING_GOOD_AT, viewer ?? "")
      .all<ProfileRow & { good: number }>();
    const ranked = results.some((r) => r.good > 0);
    const out = await Promise.all(results.map(async (r) => toPublic(r, "none", await profileStats(c.env, r.id))));
    return c.json({ results: out, ranked });
  })
  /**
   * Someone scanned a rotating personal QR before signing in. Swap the live token for a
   * half-hour ticket so the scan still counts as in person once they have signed in.
   */
  .get("/qr/hold", async (c) => {
    const id = await verifyPersonalToken(c.env.SESSION_SECRET, c.req.query("t") ?? "");
    if (!id) return fail(400, "This QR code has expired. Ask them to show it again.");
    const row = await getProfileById(c.env, id);
    if (!row) return fail(404, "Profile not found");
    return c.json({ ticket: await holdTicket(c.env.SESSION_SECRET, id), username: row.username });
  })
  /** Filter chips: the most common categories among business pages. */
  .get("/categories", async (c) => {
    const { results } = await c.env.DB.prepare(
      `SELECT category, COUNT(*) AS n FROM profiles WHERE kind IN ('business','home') AND category IS NOT NULL AND category != ''
       GROUP BY LOWER(category) ORDER BY n DESC LIMIT 12`,
    ).all<{ category: string; n: number }>();
    return c.json({ categories: results });
  })
  /** Events with sellers on the app, busiest first. Details for known events come from EVENTS. */
  .get("/events", async (c) => {
    const { results } = await c.env.DB.prepare(
      `SELECT event_name AS name, COUNT(*) AS sellers FROM profiles WHERE kind IN ('business','home') AND event_name IS NOT NULL AND event_name != ''
       GROUP BY LOWER(event_name) ORDER BY sellers DESC LIMIT 30`,
    ).all<{ name: string; sellers: number }>();
    const known = new Map(EVENTS.map((e) => [e.name.toLowerCase(), e]));
    const out = results.map((r) => ({ ...known.get(r.name.toLowerCase()), name: r.name, sellers: r.sellers }));
    for (const e of EVENTS) if (!out.some((o) => o.name.toLowerCase() === e.name.toLowerCase())) out.push({ ...e, sellers: 0 });
    // On now first, then coming up, then ended.
    const rank = (e: { start?: string; end?: string }) => (eventLive(e) ? 0 : eventEnded(e) ? 2 : 1);
    const events = out.map((e) => ({ ...e, live: eventLive(e), ended: eventEnded(e) }));
    events.sort((a, b) => rank(a) - rank(b));
    return c.json({ events });
  })
  .get("/events/:name", async (c) => {
    const name = decodeURIComponent(c.req.param("name")).trim();
    const info = EVENTS.find((e) => e.name.toLowerCase() === name.toLowerCase() || e.slug === name.toLowerCase());
    const eventName = info?.name ?? name;
    const { results } = await c.env.DB.prepare(
      "SELECT * FROM profiles WHERE kind IN ('business','home') AND LOWER(COALESCE(event_name,'')) = ? ORDER BY stall, name LIMIT 200",
    )
      .bind(eventName.toLowerCase())
      .all<ProfileRow>();
    if (!info && !results.length) return fail(404, "No event with that name");
    return c.json({ event: { ...info, name: eventName }, sellers: results.map((r) => toPublic(r, "none")) });
  })
  /** Who follows you and who you follow, newest first. Only you see your own lists. */
  .get("/follows", requireUser, requireProfile, async (c) => {
    const me = c.get("profile").id;
    const list = async (sql: string) =>
      (await c.env.DB.prepare(sql).bind(me).all<ProfileRow>()).results.map((r) => toMini(r));
    const [followers, following] = await Promise.all([
      list(`SELECT p.id, p.username, p.name, p.kind, p.logo_key FROM follows f JOIN profiles p ON p.id = f.follower_profile_id
            WHERE f.followed_profile_id = ?1 AND ${notBlockedSql("?1", "p.id")} ORDER BY f.created_at DESC LIMIT 500`),
      list(`SELECT p.id, p.username, p.name, p.kind, p.logo_key FROM follows f JOIN profiles p ON p.id = f.followed_profile_id
            WHERE f.follower_profile_id = ?1 AND ${notBlockedSql("?1", "p.id")} ORDER BY f.created_at DESC LIMIT 500`),
    ]);
    return c.json({ followers, following });
  })
  .post("/follows/:username", requireUser, requireProfile, async (c) => {
    const row = await getProfileByUsername(c.env, c.req.param("username"));
    if (!row) return fail(404, "No one with that username");
    if (row.id === c.get("profile").id) fail(400, "You cannot follow yourself");
    await refuseIfBlocked(c.env, c.get("profile").id, row.id);
    const res = await c.env.DB.prepare("INSERT OR IGNORE INTO follows (follower_profile_id, followed_profile_id, created_at) VALUES (?,?,?)")
      .bind(c.get("profile").id, row.id, now())
      .run();
    if (res.meta.changes) await addActivity(c.env, row.id, "follow", `${c.get("profile").name} started following you`, c.get("profile").id);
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
    if (input.photoKey) {
      const up = await c.env.DB.prepare("SELECT key FROM uploads WHERE key = ? AND user_id = ?").bind(input.photoKey, c.get("user").id).first();
      if (!up || !input.photoKey.startsWith("p/")) fail(400, "Unknown upload");
    }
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
