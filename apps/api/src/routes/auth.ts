import { isAdmin } from "../lib/admin";
import { requestCodeSchema, verifyCodeSchema } from "@lcu/shared";
import { Hono } from "hono";
import type { AppEnv, Env } from "../env";
import { newId, safeEqual, sha256, sixDigitCode } from "../lib/crypto";
import { body, fail, now } from "../lib/http";
import { profileStats, toOwn } from "../lib/profiles";
import { sendEmail } from "../lib/email";
import { endSession, readSession, startSession } from "../lib/session";
import type { ProfileRow } from "../env";
import type { Context } from "hono";
import { DEMO_ACCOUNTS, DEMO_SESSION_DAYS, demoLoginOn, isDemoEmail, type DemoKind } from "../lib/demo";
import { z } from "zod";
import { limit } from "../lib/ratelimit";

const CODE_TTL_MS = 10 * 60_000;
const MAX_CODES_PER_HOUR = 5;
const MAX_ATTEMPTS = 5;

const codeHash = (env: Env, email: string, code: string) => sha256(`${env.SESSION_SECRET}:${email}:${code}`);

const sendCode = (env: Env, email: string, code: string) =>
  sendEmail(
    env,
    email,
    `${code} is your ${env.APP_NAME} code`,
    `Your sign-in code is ${code}. It expires in 10 minutes. If you did not ask for it, ignore this email.`,
  );

/** Signs in to a demo account with no code. Never sends email. */
async function demoSignIn(c: Context<AppEnv>, email: string) {
  if (!demoLoginOn(c.env)) fail(403, "The demo accounts are switched off. Sign in with your own email.");
  // Generous, since a whole venue can share one internet address, but enough to stop a script.
  const ip = c.req.header("CF-Connecting-IP") ?? "unknown";
  await limit(c.env, `demosignin:${ip}`, 200, 3600_000, "Lots of demo sign-ins from here. Try again in a little while.");
  const account = Object.values(DEMO_ACCOUNTS).find((a) => a.email === email)!;
  // The accounts are made by a migration; this only covers a database that hasn't got them yet.
  await c.env.DB.prepare("INSERT OR IGNORE INTO users (id, email, created_at) VALUES (?, ?, ?)").bind(account.userId, account.email, now()).run();
  const user = await c.env.DB.prepare("SELECT id FROM users WHERE email = ?").bind(email).first<{ id: string }>();
  await startSession(c, user!.id, DEMO_SESSION_DAYS);
  return c.json({ ok: true, signedIn: true });
}

const demoKindSchema = z.object({ kind: z.enum(["personal", "business"]) });

export const auth = new Hono<AppEnv>()
  /** Whether the demo accounts are open, so the sign-in screen can offer them. */
  .get("/demo", (c) => {
    const on = demoLoginOn(c.env);
    return c.json({
      enabled: on,
      accounts: on ? (Object.keys(DEMO_ACCOUNTS) as DemoKind[]).map((kind) => ({ kind, email: DEMO_ACCOUNTS[kind].email })) : [],
    });
  })
  .post("/demo", async (c) => {
    const { kind } = await body(c, demoKindSchema);
    return demoSignIn(c, DEMO_ACCOUNTS[kind].email);
  })
  .post("/request-code", async (c) => {
    const { email } = await body(c, requestCodeSchema);
    if (isDemoEmail(email)) return demoSignIn(c, email);
    const since = now() - 3600_000;
    const recent = await c.env.DB.prepare("SELECT COUNT(*) AS n FROM login_codes WHERE email = ? AND created_at > ?")
      .bind(email, since)
      .first<{ n: number }>();
    if ((recent?.n ?? 0) >= MAX_CODES_PER_HOUR) fail(429, "Too many codes requested. Try again in an hour.");

    const code = sixDigitCode();
    await c.env.DB.prepare("INSERT INTO login_codes (email, code_hash, expires_at, created_at) VALUES (?, ?, ?, ?)")
      .bind(email, await codeHash(c.env, email, code), now() + CODE_TTL_MS, now())
      .run();

    const sent = await sendCode(c.env, email, code);
    const devShow = c.env.DEV_SHOW_CODES === "true";
    if (!sent && !devShow) fail(503, "Email is not set up on this server yet");
    if (devShow) console.log(`[dev] sign-in code for ${email}: ${code}`);
    return c.json({ ok: true, ...(devShow ? { devCode: code } : {}) });
  })
  .post("/verify", async (c) => {
    const { email, code } = await body(c, verifyCodeSchema);
    // Demo addresses never get a code, so there is nothing to check.
    if (isDemoEmail(email)) return fail(400, "That code is not right");
    const row = await c.env.DB.prepare(
      "SELECT rowid, code_hash, expires_at, attempts FROM login_codes WHERE email = ? ORDER BY created_at DESC LIMIT 1",
    )
      .bind(email)
      .first<{ rowid: number; code_hash: string; expires_at: number; attempts: number }>();
    if (!row || row.expires_at < now()) return fail(400, "That code has expired. Ask for a new one.");
    if (row.attempts >= MAX_ATTEMPTS) return fail(429, "Too many tries. Ask for a new code.");

    if (!safeEqual(row.code_hash, await codeHash(c.env, email, code))) {
      await c.env.DB.prepare("UPDATE login_codes SET attempts = attempts + 1 WHERE rowid = ?").bind(row.rowid).run();
      return fail(400, "That code is not right");
    }
    await c.env.DB.prepare("DELETE FROM login_codes WHERE email = ?").bind(email).run();

    let user = await c.env.DB.prepare("SELECT id FROM users WHERE email = ?").bind(email).first<{ id: string }>();
    if (!user) {
      user = { id: newId() };
      await c.env.DB.prepare("INSERT INTO users (id, email, created_at) VALUES (?, ?, ?)").bind(user.id, email, now()).run();
    }
    await startSession(c, user.id);
    return c.json({ ok: true });
  })
  .post("/logout", async (c) => {
    await endSession(c);
    return c.json({ ok: true });
  })
  .get("/me", async (c) => {
    const user = await readSession(c);
    if (!user) return c.json({ user: null, profiles: [] });
    const { results } = await c.env.DB.prepare("SELECT * FROM profiles WHERE user_id = ? ORDER BY created_at")
      .bind(user.id)
      .all<ProfileRow>();
    const profiles = await Promise.all(results.map(async (r) => toOwn(r, await profileStats(c.env, r.id))));
    return c.json({ user: { id: user.id, email: user.email, admin: isAdmin(c.env, user.email), demo: !!user.demo }, profiles });
  });
