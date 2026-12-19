import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { secureHeaders } from "hono/secure-headers";
import type { AppEnv, Env } from "./env";
import { auth } from "./routes/auth";
import { cards } from "./routes/cards";
import { chats } from "./routes/chats";
import { connections } from "./routes/connections";
import { directory } from "./routes/directory";
import { media } from "./routes/media";
import { moments } from "./routes/moments";
import { profiles } from "./routes/profiles";
import { webcard } from "./routes/webcard";
import { account } from "./routes/account";
import { requests } from "./routes/requests";
import { social } from "./routes/social";
import { limit } from "./lib/ratelimit";
import { readSession } from "./lib/session";
import { limitKey } from "./lib/demo";

const api = new Hono<AppEnv>()
  .route("/auth", auth)
  .route("/profiles", profiles)
  .route("/connections", connections)
  .route("/moments", moments)
  .route("/media", media)
  .route("/requests", requests)
  .route("/cards", cards)
  .route("/chats", chats)
  .get("/health", async (c) => {
    const ok = await c.env.DB.prepare("SELECT 1 AS ok").first<{ ok: number }>().catch(() => null);
    return c.json({ ok: !!ok, time: Date.now() }, ok ? 200 : 503);
  })
  .route("/", social)
  .route("/", account)
  .route("/", directory);

const app = new Hono<AppEnv>();

app.use("*", secureHeaders({ crossOriginResourcePolicy: "same-origin", referrerPolicy: "strict-origin-when-cross-origin" }));

// Sign-in codes and QR codes are signed with SESSION_SECRET, so the API refuses to run without a strong one.
app.use("/api/*", async (c, next) => {
  if ((c.env.SESSION_SECRET ?? "").length < 32) return c.json({ error: "The app isn't set up yet. Please try again soon." }, 503);
  await next();
});

// The API is same-origin only: reject cross-site writes (CSRF) without needing tokens.
app.use("/api/*", async (c, next) => {
  if (!["GET", "HEAD", "OPTIONS"].includes(c.req.method)) {
    const origin = c.req.header("Origin");
    if (origin && origin !== new URL(c.req.url).origin) return c.json({ error: "Cross-site request blocked" }, 403);
  }
  await next();
});

// Every signed-in user gets a fair share of writes; sign-in has its own limits per email.
app.use("/api/*", async (c, next) => {
  if (!["GET", "HEAD", "OPTIONS"].includes(c.req.method) && !c.req.path.startsWith("/api/auth/")) {
    const user = await readSession(c);
    if (user) {
      const max = Number(c.env.WRITE_LIMIT_PER_MINUTE ?? 60) || 60;
      await limit(c.env, limitKey(user, `writes:${user.id}`), max, 60_000, "You're doing that too fast. Wait a minute and try again.");
    }
  }
  await next();
});

app.route("/api", api);
app.route("/u", webcard);
app.all("/api/*", (c) => c.json({ error: "Not found" }, 404));

app.onError((err, c) => {
  if (err instanceof HTTPException) return c.json({ error: err.message }, err.status);
  console.error(err);
  return c.json({ error: "Something went wrong on our side" }, 500);
});

// Built files under /assets have content hashes in their names. A miss means an old version of the app is asking
// for a file a newer deploy replaced: answer 404 (never the app's HTML, which crashes as a script) so it can reload.
app.all("/assets/*", async (c) => {
  const res = await c.env.ASSETS.fetch(c.req.raw);
  const html = (res.headers.get("content-type") ?? "").includes("text/html");
  if (!res.ok || html) return c.text("Not found", 404, { "cache-control": "no-store" });
  const out = new Response(res.body, res);
  out.headers.set("cache-control", "public, max-age=31536000, immutable");
  return out;
});

// Everything else is the web app (static assets with single-page fallback).
// Asset responses have read-only headers, so copy them before the security headers are added.
app.all("*", async (c) => {
  const res = await c.env.ASSETS.fetch(c.req.raw);
  return new Response(res.body, res);
});

export default {
  fetch: app.fetch,
  // Daily housekeeping (cron in wrangler.jsonc): drop old rate-limit windows, used sign-in codes and expired sessions.
  async scheduled(_event: ScheduledController, env: Env) {
    const t = Date.now();
    await env.DB.batch([
      env.DB.prepare("DELETE FROM rate_limits WHERE window_start < ?").bind(t - 864e5),
      env.DB.prepare("DELETE FROM login_codes WHERE expires_at < ?").bind(t - 864e5),
      env.DB.prepare("DELETE FROM sessions WHERE expires_at < ?").bind(t),
    ]);
  },
} satisfies ExportedHandler<Env>;
export type ApiType = typeof api;
