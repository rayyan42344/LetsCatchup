import type { ActivityKind } from "@lcu/shared";
import type { Env } from "../env";
import { newId } from "./crypto";
import { now } from "./http";

/** Adds an item to a profile's activity list. Never notifies anyone about their own action. */
export async function addActivity(
  env: Env,
  profileId: string,
  kind: ActivityKind,
  text: string,
  actorProfileId?: string | null,
  refId?: string | null,
) {
  if (actorProfileId && actorProfileId === profileId) return;
  await env.DB.prepare(
    "INSERT INTO activity (id, profile_id, kind, actor_profile_id, ref_id, text, created_at) VALUES (?,?,?,?,?,?,?)",
  )
    .bind(newId(), profileId, kind, actorProfileId ?? null, refId ?? null, text, now())
    .run();
}
