import { momentSchema } from "@lcu/shared";
import { Hono } from "hono";
import type { AppEnv, MomentRow } from "../env";
import { newId } from "../lib/crypto";
import { body, fail, now } from "../lib/http";
import { requireProfile, requireUser } from "../lib/session";
import { toMoment } from "./connections";

export const moments = new Hono<AppEnv>()
  .use(requireUser, requireProfile)
  .post("/", async (c) => {
    const input = await body(c, momentSchema);
    const me = c.get("profile");
    const conn = await c.env.DB.prepare("SELECT id FROM connections WHERE id = ? AND owner_profile_id = ?")
      .bind(input.connectionId, me.id)
      .first();
    if (!conn) fail(404, "Contact not found");
    if (!input.text && !input.product && input.price === undefined && !input.photoKey && !input.chips.length)
      fail(400, "Add a note, photo, price or tag");
    if (input.photoKey) {
      const up = await c.env.DB.prepare("SELECT key FROM uploads WHERE key = ? AND user_id = ?").bind(input.photoKey, c.get("user").id).first();
      if (!up) fail(400, "Unknown photo");
    }
    if (input.clientId) {
      const dup = await c.env.DB.prepare("SELECT * FROM moments WHERE owner_profile_id = ? AND client_id = ?")
        .bind(me.id, input.clientId)
        .first<MomentRow>();
      if (dup) return c.json({ moment: toMoment(dup) });
    }
    const id = newId();
    await c.env.DB.prepare(
      `INSERT INTO moments (id, connection_id, owner_profile_id, text, product, price, currency, photo_key, chips, place, lat, lng, remind_at, client_id, created_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    )
      .bind(
        id, input.connectionId, me.id, input.text ?? null, input.product ?? null, input.price ?? null, input.currency ?? null,
        input.photoKey ?? null, JSON.stringify(input.chips), input.place ?? null, input.lat ?? null, input.lng ?? null,
        input.remindAt ?? null, input.clientId ?? null, now(),
      )
      .run();
    const row = await c.env.DB.prepare("SELECT * FROM moments WHERE id = ?").bind(id).first<MomentRow>();
    return c.json({ moment: toMoment(row!) }, 201);
  })
  .delete("/:id", async (c) => {
    await c.env.DB.prepare("DELETE FROM moments WHERE id = ? AND owner_profile_id = ?").bind(c.req.param("id"), c.get("profile").id).run();
    return c.json({ ok: true });
  });
