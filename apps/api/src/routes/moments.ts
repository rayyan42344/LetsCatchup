import { momentSchema, type SharedMoment } from "@lcu/shared";
import { Hono } from "hono";
import { z } from "zod";
import type { AppEnv, ConnectionRow, Env, MomentRow } from "../env";
import { addActivity } from "../lib/activity";
import { newId } from "../lib/crypto";
import { body, fail, now } from "../lib/http";
import { minis } from "../lib/mini";
import { notBlockedSql } from "../lib/relations";
import { requireProfile, requireUser } from "../lib/session";
import { toMoment } from "./connections";

const approveSchema = z.object({ approve: z.boolean() });

/** Moments shown to others carry who made them and who they are about. */
export async function toShared(env: Env, rows: MomentRow[]): Promise<SharedMoment[]> {
  const people = await minis(env, rows.flatMap((r) => [r.owner_profile_id, r.subject_profile_id]));
  return rows.flatMap((r) => {
    const by = people.get(r.owner_profile_id);
    if (!by) return [];
    const about = r.subject_profile_id ? people.get(r.subject_profile_id) : undefined;
    return [{ ...toMoment(r), by, about }];
  });
}

/** SQL for moments anyone may see: public, and approved by the seller when they hold a photo or video. */
export const PUBLIC_MOMENT_SQL = "m.visibility = 'public' AND (m.seller_ok IS NULL OR m.seller_ok = 'approved')";

export const moments = new Hono<AppEnv>()
  .use(requireUser, requireProfile)
  .post("/", async (c) => {
    const input = await body(c, momentSchema);
    const me = c.get("profile");
    const conn = await c.env.DB.prepare("SELECT * FROM connections WHERE id = ? AND owner_profile_id = ?")
      .bind(input.connectionId, me.id)
      .first<ConnectionRow>();
    if (!conn) return fail(404, "Contact not found");
    const hasMedia = !!(input.photoKey || input.selfieKey || input.videoKey);
    if (!input.text && !input.product && input.price === undefined && !hasMedia && !input.audioKey && !input.chips.length)
      fail(400, "Add a note, photo, voice note, video, price or tag");

    // Every file must be one this user uploaded, of the right kind.
    const keys: [string | undefined, RegExp][] = [
      [input.photoKey, /^p\//],
      [input.selfieKey, /^p\//],
      [input.audioKey, /^a\//],
      [input.videoKey, /^v\//],
    ];
    for (const [key, re] of keys) {
      if (!key) continue;
      const up = await c.env.DB.prepare("SELECT key FROM uploads WHERE key = ? AND user_id = ?").bind(key, c.get("user").id).first();
      if (!up || !re.test(key)) fail(400, "Unknown upload");
    }

    if (input.clientId) {
      const dup = await c.env.DB.prepare("SELECT * FROM moments WHERE owner_profile_id = ? AND client_id = ?")
        .bind(me.id, input.clientId)
        .first<MomentRow>();
      if (dup) return c.json({ moment: toMoment(dup) });
    }

    // A paper-card contact has no one on the app to share with, so its moments stay private.
    const subject = conn.contact_profile_id;
    const visibility = subject ? input.visibility : "private";
    const sellerOk = visibility === "public" && hasMedia ? "pending" : null;

    const id = newId();
    await c.env.DB.prepare(
      `INSERT INTO moments (id, connection_id, owner_profile_id, subject_profile_id, text, product, price, currency, photo_key,
         selfie_key, audio_key, video_key, visibility, seller_ok, chips, place, lat, lng, remind_at, client_id, created_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    )
      .bind(
        id, input.connectionId, me.id, subject, input.text ?? null, input.product ?? null, input.price ?? null, input.currency ?? null,
        input.photoKey ?? null, input.selfieKey ?? null, input.audioKey ?? null, input.videoKey ?? null, visibility, sellerOk,
        JSON.stringify(input.chips), input.place ?? null, input.lat ?? null, input.lng ?? null, input.remindAt ?? null,
        input.clientId ?? null, now(),
      )
      .run();

    if (subject && visibility !== "private") {
      const asked = sellerOk === "pending";
      await addActivity(
        c.env, subject, asked ? "approval_asked" : "moment_shared",
        asked ? `${me.name} asked to show a moment on your page` : `${me.name} shared a moment with you`,
        me.id, id,
      );
    }
    const row = await c.env.DB.prepare("SELECT * FROM moments WHERE id = ?").bind(id).first<MomentRow>();
    return c.json({ moment: toMoment(row!) }, 201);
  })
  /** Moments others shared with the acting profile: "me and the seller", and public ones about me. */
  .get("/shared", async (c) => {
    const me = c.get("profile");
    const { results } = await c.env.DB.prepare(
      `SELECT m.* FROM moments m WHERE m.subject_profile_id = ?1 AND m.visibility IN ('seller','public')
         AND ${notBlockedSql("?1", "m.owner_profile_id")}
       ORDER BY m.created_at DESC LIMIT 100`,
    )
      .bind(me.id)
      .all<MomentRow>();
    return c.json({ moments: await toShared(c.env, results) });
  })
  .post("/:id/approve", async (c) => {
    const { approve } = await body(c, approveSchema);
    const me = c.get("profile");
    const row = await c.env.DB.prepare("SELECT * FROM moments WHERE id = ? AND subject_profile_id = ? AND visibility = 'public' AND seller_ok IS NOT NULL")
      .bind(c.req.param("id"), me.id)
      .first<MomentRow>();
    if (!row) return fail(404, "Moment not found");
    const status = approve ? "approved" : "declined";
    await c.env.DB.prepare("UPDATE moments SET seller_ok = ? WHERE id = ?").bind(status, row.id).run();
    if (approve) await addActivity(c.env, row.owner_profile_id, "approval_given", `${me.name} approved your moment for their page`, me.id, row.id);
    return c.json({ moment: toMoment({ ...row, seller_ok: status }) });
  })
  .patch("/:id", async (c) => {
    const { visibility } = await body(c, z.object({ visibility: momentSchema.shape.visibility.unwrap() }));
    const me = c.get("profile");
    const row = await c.env.DB.prepare("SELECT * FROM moments WHERE id = ? AND owner_profile_id = ?").bind(c.req.param("id"), me.id).first<MomentRow>();
    if (!row) return fail(404, "Moment not found");
    const vis = row.subject_profile_id ? visibility : "private";
    const hasMedia = !!(row.photo_key || row.selfie_key || row.video_key);
    // Going public with media needs approval again unless the seller already approved it.
    const sellerOk = vis === "public" && hasMedia ? (row.seller_ok === "approved" ? "approved" : "pending") : null;
    await c.env.DB.prepare("UPDATE moments SET visibility = ?, seller_ok = ? WHERE id = ?").bind(vis, sellerOk, row.id).run();
    if (sellerOk === "pending" && row.seller_ok !== "pending" && row.subject_profile_id)
      await addActivity(c.env, row.subject_profile_id, "approval_asked", `${me.name} asked to show a moment on your page`, me.id, row.id);
    return c.json({ moment: toMoment({ ...row, visibility: vis, seller_ok: sellerOk }) });
  })
  .delete("/:id", async (c) => {
    await c.env.DB.prepare("DELETE FROM moments WHERE id = ? AND owner_profile_id = ?").bind(c.req.param("id"), c.get("profile").id).run();
    return c.json({ ok: true });
  });
