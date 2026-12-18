import {
  CARD_COLORS,
  CARD_LAYOUTS,
  FEELING_GOOD_AT,
  FEELING_MIN_RATINGS,
  SHAREABLE_FIELDS,
  defaultVisibility,
  type CardColor,
  type CardLayout,
  type OwnProfile,
  type ProfileStats,
  type PublicProfile,
  type ShareableField,
  type Visibility,
} from "@lcu/shared";
import type { Env, ProfileRow } from "../env";

const opt = (v: string | null) => v ?? undefined;

export function visibilityOf(row: ProfileRow): Record<ShareableField, Visibility> {
  let stored: Partial<Record<ShareableField, Visibility>> = {};
  try {
    stored = JSON.parse(row.visibility || "{}");
  } catch {
    stored = {};
  }
  return { ...defaultVisibility(row.kind), ...stored };
}

const cardColor = (v: string): CardColor => ((CARD_COLORS as readonly string[]).includes(v) ? (v as CardColor) : "ocean");
const cardLayout = (v: string): CardLayout => ((CARD_LAYOUTS as readonly string[]).includes(v) ? (v as CardLayout) : "classic");

export async function profileStats(env: Env, profileId: string): Promise<ProfileStats> {
  const r = await env.DB.prepare(
    `SELECT
       (SELECT COUNT(*) FROM follows WHERE followed_profile_id = ?1) AS followers,
       (SELECT COUNT(*) FROM connections WHERE contact_profile_id = ?1 AND via IN ('qr','nfc')) AS met,
       (SELECT COUNT(*) FROM feelings WHERE business_profile_id = ?1) AS rated,
       (SELECT COUNT(*) FROM feelings WHERE business_profile_id = ?1 AND value >= ?2) AS good`,
  )
    .bind(profileId, FEELING_GOOD_AT)
    .first<{ followers: number; met: number; rated: number; good: number }>();
  const rated = r?.rated ?? 0;
  return {
    followers: r?.followers ?? 0,
    metInPerson: r?.met ?? 0,
    // Only counts and a share leave the server, never who rated what.
    feeling: { count: rated, goodShare: rated >= FEELING_MIN_RATINGS ? Math.round(((r?.good ?? 0) / rated) * 100) : null },
  };
}

/**
 * The relationship decides which contact fields a viewer sees:
 * self sees everything; an accepted contact also sees "approval" fields; everyone sees "public".
 */
export type Relation = "self" | "accepted" | "none";

export function toPublic(row: ProfileRow, relation: Relation, stats: ProfileStats = { followers: 0, metInPerson: 0 }): PublicProfile {
  const vis = visibilityOf(row);
  const contact: PublicProfile["contact"] = {};
  const hiddenFields: ShareableField[] = [];
  for (const f of SHAREABLE_FIELDS) {
    const value = row[f];
    if (!value) continue;
    const v = vis[f];
    const allowed = relation === "self" || v === "public" || (v === "approval" && relation === "accepted");
    if (allowed) contact[f] = value;
    else if (v === "approval") hiddenFields.push(f);
  }
  return {
    id: row.id,
    kind: row.kind,
    username: row.username,
    name: row.name,
    category: opt(row.category),
    bio: opt(row.bio),
    hours: opt(row.hours),
    eventName: opt(row.event_name),
    stall: opt(row.stall),
    cardColor: cardColor(row.card_color),
    cardLayout: cardLayout(row.card_layout),
    logoKey: opt(row.logo_key),
    coverKey: opt(row.cover_key),
    cardImageKey: row.kind === "personal" ? undefined : opt(row.card_image_key ?? null),
    verified: row.verified === 1,
    contact,
    hiddenFields,
    stats,
  };
}

export function toOwn(row: ProfileRow, stats: ProfileStats = { followers: 0, metInPerson: 0 }): OwnProfile {
  const { contact: _c, hiddenFields: _h, ...pub } = toPublic(row, "self", stats);
  return {
    ...pub,
    phone: opt(row.phone),
    whatsapp: opt(row.whatsapp),
    email: opt(row.email),
    website: opt(row.website),
    instagram: opt(row.instagram),
    address: opt(row.address),
    visibility: visibilityOf(row),
    autoAccept: row.auto_accept === 1,
  };
}

/** How `viewerId` relates to `row`, from the viewer's saved connection. */
export async function relationTo(env: Env, viewerId: string | null, row: ProfileRow): Promise<Relation> {
  if (!viewerId) return "none";
  if (viewerId === row.id) return "self";
  const c = await env.DB.prepare(
    "SELECT status FROM connections WHERE owner_profile_id = ? AND contact_profile_id = ?",
  )
    .bind(viewerId, row.id)
    .first<{ status: string }>();
  return c?.status === "accepted" ? "accepted" : "none";
}

export const getProfileByUsername = (env: Env, username: string) =>
  env.DB.prepare("SELECT * FROM profiles WHERE username = ?").bind(username.toLowerCase()).first<ProfileRow>();

export const getProfileById = (env: Env, id: string) =>
  env.DB.prepare("SELECT * FROM profiles WHERE id = ?").bind(id).first<ProfileRow>();
