import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { secureHeaders } from "hono/secure-headers";
import type { AppEnv } from "./env";
import { auth } from "./routes/auth";
import { connections } from "./routes/connections";
import { directory } from "./routes/directory";
import { media } from "./routes/media";
import { moments } from "./routes/moments";
import { profiles } from "./routes/profiles";
import { webcard } from "./routes/webcard";

const api = new Hono<AppEnv>()
  .route("/auth", auth)
  .route("/profiles", profiles)
  .route("/connections", connections)
  .route("/moments", moments)
  .route("/media", media)
  .route("/", directory);

const app = new Hono<AppEnv>();

app.use("*", secureHeaders({ crossOriginResourcePolicy: "same-origin", referrerPolicy: "strict-origin-when-cross-origin" }));

// The API is same-origin only: reject cross-site writes (CSRF) without needing tokens.
app.use("/api/*", async (c, next) => {
  if (!["GET", "HEAD", "OPTIONS"].includes(c.req.method)) {
    const origin = c.req.header("Origin");
    if (origin && origin !== new URL(c.req.url).origin) return c.json({ error: "Cross-site request blocked" }, 403);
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

// Everything else is the web app (static assets with single-page fallback).
app.all("*", (c) => c.env.ASSETS.fetch(c.req.raw));

export default app;
export type ApiType = typeof api;
