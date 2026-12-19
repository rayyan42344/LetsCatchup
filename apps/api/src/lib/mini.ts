import type { PublicProfile } from "@lcu/shared";
import type { Env, ProfileRow } from "../env";

export type Mini = Pick<PublicProfile, "id" | "username" | "name" | "kind" | "logoKey">;

export const toMini = (r: Pick<ProfileRow, "id" | "username" | "name" | "kind" | "logo_key">): Mini => ({
  id: r.id,
  username: r.username,
  name: r.name,
  kind: r.kind,
  logoKey: r.logo_key ?? undefined,
});

/** Loads the name card of several profiles at once. */
export async function minis(env: Env, ids: (string | null | undefined)[]) {
  const unique = [...new Set(ids.filter((x): x is string => !!x))];
  const out = new Map<string, Mini>();
  if (!unique.length) return out;
  const { results } = await env.DB.prepare(
    `SELECT id, username, name, kind, logo_key FROM profiles WHERE id IN (${unique.map(() => "?").join(",")})`,
  )
    .bind(...unique)
    .all<ProfileRow>();
  for (const r of results) out.set(r.id, toMini(r));
  return out;
}
