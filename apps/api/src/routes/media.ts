import { Hono } from "hono";
import type { AppEnv } from "../env";
import { newId } from "../lib/crypto";
import { fail, now } from "../lib/http";
import { requireUser } from "../lib/session";

const MAX_BYTES = 2 * 1024 * 1024; // photos are compressed on the phone before upload
const TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/webp": "webp", "image/png": "png" };

export const media = new Hono<AppEnv>()
  .post("/", requireUser, async (c) => {
    const type = (c.req.header("Content-Type") ?? "").split(";")[0]!.trim();
    const ext = TYPES[type];
    if (!ext) fail(415, "Upload a JPEG, WebP or PNG image");
    const len = Number(c.req.header("Content-Length") ?? 0);
    if (len > MAX_BYTES) fail(413, "Photo is too large");
    const buf = await c.req.arrayBuffer();
    if (buf.byteLength === 0) fail(400, "Empty upload");
    if (buf.byteLength > MAX_BYTES) fail(413, "Photo is too large");

    const key = `p/${newId()}.${ext}`;
    await c.env.MEDIA.put(key, buf, { httpMetadata: { contentType: type, cacheControl: "public, max-age=31536000, immutable" } });
    await c.env.DB.prepare("INSERT INTO uploads (key, user_id, content_type, size, created_at) VALUES (?,?,?,?,?)")
      .bind(key, c.get("user").id, type, buf.byteLength, now())
      .run();
    return c.json({ key }, 201);
  })
  .get("/:key{.+}", async (c) => {
    const key = c.req.param("key");
    if (!/^p\/[\w-]+\.(jpg|webp|png)$/.test(key)) fail(404, "Not found");
    const obj = await c.env.MEDIA.get(key);
    if (!obj) return fail(404, "Not found");
    const headers = new Headers();
    obj.writeHttpMetadata(headers);
    headers.set("ETag", obj.httpEtag);
    headers.set("X-Content-Type-Options", "nosniff");
    return new Response(obj.body, { headers });
  });
