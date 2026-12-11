import type { Env } from "../env";
import { fail, now } from "./http";

/**
 * Fixed-window counter in D1. Counts this call and refuses with 429 once `limit` is passed.
 * One upsert per call, so the count is exact even when requests race.
 */
export async function limit(env: Env, bucket: string, max: number, windowMs: number, message: string) {
  const start = Math.floor(now() / windowMs) * windowMs;
  const row = await env.DB.prepare(
    `INSERT INTO rate_limits (bucket, window_start, count) VALUES (?, ?, 1)
     ON CONFLICT (bucket, window_start) DO UPDATE SET count = count + 1
     RETURNING count`,
  )
    .bind(bucket, start)
    .first<{ count: number }>();
  if ((row?.count ?? 0) > max) fail(429, message);
}

/** Clears windows older than a day; called now and then so the table stays small. */
export async function pruneLimits(env: Env) {
  await env.DB.prepare("DELETE FROM rate_limits WHERE window_start < ?").bind(now() - 864e5).run();
}
