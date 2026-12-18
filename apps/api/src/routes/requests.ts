import {
  PARTNER_KIND_LABELS,
  newRequestSchema,
  requestMessageSchema,
  requestStatusSchema,
  type RequestMessage,
  type RequestStatus,
  type TradeRequest,
} from "@lcu/shared";
import { Hono, type Context } from "hono";
import type { AppEnv, Env, ProfileRow } from "../env";
import { addActivity } from "../lib/activity";
import { newId } from "../lib/crypto";
import { ownerEmail, sendEmail } from "../lib/email";
import { body, fail, now } from "../lib/http";
import { minis } from "../lib/mini";
import { getProfileByUsername } from "../lib/profiles";
import { limit } from "../lib/ratelimit";
import { limitKey } from "../lib/demo";
import { metInPerson, refuseIfBlocked } from "../lib/relations";
import { requireProfile, requireUser } from "../lib/session";

interface RequestRow {
  id: string;
  kind: "order" | "partner";
  from_profile_id: string;
  to_profile_id: string;
  status: RequestStatus;
  item: string | null;
  catalog_item_id: string | null;
  post_id: string | null;
  mode: "same" | "custom" | null;
  quantity: number | null;
  delivery: "collect" | "courier" | null;
  gift_wrap: number;
  partner_kind: TradeRequest["partnerKind"] | null;
  note: string | null;
  client_id: string | null;
  created_at: number;
  updated_at: number;
}

interface MessageRow {
  id: string;
  from_profile_id: string | null;
  text: string | null;
  delivery_fee: number | null;
  currency: string | null;
  payment_link: string | null;
  created_at: number;
}

const REQUESTS_PER_HOUR = 20;

/**
 * Who may move a request to which status. Declined, done and cancelled are final.
 * The buyer may only cancel while it is still pending.
 */
const TRANSITIONS: Record<RequestStatus, { seller: RequestStatus[]; buyer: RequestStatus[] }> = {
  pending: { seller: ["accepted", "declined"], buyer: ["cancelled"] },
  accepted: { seller: ["done", "cancelled"], buyer: [] },
  declined: { seller: [], buyer: [] },
  done: { seller: [], buyer: [] },
  cancelled: { seller: [], buyer: [] },
};

const STATUS_WORDS: Record<RequestStatus, string> = {
  pending: "is waiting",
  accepted: "accepted",
  declined: "declined",
  done: "marked as done",
  cancelled: "cancelled",
};

async function toRequests(env: Env, rows: RequestRow[], me: string): Promise<TradeRequest[]> {
  const people = await minis(env, rows.flatMap((r) => [r.from_profile_id, r.to_profile_id]));
  const out: TradeRequest[] = [];
  for (const r of rows) {
    const role = r.to_profile_id === me ? "seller" : "buyer";
    const otherId = role === "seller" ? r.from_profile_id : r.to_profile_id;
    const other = people.get(otherId);
    if (!other) continue;
    out.push({
      id: r.id,
      kind: r.kind,
      status: r.status,
      role,
      other,
      met: await metInPerson(env, r.from_profile_id, r.to_profile_id),
      item: r.item ?? undefined,
      catalogItemId: r.catalog_item_id ?? undefined,
      postId: r.post_id ?? undefined,
      mode: r.mode ?? undefined,
      quantity: r.quantity ?? undefined,
      delivery: r.delivery ?? undefined,
      giftWrap: r.kind === "order" ? r.gift_wrap === 1 : undefined,
      partnerKind: r.partner_kind ?? undefined,
      note: r.note ?? undefined,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    });
  }
  return out;
}

const toMessage = (m: MessageRow, me: string): RequestMessage => ({
  id: m.id,
  fromMe: m.from_profile_id === me,
  text: m.text ?? undefined,
  deliveryFee: m.delivery_fee ?? undefined,
  currency: m.currency ?? undefined,
  paymentLink: m.payment_link ?? undefined,
  createdAt: m.created_at,
});

/** A request only its two sides can open; to anyone else it does not exist. */
async function ownRequest(c: Context<AppEnv>) {
  const me = c.get("profile");
  const row = await c.env.DB.prepare("SELECT * FROM requests WHERE id = ? AND (from_profile_id = ?2 OR to_profile_id = ?2)")
    .bind(c.req.param("id"), me.id)
    .first<RequestRow>();
  if (!row) return fail(404, "Request not found");
  return row;
}

function notifySeller(c: Context<AppEnv>, seller: ProfileRow, from: ProfileRow, summary: string, requestId: string) {
  const origin = new URL(c.req.url).origin;
  const send = async () => {
    const to = await ownerEmail(c.env, seller.id);
    if (!to) return;
    await sendEmail(
      c.env,
      to,
      `New ${summary} for ${seller.name}`,
      `${from.name} (@${from.username}) sent ${seller.name} a new ${summary} on ${c.env.APP_NAME}.\n\nOpen it to reply: ${origin}/orders/${requestId}\n\nYou get this email because someone sent a request to your business page.`,
    );
  };
  // Email is sent after the answer so a slow mail server never holds up the buyer.
  try {
    c.executionCtx.waitUntil(send());
  } catch {
    void send();
  }
}

export const requests = new Hono<AppEnv>()
  .use(requireUser, requireProfile)
  .post("/", async (c) => {
    const input = await body(c, newRequestSchema);
    const me = c.get("profile");
    const target = await getProfileByUsername(c.env, input.to);
    if (!target) return fail(404, "No one with that username");
    if (target.id === me.id) fail(400, "That is your own page");
    if (target.kind === "personal") fail(400, input.kind === "order" ? "Orders go to business pages" : "Partner requests go to business pages");
    await refuseIfBlocked(c.env, me.id, target.id);

    if (input.clientId) {
      const dup = await c.env.DB.prepare("SELECT * FROM requests WHERE from_profile_id = ? AND client_id = ?").bind(me.id, input.clientId).first<RequestRow>();
      if (dup) return c.json({ request: (await toRequests(c.env, [dup], me.id))[0] });
    }
    await limit(c.env, limitKey(c.get("user"), `requests:${me.id}`), REQUESTS_PER_HOUR, 3600_000, "You've sent a lot of requests this hour. Try again later.");

    const id = newId();
    const t = now();
    if (input.kind === "order") {
      let item = input.item ?? null;
      if (input.catalogItemId) {
        const it = await c.env.DB.prepare("SELECT name FROM catalog_items WHERE id = ? AND profile_id = ?")
          .bind(input.catalogItemId, target.id)
          .first<{ name: string }>();
        if (!it) fail(400, "That item is not on their menu");
        item = item ?? it!.name;
      }
      if (input.postId) {
        const p = await c.env.DB.prepare("SELECT id FROM posts WHERE id = ? AND author_profile_id = ?").bind(input.postId, target.id).first();
        if (!p) fail(400, "That post is not theirs");
      }
      if (!item && !input.note) fail(400, "Say what you'd like to order");
      await c.env.DB.prepare(
        `INSERT INTO requests (id, kind, from_profile_id, to_profile_id, item, catalog_item_id, post_id, mode, quantity, delivery, gift_wrap, note, client_id, created_at, updated_at)
         VALUES (?,'order',?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      )
        .bind(
          id, me.id, target.id, item, input.catalogItemId ?? null, input.postId ?? null, input.mode, input.quantity, input.delivery,
          input.giftWrap ? 1 : 0, input.note ?? null, input.clientId ?? null, t, t,
        )
        .run();
      await addActivity(c.env, target.id, "order", `${me.name} sent an order${item ? `: ${input.quantity} × ${item}` : ""}`, me.id, id);
      notifySeller(c, target, me, "order", id);
    } else {
      await c.env.DB.prepare(
        `INSERT INTO requests (id, kind, from_profile_id, to_profile_id, partner_kind, note, client_id, created_at, updated_at)
         VALUES (?,'partner',?,?,?,?,?,?,?)`,
      )
        .bind(id, me.id, target.id, input.partnerKind, input.note, input.clientId ?? null, t, t)
        .run();
      const label = PARTNER_KIND_LABELS[input.partnerKind];
      await addActivity(c.env, target.id, "partner", `${me.name} sent a partner request: ${label}`, me.id, id);
      notifySeller(c, target, me, `partner request (${label})`, id);
    }
    const row = await c.env.DB.prepare("SELECT * FROM requests WHERE id = ?").bind(id).first<RequestRow>();
    return c.json({ request: (await toRequests(c.env, [row!], me.id))[0] }, 201);
  })
  .get("/", async (c) => {
    const me = c.get("profile");
    const box = c.req.query("box") === "out" ? "out" : "in";
    const col = box === "in" ? "to_profile_id" : "from_profile_id";
    const { results } = await c.env.DB.prepare(`SELECT * FROM requests WHERE ${col} = ? ORDER BY updated_at DESC LIMIT 100`)
      .bind(me.id)
      .all<RequestRow>();
    return c.json({ requests: await toRequests(c.env, results, me.id) });
  })
  .get("/:id", async (c) => {
    const me = c.get("profile");
    const row = await ownRequest(c);
    const { results } = await c.env.DB.prepare("SELECT * FROM request_messages WHERE request_id = ? ORDER BY created_at, rowid")
      .bind(row.id)
      .all<MessageRow>();
    const [req] = await toRequests(c.env, [row], me.id);
    return c.json({ request: { ...req!, messages: results.map((m) => toMessage(m, me.id)) } });
  })
  .post("/:id/status", async (c) => {
    const { status } = await body(c, requestStatusSchema);
    const me = c.get("profile");
    const row = await ownRequest(c);
    const role = row.to_profile_id === me.id ? "seller" : "buyer";
    if (!TRANSITIONS[row.status][role].includes(status))
      fail(409, row.status === "pending" || row.status === "accepted" ? "You can't make that change" : `This request was already ${STATUS_WORDS[row.status]}`);
    const res = await c.env.DB.prepare("UPDATE requests SET status = ?, updated_at = ? WHERE id = ? AND status = ?")
      .bind(status, now(), row.id, row.status)
      .run();
    if (!res.meta.changes) fail(409, "Someone changed this request just now. Refresh and try again.");
    const other = role === "seller" ? row.from_profile_id : row.to_profile_id;
    const what = row.kind === "order" ? "order" : "partner request";
    await addActivity(c.env, other, "request_status", `${me.name} ${STATUS_WORDS[status]} your ${what}`, me.id, row.id);
    const updated = await c.env.DB.prepare("SELECT * FROM requests WHERE id = ?").bind(row.id).first<RequestRow>();
    return c.json({ request: (await toRequests(c.env, [updated!], me.id))[0] });
  })
  .post("/:id/messages", async (c) => {
    const input = await body(c, requestMessageSchema);
    const me = c.get("profile");
    const row = await ownRequest(c);
    const role = row.to_profile_id === me.id ? "seller" : "buyer";
    if ((input.deliveryFee !== undefined || input.paymentLink) && role !== "seller") fail(403, "Only the seller can add a fee or payment link");
    await refuseIfBlocked(c.env, row.from_profile_id, row.to_profile_id);
    await limit(c.env, limitKey(c.get("user"), `messages:${me.id}`), 60, 60_000, "You're sending messages too fast. Wait a moment.");
    const id = newId();
    const t = now();
    await c.env.DB.prepare(
      "INSERT INTO request_messages (id, request_id, from_profile_id, text, delivery_fee, currency, payment_link, created_at) VALUES (?,?,?,?,?,?,?,?)",
    )
      .bind(id, row.id, me.id, input.text ?? null, input.deliveryFee ?? null, input.currency ?? null, input.paymentLink ?? null, t)
      .run();
    await c.env.DB.prepare("UPDATE requests SET updated_at = ? WHERE id = ?").bind(t, row.id).run();
    const other = role === "seller" ? row.from_profile_id : row.to_profile_id;
    await addActivity(c.env, other, "request_message", `${me.name} replied${input.text ? `: ${input.text.slice(0, 80)}` : ""}`, me.id, row.id);
    const m = await c.env.DB.prepare("SELECT * FROM request_messages WHERE id = ?").bind(id).first<MessageRow>();
    return c.json({ message: toMessage(m!, me.id) }, 201);
  });
