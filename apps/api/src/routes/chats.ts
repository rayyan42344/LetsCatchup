import { chatMessageSchema, chatStartSchema, type Chat, type ChatContact, type ChatMessage, type Saver } from "@lcu/shared";
import { Hono, type Context } from "hono";
import type { AppEnv, Env, ProfileRow } from "../env";
import { addActivity } from "../lib/activity";
import { newId } from "../lib/crypto";
import { isDemoEmail, limitKey } from "../lib/demo";
import { body, fail, now } from "../lib/http";
import { minis, toMini } from "../lib/mini";
import { getProfileById, getProfileByUsername, toPublic } from "../lib/profiles";
import { limit } from "../lib/ratelimit";
import { isBlocked, notBlockedSql } from "../lib/relations";
import { requireProfile, requireUser } from "../lib/session";

interface ChatRow {
  id: string;
  a_profile_id: string;
  b_profile_id: string;
  started_by: string;
  last_text: string | null;
  last_from: string | null;
  a_read_at: number;
  b_read_at: number;
  created_at: number;
  updated_at: number;
}

interface ChatMessageRow {
  id: string;
  chat_id: string;
  from_profile_id: string;
  text: string;
  created_at: number;
}

/** Until the other side replies, whoever started the chat can send this many messages. Stops a seller flooding a customer. */
export const FIRST_MESSAGES = 3;
const NEW_CHATS_PER_HOUR = 30;

const pair = (x: string, y: string) => (x < y ? [x, y] : [y, x]) as [string, string];
const otherOf = (r: ChatRow, me: string) => (r.a_profile_id === me ? r.b_profile_id : r.a_profile_id);
const readAtOf = (r: ChatRow, me: string) => (r.a_profile_id === me ? r.a_read_at : r.b_read_at);

/** The in-person meeting behind a chat: one of them scanned the other's QR (or tapped NFC) and it was accepted. */
async function meeting(env: Env, me: string, other: string) {
  return env.DB.prepare(
    `SELECT met_at, place FROM connections WHERE via IN ('qr','nfc') AND status = 'accepted' AND
       ((owner_profile_id = ?1 AND contact_profile_id = ?2) OR (owner_profile_id = ?2 AND contact_profile_id = ?1))
     ORDER BY met_at DESC LIMIT 1`,
  )
    .bind(me, other)
    .first<{ met_at: number; place: string | null }>();
}

export type TieReason = "met" | "following" | "follower" | "saved" | "saved_you";

/**
 * Every profile `me` has a tie with, and what the ties are:
 * met (one scanned the other's QR in person), following / follower, saved (in my network) or saved_you (I'm in theirs).
 * With `only`, just that one profile.
 */
const TIES_SQL = `SELECT id, r FROM (
       SELECT followed_profile_id AS id, 'following' AS r FROM follows WHERE follower_profile_id = ?1
       UNION ALL SELECT follower_profile_id, 'follower' FROM follows WHERE followed_profile_id = ?1
       UNION ALL SELECT contact_profile_id, 'saved' FROM connections WHERE owner_profile_id = ?1 AND contact_profile_id IS NOT NULL AND status = 'accepted'
       UNION ALL SELECT owner_profile_id, 'saved_you' FROM connections WHERE contact_profile_id = ?1 AND status IN ('accepted','pending')
       UNION ALL SELECT CASE WHEN owner_profile_id = ?1 THEN contact_profile_id ELSE owner_profile_id END, 'met' FROM connections
         WHERE via IN ('qr','nfc') AND status = 'accepted' AND contact_profile_id IS NOT NULL AND (owner_profile_id = ?1 OR contact_profile_id = ?1)
     ) WHERE id IS NOT NULL AND id != ?1 AND (?2 IS NULL OR id = ?2)`;

async function ties(env: Env, me: string, only?: string) {
  const { results } = await env.DB.prepare(TIES_SQL).bind(me, only ?? null).all<{ id: string; r: TieReason }>();
  const out = new Map<string, Set<TieReason>>();
  for (const row of results) {
    const set = out.get(row.id) ?? new Set<TieReason>();
    set.add(row.r);
    out.set(row.id, set);
  }
  return out;
}

/**
 * A business or home business is open to customers, so any signed-in profile can message it, like it can order from it.
 * A person only once they have shown they want contact: they follow you, saved you, accepted your card or met you in person.
 * Following a person on your own isn't enough.
 */
const tieAllows = (targetKind: ProfileRow["kind"], reasons: Set<TieReason> | undefined) =>
  targetKind !== "personal" || (!!reasons && [...reasons].some((r) => r !== "following"));

/** Demo sign-ins are shared by many visitors, so they may only start chats with the demo accounts and sample pages. */
async function demoMayReach(env: Env, target: ProfileRow) {
  if (!target.user_id) return true;
  const owner = await env.DB.prepare("SELECT email FROM users WHERE id = ?").bind(target.user_id).first<{ email: string }>();
  return !!owner && isDemoEmail(owner.email);
}

/**
 * Why `me` may not start a chat with `target`, or null when they may.
 * Chats need a real tie, so no one has to hand over a phone number or handle and strangers can't write in.
 */
async function whyNot(c: Context<AppEnv>, me: ProfileRow, target: ProfileRow): Promise<string | null> {
  if (target.id === me.id) return "That is your own page";
  if (await isBlocked(c.env, me.id, target.id)) return "You can't message this profile";
  const reasons = (await ties(c.env, me.id, target.id)).get(target.id);
  if (!tieAllows(target.kind, reasons)) return `You can message ${target.name} once they follow you, save your card or meet you in person`;
  if (c.get("user").demo && !(await demoMayReach(c.env, target))) return "Demo accounts can only start chats with the other demo account and sample pages";
  return null;
}

async function findChat(env: Env, x: string, y: string) {
  const [a, b] = pair(x, y);
  return env.DB.prepare("SELECT * FROM chats WHERE a_profile_id = ? AND b_profile_id = ?").bind(a, b).first<ChatRow>();
}

/** How many more messages `me` may send before the other side replies, or undefined for no limit. */
async function sendsLeft(env: Env, r: ChatRow, me: string) {
  if (r.started_by !== me) return undefined;
  const counts = await env.DB.prepare(
    "SELECT SUM(from_profile_id = ?2) AS mine, SUM(from_profile_id != ?2) AS theirs FROM chat_messages WHERE chat_id = ?1",
  )
    .bind(r.id, me)
    .first<{ mine: number | null; theirs: number | null }>();
  if ((counts?.theirs ?? 0) > 0) return undefined;
  return Math.max(0, FIRST_MESSAGES - (counts?.mine ?? 0));
}

async function toChats(env: Env, rows: ChatRow[], me: string): Promise<Chat[]> {
  const people = await minis(env, rows.map((r) => otherOf(r, me)));
  const out: Chat[] = [];
  for (const r of rows) {
    const other = people.get(otherOf(r, me));
    if (!other) continue;
    out.push({
      id: r.id,
      other,
      lastText: r.last_text ?? undefined,
      lastFromMe: r.last_from === me,
      unread: !!r.last_from && r.last_from !== me && r.updated_at > readAtOf(r, me),
      updatedAt: r.updated_at,
    });
  }
  return out;
}

const toMessage = (m: ChatMessageRow, me: string): ChatMessage => ({ id: m.id, fromMe: m.from_profile_id === me, text: m.text, createdAt: m.created_at });

/** A chat only its two sides can open; to anyone else it does not exist. */
async function ownChat(c: Context<AppEnv>) {
  const me = c.get("profile");
  const row = await c.env.DB.prepare("SELECT * FROM chats WHERE id = ?1 AND (a_profile_id = ?2 OR b_profile_id = ?2)")
    .bind(c.req.param("id"), me.id)
    .first<ChatRow>();
  if (!row) return fail(404, "Chat not found");
  return row;
}

async function fullChat(env: Env, row: ChatRow, me: string): Promise<Chat> {
  const otherId = otherOf(row, me);
  const [[chat], { results }, met, blocked, left] = await Promise.all([
    toChats(env, [row], me),
    env.DB.prepare("SELECT * FROM (SELECT *, rowid AS rn FROM chat_messages WHERE chat_id = ? ORDER BY created_at DESC, rowid DESC LIMIT 300) ORDER BY created_at, rn")
      .bind(row.id)
      .all<ChatMessageRow>(),
    meeting(env, me, otherId),
    isBlocked(env, me, otherId),
    sendsLeft(env, row, me),
  ]);
  if (!chat) return fail(404, "Chat not found");
  const other = await getProfileById(env, otherId);
  return {
    ...chat,
    met: !!met,
    sample: other && !other.user_id ? true : undefined,
    place: met?.place ?? undefined,
    metAt: met?.met_at,
    blocked: blocked || undefined,
    sendsLeft: left,
    messages: results.map((m) => toMessage(m, me)),
  };
}

/** Your chats by the other profile's id. Reads all your chats rather than a list of ids: D1 takes at most 100 values per query. */
async function chatsWith(env: Env, me: string) {
  const out = new Map<string, string>();
  const { results } = await env.DB.prepare("SELECT * FROM chats WHERE a_profile_id = ?1 OR b_profile_id = ?1").bind(me).all<ChatRow>();
  for (const r of results) out.set(otherOf(r, me), r.id);
  return out;
}

/** People who scanned this profile's QR in person, with only what their profile shows (or what they shared back). */
async function scanners(c: Context<AppEnv>) {
  const me = c.get("profile");
  const { results } = await c.env.DB.prepare(
    `SELECT p.*, x.met_at AS x_met_at, x.place AS x_place FROM connections x JOIN profiles p ON p.id = x.owner_profile_id
     WHERE x.contact_profile_id = ?1 AND x.via IN ('qr','nfc') AND ${notBlockedSql("?1", "x.owner_profile_id")}
     ORDER BY x.met_at DESC LIMIT 200`,
  )
    .bind(me.id)
    .all<ProfileRow & { x_met_at: number; x_place: string | null }>();
  const chatBy = await chatsWith(c.env, me.id);
  const relations = await c.env.DB.prepare(
    `SELECT contact_profile_id FROM connections WHERE owner_profile_id = ? AND status = 'accepted' AND contact_profile_id IS NOT NULL`,
  )
    .bind(me.id)
    .all<{ contact_profile_id: string }>();
  const sharedBack = new Set(relations.results.map((r) => r.contact_profile_id));
  const savers: Saver[] = results.map((r) => ({
    profile: toPublic(r, sharedBack.has(r.id) ? "accepted" : "none"),
    metAt: r.x_met_at,
    place: r.x_place ?? undefined,
    chatId: chatBy.get(r.id),
  }));
  return c.json({ savers });
}

export const chats = new Hono<AppEnv>()
  .use(requireUser, requireProfile)
  .get("/", async (c) => {
    const me = c.get("profile");
    const { results } = await c.env.DB.prepare(
      `SELECT * FROM chats c WHERE (c.a_profile_id = ?1 OR c.b_profile_id = ?1) AND c.last_text IS NOT NULL
         AND ${notBlockedSql("?1", "(CASE WHEN c.a_profile_id = ?1 THEN c.b_profile_id ELSE c.a_profile_id END)")}
       ORDER BY c.updated_at DESC LIMIT 100`,
    )
      .bind(me.id)
      .all<ChatRow>();
    return c.json({ chats: await toChats(c.env, results, me.id) });
  })
  .get("/unread", async (c) => {
    const me = c.get("profile");
    const r = await c.env.DB.prepare(
      `SELECT COUNT(*) AS n FROM chats c WHERE c.last_from IS NOT NULL AND c.last_from != ?1 AND
         ((c.a_profile_id = ?1 AND c.updated_at > c.a_read_at) OR (c.b_profile_id = ?1 AND c.updated_at > c.b_read_at))
         AND ${notBlockedSql("?1", "c.last_from")}`,
    )
      .bind(me.id)
      .first<{ n: number }>();
    return c.json({ unread: r?.n ?? 0 });
  })
  /** People who scanned your QR in person (the "met in person" count on your profile), newest first, with their public profile. */
  .get("/met", (c) => scanners(c))
  /** The same list, shown to businesses as "Saved your card" in Messages. */
  .get("/savers", (c) => scanners(c))
  /** Everyone you can start a chat with: people and pages you follow, who follow you, you saved, who saved you or you met. */
  .get("/contacts", async (c) => {
    const me = c.get("profile");
    const { results } = await c.env.DB.prepare(
      `SELECT p.*, t.r AS tie_r FROM (${TIES_SQL}) t JOIN profiles p ON p.id = t.id WHERE ${notBlockedSql("?1", "p.id")} ORDER BY LOWER(p.name)`,
    )
      .bind(me.id, null)
      .all<ProfileRow & { tie_r: TieReason }>();
    const people = new Map<string, { p: ProfileRow; reasons: Set<TieReason> }>();
    for (const row of results) {
      const { tie_r, ...p } = row;
      const e = people.get(p.id) ?? { p, reasons: new Set<TieReason>() };
      e.reasons.add(tie_r);
      people.set(p.id, e);
    }
    const demo = !!c.get("user").demo;
    const chatBy = await chatsWith(c.env, me.id);
    const contacts: ChatContact[] = [];
    for (const { p, reasons } of people.values()) {
      if (contacts.length >= 500) break;
      if (!tieAllows(p.kind, reasons) && !chatBy.has(p.id)) continue;
      if (demo && !chatBy.has(p.id) && !(await demoMayReach(c.env, p))) continue;
      contacts.push({ profile: { ...toMini(p), category: p.category ?? undefined }, reasons: [...reasons], chatId: chatBy.get(p.id) });
    }
    return c.json({ contacts });
  })
  /** Whether the signed-in profile may message this one, and their chat if there is one. */
  .get("/with/:username", async (c) => {
    const me = c.get("profile");
    const target = await getProfileByUsername(c.env, c.req.param("username"));
    if (!target) return fail(404, "No one with that username");
    const existing = await findChat(c.env, me.id, target.id);
    const reason = await whyNot(c, me, target);
    // An existing chat stays open to reply in, unless one of them blocked the other.
    const allowed = existing ? !(await isBlocked(c.env, me.id, target.id)) : !reason;
    return c.json({ allowed, chatId: existing?.id, reason: allowed ? undefined : (reason ?? "You can't message this profile") });
  })
  .post("/", async (c) => {
    const { to } = await body(c, chatStartSchema);
    const me = c.get("profile");
    const target = await getProfileByUsername(c.env, to);
    if (!target) return fail(404, "No one with that username");
    const existing = await findChat(c.env, me.id, target.id);
    if (existing) {
      if (await isBlocked(c.env, me.id, target.id)) fail(403, "You can't message this profile");
      return c.json({ chat: await fullChat(c.env, existing, me.id) });
    }
    const reason = await whyNot(c, me, target);
    if (reason) fail(403, reason);
    await limit(c.env, limitKey(c.get("user"), `chats:${me.id}`), NEW_CHATS_PER_HOUR, 3600_000, "You've started a lot of chats this hour. Try again later.");
    const [a, b] = pair(me.id, target.id);
    const t = now();
    await c.env.DB.prepare(
      `INSERT INTO chats (id, a_profile_id, b_profile_id, started_by, created_at, updated_at) VALUES (?,?,?,?,?,?)
       ON CONFLICT (a_profile_id, b_profile_id) DO NOTHING`,
    )
      .bind(newId(), a, b, me.id, t, t)
      .run();
    const row = await findChat(c.env, me.id, target.id);
    return c.json({ chat: await fullChat(c.env, row!, me.id) }, 201);
  })
  .get("/:id", async (c) => {
    const me = c.get("profile");
    const row = await ownChat(c);
    const t = now();
    const col = row.a_profile_id === me.id ? "a_read_at" : "b_read_at";
    await c.env.DB.prepare(`UPDATE chats SET ${col} = ? WHERE id = ?`).bind(t, row.id).run();
    // Opening the chat also clears its message alerts from Activity.
    await c.env.DB.prepare("UPDATE activity SET read_at = ? WHERE profile_id = ? AND kind = 'chat_message' AND ref_id = ? AND read_at IS NULL")
      .bind(t, me.id, row.id)
      .run();
    return c.json({ chat: await fullChat(c.env, { ...row, [col]: t }, me.id) });
  })
  .post("/:id/messages", async (c) => {
    const { text } = await body(c, chatMessageSchema);
    const me = c.get("profile");
    const row = await ownChat(c);
    const otherId = otherOf(row, me.id);
    if (await isBlocked(c.env, me.id, otherId)) fail(403, "You can't message this profile");
    const left = await sendsLeft(c.env, row, me.id);
    if (left === 0) {
      const other = await getProfileById(c.env, otherId);
      fail(429, `Wait for ${other?.name ?? "them"} to reply before you send more.`);
    }
    await limit(c.env, limitKey(c.get("user"), `messages:${me.id}`), 60, 60_000, "You're sending messages too fast. Wait a moment.");
    const id = newId();
    const t = now();
    const col = row.a_profile_id === me.id ? "a_read_at" : "b_read_at";
    await c.env.DB.batch([
      c.env.DB.prepare("INSERT INTO chat_messages (id, chat_id, from_profile_id, text, created_at) VALUES (?,?,?,?,?)").bind(id, row.id, me.id, text, t),
      c.env.DB.prepare(`UPDATE chats SET last_text = ?, last_from = ?, updated_at = ?, ${col} = ? WHERE id = ?`).bind(text.slice(0, 200), me.id, t, t, row.id),
    ]);
    await addActivity(c.env, otherId, "chat_message", `${me.name}: ${text.slice(0, 80)}`, me.id, row.id);
    return c.json({ message: toMessage({ id, chat_id: row.id, from_profile_id: me.id, text, created_at: t }, me.id) }, 201);
  });
