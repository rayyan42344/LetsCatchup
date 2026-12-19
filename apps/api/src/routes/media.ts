import { UPLOAD_LIMITS } from "@lcu/shared";
import { Hono } from "hono";
import type { AppEnv } from "../env";
import { newId } from "../lib/crypto";
import { fail, now } from "../lib/http";
import { limit } from "../lib/ratelimit";
import { limitKey } from "../lib/demo";
import { requireUser } from "../lib/session";

type Kind = keyof typeof UPLOAD_LIMITS;
/** Accepted types. iPhones record voice as audio/mp4 and video as video/quicktime, so both are allowed. */
const TYPES: Record<string, { kind: Kind; ext: string; prefix: string }> = {
  "image/jpeg": { kind: "image", ext: "jpg", prefix: "p" },
  "image/webp": { kind: "image", ext: "webp", prefix: "p" },
  "image/png": { kind: "image", ext: "png", prefix: "p" },
  "audio/webm": { kind: "audio", ext: "webm", prefix: "a" },
  "audio/ogg": { kind: "audio", ext: "ogg", prefix: "a" },
  "audio/mp4": { kind: "audio", ext: "m4a", prefix: "a" },
  "audio/x-m4a": { kind: "audio", ext: "m4a", prefix: "a" },
  "audio/aac": { kind: "audio", ext: "aac", prefix: "a" },
  "audio/mpeg": { kind: "audio", ext: "mp3", prefix: "a" },
  "video/mp4": { kind: "video", ext: "mp4", prefix: "v" },
  "video/quicktime": { kind: "video", ext: "mov", prefix: "v" },
  "video/webm": { kind: "video", ext: "webm", prefix: "v" },
};
const KIND_NAME: Record<Kind, string> = { image: "Photo", audio: "Voice note", video: "Video" };
const KEY_RE = /^[pav]\/[\w-]+\.(jpg|webp|png|webm|ogg|m4a|aac|mp3|mp4|mov)$/;

/** Parses a single "bytes=a-b" range. Returns null for anything else, so the whole file is sent. */
function parseRange(header: string | undefined, size: number) {
  const m = header?.match(/^bytes=(\d*)-(\d*)$/);
  if (!m || (!m[1] && !m[2])) return null;
  let start: number;
  let end: number;
  if (!m[1]) {
    const suffix = Number(m[2]);
    start = Math.max(0, size - suffix);
    end = size - 1;
  } else {
    start = Number(m[1]);
    end = m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
  }
  if (start > end || start >= size) return "invalid" as const;
  return { start, end };
}

export const media = new Hono<AppEnv>()
  .post("/", requireUser, async (c) => {
    const type = (c.req.header("Content-Type") ?? "").split(";")[0]!.trim().toLowerCase();
    const t = TYPES[type];
    if (!t) return fail(415, "Upload a photo (JPEG, WebP, PNG), a voice note or a video (MP4, MOV, WebM)");
    const max = UPLOAD_LIMITS[t.kind];
    const tooBig = `${KIND_NAME[t.kind]} is too large (up to ${Math.round(max / 1024 / 1024)} MB)`;
    const len = Number(c.req.header("Content-Length") ?? 0);
    if (len > max) fail(413, tooBig);
    await limit(c.env, limitKey(c.get("user"), `upload:${c.get("user").id}`), 30, 600_000, "Too many uploads. Try again in a few minutes.");
    const buf = await c.req.arrayBuffer();
    if (buf.byteLength === 0) fail(400, "Empty upload");
    if (buf.byteLength > max) fail(413, tooBig);

    const key = `${t.prefix}/${newId()}.${t.ext}`;
    await c.env.MEDIA.put(key, buf, { httpMetadata: { contentType: type, cacheControl: "private, max-age=31536000, immutable" } });
    await c.env.DB.prepare("INSERT INTO uploads (key, user_id, content_type, size, created_at) VALUES (?,?,?,?,?)")
      .bind(key, c.get("user").id, type, buf.byteLength, now())
      .run();
    return c.json({ key, kind: t.kind }, 201);
  })
  .get("/:key{.+}", async (c) => {
    const key = c.req.param("key");
    if (!KEY_RE.test(key)) return fail(404, "Not found");
    const head = await c.env.MEDIA.head(key);
    if (!head) return fail(404, "Not found");
    const range = parseRange(c.req.header("Range"), head.size);
    const headers = new Headers();
    head.writeHttpMetadata(headers);
    headers.set("ETag", head.httpEtag);
    headers.set("Accept-Ranges", "bytes");
    headers.set("X-Content-Type-Options", "nosniff");
    if (range === "invalid") {
      headers.set("Content-Range", `bytes */${head.size}`);
      return new Response(null, { status: 416, headers });
    }
    if (range) {
      const obj = await c.env.MEDIA.get(key, { range: { offset: range.start, length: range.end - range.start + 1 } });
      if (!obj) return fail(404, "Not found");
      headers.set("Content-Range", `bytes ${range.start}-${range.end}/${head.size}`);
      headers.set("Content-Length", String(range.end - range.start + 1));
      return new Response(obj.body, { status: 206, headers });
    }
    const obj = await c.env.MEDIA.get(key);
    if (!obj) return fail(404, "Not found");
    headers.set("Content-Length", String(head.size));
    return new Response(obj.body, { headers });
  });
