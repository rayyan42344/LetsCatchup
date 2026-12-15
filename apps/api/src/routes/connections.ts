import { connectSchema, paperContactSchema, type IncomingRequest, type Moment, type WalletEntry } from "@lcu/shared";
import { Hono } from "hono";
import type { AppEnv, ConnectionRow, Env, MomentRow, ProfileRow } from "../env";
import { newId } from "../lib/crypto";
import { body, fail, now } from "../lib/http";
import { getProfileById, getProfileByUsername, profileStats, toPublic } from "../lib/profiles";
import { verifyHoldTicket, verifyPersonalToken } from "../lib/qr";
import { addActivity } from "../lib/activity";
import { notBlockedSql, refuseIfBlocked } from "../lib/relations";
import { requireProfile, requireUser } from "../lib/session";

export function toMoment(r: MomentRow): Moment {
  let chips: string[] = [];
  try {
    chips = JSON.parse(r.chips);
  } catch {
    chips = [];
  }
  return {
    id: r.id,
    connectionId: r.connection_id,
    text: r.text ?? undefined,
    product: r.product ?? undefined,
    price: r.price ?? undefined,
    currency: r.currency ?? undefined,
    photoKey: r.photo_key ?? undefined,
    selfieKey: r.selfie_key ?? undefined,
    audioKey: r.audio_key ?? undefined,
    videoKey: r.video_key ?? undefined,
    visibility: r.visibility ?? "private",
    sellerOk: r.seller_ok ?? undefined,
    chips,
    place: r.place ?? undefined,
    remindAt: r.remind_at ?? undefined,
    createdAt: r.created_at,
  };
}

/** Turns connection rows into wallet entries, with the contact's visible fields and the latest moment. */
export async function toEntries(env: Env, rows: ConnectionRow[]): Promise<WalletEntry[]> {
  if (!rows.length) return [];
  const ids = rows.map((r) => r.id);
  const marks = ids.map(() => "?").join(",");
  const counts = await env.DB.prepare(
    `SELECT connection_id, COUNT(*) AS n, MAX(created_at) AS last FROM moments WHERE connection_id IN (${marks}) GROUP BY connection_id`,
  )
    .bind(...ids)
    .all<{ connection_id: string; n: number; last: number }>();
  const lastRows = await env.DB.prepare(
    `SELECT m.* FROM moments m JOIN (SELECT connection_id, MAX(created_at) AS last FROM moments WHERE connection_id IN (${marks}) GROUP BY connection_id) x
     ON x.connection_id = m.connection_id AND x.last = m.created_at`,
  )
    .bind(...ids)
    .all<MomentRow>();
  const countBy = new Map(counts.results.map((r) => [r.connection_id, r.n]));
  const lastBy = new Map(lastRows.results.map((r) => [r.connection_id, toMoment(r)]));

  const contactIds = [...new Set(rows.map((r) => r.contact_profile_id).filter((x): x is string => !!x))];
  const contacts = new Map<string, ProfileRow>();
  if (contactIds.length) {
    const res = await env.DB.prepare(`SELECT * FROM profiles WHERE id IN (${contactIds.map(() => "?").join(",")})`)
      .bind(...contactIds)
      .all<ProfileRow>();
    for (const p of res.results) contacts.set(p.id, p);
  }

  return rows.map((r) => {
    const p = r.contact_profile_id ? contacts.get(r.contact_profile_id) : undefined;
    let paper: WalletEntry["paper"];
    if (r.paper) {
      try {
        paper = JSON.parse(r.paper);
      } catch {
        paper = undefined;
      }
    }
    return {
      id: r.id,
      status: r.status,
      via: r.via,
      metAt: r.met_at,
      place: r.place ?? undefined,
      profile: p ? toPublic(p, r.status === "accepted" ? "accepted" : "none") : null,
      paper,
      momentCount: countBy.get(r.id) ?? 0,
      lastMoment: lastBy.get(r.id),
    };
  });
}

async function resolveTarget(env: Env, code: string) {
  if (code.startsWith("h.")) {
    const id = await verifyHoldTicket(env.SESSION_SECRET, code);
    if (!id) return fail(400, "That scan is too old now. Ask them to show their QR again.");
    const row = await getProfileById(env, id);
    return row ? { row, verifiedInPerson: true } : fail(404, "Profile not found");
  }
  if (code.startsWith("p.")) {
    const id = await verifyPersonalToken(env.SESSION_SECRET, code);
    if (!id) return fail(400, "This QR code has expired. Ask them to show it again.");
    const row = await getProfileById(env, id);
    return row ? { row, verifiedInPerson: true } : fail(404, "Profile not found");
  }
  const row = await getProfileByUsername(env, code.replace(/^@/, ""));
  if (!row) return fail(404, "No one with that username");
  // A business QR is static and printed at the counter, so a scan of it counts as in person.
  return { row, verifiedInPerson: row.kind !== "personal" };
}

export const connections = new Hono<AppEnv>()
  .use(requireUser, requireProfile)
  .post("/", async (c) => {
    const input = await body(c, connectSchema);
    const me = c.get("profile");
    const { row: target, verifiedInPerson } = await resolveTarget(c.env, input.code);
    if (target.id === me.id) fail(400, "That is your own card");
    await refuseIfBlocked(c.env, me.id, target.id);

    const inPerson = verifiedInPerson && (input.via === "qr" || input.via === "nfc");
    const via = inPerson ? input.via : input.via === "qr" || input.via === "nfc" ? "search" : input.via;
    const needsApproval = target.kind === "personal" && !(target.auto_accept === 1 && inPerson);
    const status = needsApproval ? "pending" : "accepted";
    const metAt = input.metAt ?? now();
    // Without a place from the phone, the business's event or stall is the best record of where you met.
    const place = input.place ?? ([target.stall, target.event_name].filter(Boolean).join(" · ") || null);

    const existing = await c.env.DB.prepare("SELECT * FROM connections WHERE owner_profile_id = ? AND contact_profile_id = ?")
      .bind(me.id, target.id)
      .first<ConnectionRow>();
    let id: string;
    if (existing) {
      id = existing.id;
      const upgradedStatus = existing.status === "accepted" ? "accepted" : status;
      const upgradedVia = inPerson ? via : existing.via;
      await c.env.DB.prepare("UPDATE connections SET status = ?, via = ?, met_at = ?, place = COALESCE(?, place), lat = COALESCE(?, lat), lng = COALESCE(?, lng) WHERE id = ?")
        .bind(upgradedStatus, upgradedVia, inPerson ? metAt : existing.met_at, place, input.lat ?? null, input.lng ?? null, id)
        .run();
    } else {
      id = newId();
      await c.env.DB.prepare(
        `INSERT INTO connections (id, owner_profile_id, contact_profile_id, status, via, met_at, place, lat, lng, client_id, created_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
      )
        .bind(id, me.id, target.id, status, via, metAt, place, input.lat ?? null, input.lng ?? null, input.clientId ?? null, now())
        .run();
    }

    // Mutual exchange: the scanner chose to give their card too, so the other side gets it already approved.
    let gaveCard = false;
    if (input.shareBack) {
      const before = await c.env.DB.prepare("SELECT status FROM connections WHERE owner_profile_id = ? AND contact_profile_id = ?")
        .bind(target.id, me.id)
        .first<{ status: string }>();
      gaveCard = before?.status !== "accepted";
      await c.env.DB.prepare(
        `INSERT INTO connections (id, owner_profile_id, contact_profile_id, status, via, met_at, place, created_at)
         VALUES (?,?,?,'accepted',?,?,?,?)
         ON CONFLICT (owner_profile_id, contact_profile_id) WHERE contact_profile_id IS NOT NULL
         DO UPDATE SET status = 'accepted'`,
      )
        .bind(newId(), target.id, me.id, via, metAt, place, now())
        .run();
    }

    if (!existing && status === "pending")
      await addActivity(c.env, target.id, "contact_request", `${me.name} would like to save your contact details`, me.id, id);
    else if (gaveCard)
      // The other side should know someone gave them their card, or it sits in their network unseen.
      await addActivity(c.env, target.id, "card_shared", `${me.name} shared their card with you`, me.id);

    const row = await c.env.DB.prepare("SELECT * FROM connections WHERE id = ?").bind(id).first<ConnectionRow>();
    const [entry] = await toEntries(c.env, [row!]);
    if (entry?.profile) entry.profile.stats = await profileStats(c.env, target.id);
    return c.json({ entry, created: !existing }, existing ? 200 : 201);
  })
  .post("/paper", async (c) => {
    const input = await body(c, paperContactSchema);
    const me = c.get("profile");
    if (input.clientId) {
      const dup = await c.env.DB.prepare("SELECT * FROM connections WHERE owner_profile_id = ? AND client_id = ?")
        .bind(me.id, input.clientId)
        .first<ConnectionRow>();
      if (dup) return c.json({ entry: (await toEntries(c.env, [dup]))[0] });
    }
    const id = newId();
    const paper = {
      name: input.name,
      business: input.business,
      phone: input.phone,
      email: input.email,
      title: input.title,
      whatsapp: input.whatsapp,
      website: input.website,
      instagram: input.instagram,
      address: input.address,
      other: input.other,
    };
    await c.env.DB.prepare(
      `INSERT INTO connections (id, owner_profile_id, contact_profile_id, status, via, met_at, place, paper, client_id, created_at)
       VALUES (?,?,NULL,'accepted','paper',?,?,?,?,?)`,
    )
      .bind(id, me.id, now(), input.place ?? null, JSON.stringify(paper), input.clientId ?? null, now())
      .run();
    const row = await c.env.DB.prepare("SELECT * FROM connections WHERE id = ?").bind(id).first<ConnectionRow>();
    return c.json({ entry: (await toEntries(c.env, [row!]))[0] }, 201);
  })
  .get("/", async (c) => {
    const me = c.get("profile");
    const q = (c.req.query("q") ?? "").trim().toLowerCase();
    const filter = c.req.query("filter") ?? "all";
    const where = ["c.owner_profile_id = ?", "c.status != 'declined'"];
    const args: unknown[] = [me.id];
    if (filter === "businesses") where.push("p.kind IN ('business','home')");
    if (filter === "people") where.push("(p.kind = 'personal' OR c.contact_profile_id IS NULL)");
    if (filter === "followup") where.push("EXISTS (SELECT 1 FROM moments m WHERE m.connection_id = c.id AND m.chips LIKE '%Follow up%')");
    if (q) {
      const like = `%${q}%`;
      where.push(`(LOWER(p.name) LIKE ? OR LOWER(p.username) LIKE ? OR LOWER(COALESCE(p.category,'')) LIKE ? OR LOWER(COALESCE(c.paper,'')) LIKE ?
        OR LOWER(COALESCE(c.place,'')) LIKE ?
        OR EXISTS (SELECT 1 FROM moments m WHERE m.connection_id = c.id AND (LOWER(COALESCE(m.text,'')) LIKE ? OR LOWER(COALESCE(m.product,'')) LIKE ?)))`);
      args.push(like, like, like, like, like, like, like);
    }
    const { results } = await c.env.DB.prepare(
      `SELECT c.* FROM connections c LEFT JOIN profiles p ON p.id = c.contact_profile_id WHERE ${where.join(" AND ")} ORDER BY c.met_at DESC LIMIT 200`,
    )
      .bind(...args)
      .all<ConnectionRow>();
    return c.json({ entries: await toEntries(c.env, results) });
  })
  .get("/requests", async (c) => {
    const me = c.get("profile");
    const { results } = await c.env.DB.prepare(
      `SELECT * FROM connections c WHERE c.contact_profile_id = ?1 AND c.status = 'pending' AND ${notBlockedSql("?1", "c.owner_profile_id")} ORDER BY c.created_at DESC`,
    )
      .bind(me.id)
      .all<ConnectionRow>();
    const out: IncomingRequest[] = [];
    for (const r of results) {
      const from = await getProfileById(c.env, r.owner_profile_id);
      // The requester shared their card back, so the receiver sees what they approved for them.
      const back = await c.env.DB.prepare("SELECT status FROM connections WHERE owner_profile_id = ? AND contact_profile_id = ?")
        .bind(me.id, r.owner_profile_id)
        .first<{ status: string }>();
      if (from) out.push({ id: r.id, from: toPublic(from, back?.status === "accepted" ? "accepted" : "none"), metAt: r.met_at, place: r.place ?? undefined });
    }
    return c.json({ requests: out });
  })
  .post("/requests/:id/:action{accept|decline}", async (c) => {
    const me = c.get("profile");
    const status = c.req.param("action") === "accept" ? "accepted" : "declined";
    const res = await c.env.DB.prepare("UPDATE connections SET status = ? WHERE id = ? AND contact_profile_id = ? AND status = 'pending'")
      .bind(status, c.req.param("id"), me.id)
      .run();
    if (!res.meta.changes) fail(404, "Request not found");
    if (status === "accepted") {
      const r = await c.env.DB.prepare("SELECT owner_profile_id FROM connections WHERE id = ?").bind(c.req.param("id")).first<{ owner_profile_id: string }>();
      if (r) await addActivity(c.env, r.owner_profile_id, "contact_accepted", `${me.name} shared their contact details with you`, me.id, c.req.param("id"));
    }
    return c.json({ ok: true });
  })
  .get("/:id", async (c) => {
    const me = c.get("profile");
    const row = await c.env.DB.prepare("SELECT * FROM connections WHERE id = ? AND owner_profile_id = ?")
      .bind(c.req.param("id"), me.id)
      .first<ConnectionRow>();
    if (!row) return fail(404, "Contact not found");
    const [entry] = await toEntries(c.env, [row]);
    if (entry?.profile && row.contact_profile_id) entry.profile.stats = await profileStats(c.env, row.contact_profile_id);
    const { results } = await c.env.DB.prepare("SELECT * FROM moments WHERE connection_id = ? ORDER BY created_at DESC")
      .bind(row.id)
      .all<MomentRow>();
    return c.json({ contact: { ...entry, moments: results.map(toMoment) } });
  })
  .delete("/:id", async (c) => {
    const me = c.get("profile");
    await c.env.DB.prepare("DELETE FROM connections WHERE id = ? AND owner_profile_id = ?").bind(c.req.param("id"), me.id).run();
    return c.json({ ok: true });
  });
