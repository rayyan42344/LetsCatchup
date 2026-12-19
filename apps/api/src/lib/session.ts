import type { Context, MiddlewareHandler } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import type { AppEnv, ProfileRow, SessionUser } from "../env";
import { newId, sha256 } from "./crypto";
import { demoLoginOn, isDemoEmail } from "./demo";
import { fail, now } from "./http";

export const SESSION_COOKIE = "lcu_session";
const SESSION_DAYS = 60;

export async function startSession(c: Context<AppEnv>, userId: string, days = SESSION_DAYS) {
  const token = newId(32);
  const expires = now() + days * 864e5;
  await c.env.DB.prepare("INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)")
    .bind(await sha256(token), userId, expires, now())
    .run();
  setCookie(c, SESSION_COOKIE, token, {
    httpOnly: true,
    secure: new URL(c.req.url).protocol === "https:",
    sameSite: "Lax",
    path: "/",
    maxAge: days * 86400,
  });
}

export async function endSession(c: Context<AppEnv>) {
  const token = getCookie(c, SESSION_COOKIE);
  if (token) await c.env.DB.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(await sha256(token)).run();
  deleteCookie(c, SESSION_COOKIE, { path: "/" });
}

export async function readSession(c: Context<AppEnv>): Promise<SessionUser | null> {
  const token = getCookie(c, SESSION_COOKIE);
  if (!token) return null;
  const hash = await sha256(token);
  const row = await c.env.DB.prepare(
    "SELECT u.id, u.email, s.expires_at FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ?",
  )
    .bind(hash)
    .first<{ id: string; email: string; expires_at: number }>();
  if (!row || row.expires_at < now()) return null;
  if (isDemoEmail(row.email)) {
    // Switching demo sign-in off also signs out everyone already in a demo account.
    if (!demoLoginOn(c.env)) return null;
    return { id: row.id, email: row.email, demo: true, sid: hash.slice(0, 16) };
  }
  return { id: row.id, email: row.email };
}

/** Requires a signed-in user. */
export const requireUser: MiddlewareHandler<AppEnv> = async (c, next) => {
  const user = await readSession(c);
  if (!user) return fail(401, "Please sign in");
  c.set("user", user);
  await next();
};

/**
 * Requires the profile the app is acting as, sent in the X-Profile-Id header.
 * The profile must belong to the signed-in user.
 */
export const requireProfile: MiddlewareHandler<AppEnv> = async (c, next) => {
  const id = c.req.header("X-Profile-Id");
  if (!id) return fail(400, "Choose a profile first");
  const row = await c.env.DB.prepare("SELECT * FROM profiles WHERE id = ? AND user_id = ?")
    .bind(id, c.get("user").id)
    .first<ProfileRow>();
  if (!row) return fail(403, "That profile is not yours");
  c.set("profile", row);
  await next();
};
