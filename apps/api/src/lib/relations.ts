import type { Env } from "../env";
import { fail } from "./http";

/** True when either profile has blocked the other. */
export async function isBlocked(env: Env, a: string, b: string) {
  const r = await env.DB.prepare(
    `SELECT 1 FROM blocks WHERE (blocker_profile_id = ?1 AND blocked_profile_id = ?2) OR (blocker_profile_id = ?2 AND blocked_profile_id = ?1) LIMIT 1`,
  )
    .bind(a, b)
    .first();
  return !!r;
}

export async function refuseIfBlocked(env: Env, a: string, b: string) {
  if (await isBlocked(env, a, b)) fail(403, "You can't do that with this profile");
}

/** Met in person: one of them scanned the other's QR (or tapped NFC). */
export async function metInPerson(env: Env, a: string, b: string) {
  const r = await env.DB.prepare(
    `SELECT 1 FROM connections WHERE via IN ('qr','nfc') AND
       ((owner_profile_id = ?1 AND contact_profile_id = ?2) OR (owner_profile_id = ?2 AND contact_profile_id = ?1)) LIMIT 1`,
  )
    .bind(a, b)
    .first();
  return !!r;
}

/** SQL fragment (with ?-free profile column names) excluding rows by or for blocked profiles. */
export const notBlockedSql = (viewerParam: string, otherColumn: string) =>
  `NOT EXISTS (SELECT 1 FROM blocks bk WHERE (bk.blocker_profile_id = ${viewerParam} AND bk.blocked_profile_id = ${otherColumn})
     OR (bk.blocker_profile_id = ${otherColumn} AND bk.blocked_profile_id = ${viewerParam}))`;
