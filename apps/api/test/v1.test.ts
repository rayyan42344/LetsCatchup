/**
 * v1.0 API tests, one block per feature in the build plan (IDs match the test catalogue).
 * Run against a local dev server: API_URL=http://127.0.0.1:8787 pnpm --filter @lcu/api test
 */
import { beforeAll, describe, expect, it } from "vitest";
import { BASE, Client, uniq } from "./helpers";

const run = BASE ? describe : describe.skip;

/** Visitor scans the business's stall code in person, sharing their card back. */
async function meet(visitor: Client, business: Client) {
  const r = await visitor.call("POST", "/api/connections", { code: business.username, via: "qr", shareBack: true });
  expect([200, 201]).toContain(r.status);
  return r.json.entry.id as string;
}

run("F1 sign-in", () => {
  it("F1-02 refuses a 6th code request in an hour", async () => {
    const c = new Client();
    const email = `limit-${uniq()}@example.com`;
    for (let i = 0; i < 5; i++) expect((await c.call("POST", "/api/auth/request-code", { email })).status).toBe(200);
    expect((await c.call("POST", "/api/auth/request-code", { email })).status).toBe(429);
  });

  it("F1-04 blocks after 5 wrong tries, even with the right code", async () => {
    const c = new Client();
    const email = `tries-${uniq()}@example.com`;
    const r = await c.call("POST", "/api/auth/request-code", { email });
    for (let i = 0; i < 5; i++) await c.call("POST", "/api/auth/verify", { email, code: r.json.devCode === "000000" ? "111111" : "000000" });
    const v = await c.call("POST", "/api/auth/verify", { email, code: r.json.devCode });
    expect(v.status).toBe(429);
  });

  it("F1-07 signs out on the server", async () => {
    const c = new Client();
    await c.signIn(`out-${uniq()}@example.com`);
    const cookie = c.cookie;
    await c.call("POST", "/api/auth/logout");
    c.cookie = cookie; // reuse the old cookie: the session must be gone server-side
    const me = await c.call("GET", "/api/auth/me");
    expect(me.json.user).toBeNull();
  });
});

run("F2 profiles", () => {
  it("F2-04 refuses editing another user's profile", async () => {
    const a = await Client.make("business", "A Shop");
    const b = await Client.make("personal", "B Person");
    const r = await b.call("PATCH", "/api/profiles/me", { bio: "hacked" }, { "X-Profile-Id": a.profileId });
    expect(r.status).toBe(403);
  });

  it("F2-05 refuses the 101st menu item", async () => {
    const shop = await Client.make("business", "Big Menu");
    for (let i = 0; i < 100; i++) expect((await shop.call("POST", "/api/catalog", { name: `Item ${i}`, price: i, currency: "AED" })).status).toBe(201);
    const r = await shop.call("POST", "/api/catalog", { name: "One too many" });
    expect(r.status).toBe(400);
  });

  it("limits writes per user per minute", async () => {
    const shop = await Client.make("business", "Fast Writer");
    let status = 0;
    // Up to 400 tries, so a minute rolling over mid-test still ends in a refusal.
    for (let i = 0; i < 400 && status !== 429; i++) status = (await shop.call("PATCH", "/api/profiles/me", { bio: `v${i}` })).status;
    expect(status).toBe(429);
  });
});

run("F3 connect", () => {
  it("F3-02 scanning twice keeps one connection", async () => {
    const shop = await Client.make("business", "Twice Shop");
    const v = await Client.make("personal", "Twice Visitor");
    const a = await meet(v, shop);
    const b = await meet(v, shop);
    expect(b).toBe(a);
    const list = await v.call("GET", "/api/connections");
    expect(list.json.entries.filter((e: any) => e.profile?.username === shop.username)).toHaveLength(1);
  });

  it("F3-08 a blocked person can't scan you", async () => {
    const shop = await Client.make("business", "Blocking Shop");
    const v = await Client.make("personal", "Blocked Visitor");
    expect((await shop.call("POST", `/api/blocks/${v.username}`)).status).toBe(200);
    const r = await v.call("POST", "/api/connections", { code: shop.username, via: "qr" });
    expect(r.status).toBe(403);
  });
});

run("F4 moments and media", () => {
  let shop: Client;
  let visitor: Client;
  let stranger: Client;
  let connId: string;

  beforeAll(async () => {
    shop = await Client.make("business", "Date Farm", { category: "Dates", eventName: "Liwa Festival" });
    visitor = await Client.make("personal", "Visitor Four");
    stranger = await Client.make("personal", "Stranger Four");
    connId = await meet(visitor, shop);
  });

  it("F4-01 saves a note-only moment as private", async () => {
    const r = await visitor.call("POST", "/api/moments", { connectionId: connId, text: "Lovely dates" });
    expect(r.status).toBe(201);
    expect(r.json.moment.visibility).toBe("private");
  });

  it("F4-02 refuses an empty moment", async () => {
    const r = await visitor.call("POST", "/api/moments", { connectionId: connId });
    expect(r.status).toBe(400);
  });

  it("F4-03 refuses someone else's upload", async () => {
    const up = await stranger.upload("image/jpeg", 1000);
    expect(up.status).toBe(201);
    const r = await visitor.call("POST", "/api/moments", { connectionId: connId, photoKey: up.key });
    expect(r.status).toBe(400);
    expect(r.json.error).toMatch(/unknown upload/i);
  });

  it("F4-04/05 a public photo moment waits for the seller, then shows once approved", async () => {
    const up = await visitor.upload("image/jpeg", 2000);
    const m = await visitor.call("POST", "/api/moments", { connectionId: connId, photoKey: up.key, text: "At the stall", visibility: "public" });
    expect(m.status).toBe(201);
    expect(m.json.moment.sellerOk).toBe("pending");
    let visitors = await stranger.call("GET", `/api/profiles/${shop.username}/moments`);
    expect(visitors.json.moments.map((x: any) => x.id)).not.toContain(m.json.moment.id);

    const shared = await shop.call("GET", "/api/moments/shared");
    expect(shared.json.moments.map((x: any) => x.id)).toContain(m.json.moment.id);
    expect((await stranger.call("POST", `/api/moments/${m.json.moment.id}/approve`, { approve: true })).status).toBe(404);
    const ok = await shop.call("POST", `/api/moments/${m.json.moment.id}/approve`, { approve: true });
    expect(ok.json.moment.sellerOk).toBe("approved");
    visitors = await stranger.call("GET", `/api/profiles/${shop.username}/moments`);
    expect(visitors.json.moments.map((x: any) => x.id)).toContain(m.json.moment.id);
    const byVisitor = await stranger.call("GET", `/api/profiles/${visitor.username}/moments`);
    expect(byVisitor.json.moments.map((x: any) => x.id)).toContain(m.json.moment.id);
  });

  it("F4-05 a declined moment stays hidden", async () => {
    const up = await visitor.upload("image/png", 500);
    const m = await visitor.call("POST", "/api/moments", { connectionId: connId, photoKey: up.key, visibility: "public" });
    await shop.call("POST", `/api/moments/${m.json.moment.id}/approve`, { approve: false });
    const visitors = await stranger.call("GET", `/api/profiles/${shop.username}/moments`);
    expect(visitors.json.moments.map((x: any) => x.id)).not.toContain(m.json.moment.id);
  });

  it("F4-06 a private moment is never returned to the seller or a stranger", async () => {
    const m = await visitor.call("POST", "/api/moments", { connectionId: connId, text: "secret note" });
    const shared = await shop.call("GET", "/api/moments/shared");
    expect(JSON.stringify(shared.json)).not.toContain("secret note");
    const page = await stranger.call("GET", `/api/profiles/${shop.username}/moments`);
    expect(JSON.stringify(page.json)).not.toContain("secret note");
    const other = await stranger.call("GET", `/api/connections/${connId}`);
    expect(other.status).toBe(404);
    expect(m.status).toBe(201);
  });

  it("F4-07 a moment on a paper-card contact set to Everyone is stored private", async () => {
    const paper = await visitor.call("POST", "/api/connections/paper", { name: "Card Person", phone: "+971 50 000 0000" });
    const m = await visitor.call("POST", "/api/moments", { connectionId: paper.json.entry.id, text: "met at the souq", visibility: "public" });
    expect(m.json.moment.visibility).toBe("private");
  });

  it("F4-08 accepts a 3 MB voice note and refuses 5 MB", async () => {
    expect((await visitor.upload("audio/webm", 3 * 1024 * 1024)).status).toBe(201);
    expect((await visitor.upload("audio/mp4", 5 * 1024 * 1024)).status).toBe(413);
  });

  it("F4-09 accepts a 20 MB video, refuses 30 MB and a wrong type", async () => {
    const ok = await visitor.upload("video/mp4", 20 * 1024 * 1024);
    expect(ok.status).toBe(201);
    expect(ok.key).toMatch(/^v\//);
    expect((await visitor.upload("video/quicktime", 30 * 1024 * 1024)).status).toBe(413);
    expect((await visitor.upload("application/x-msdownload", 1000)).status).toBe(415);
  });

  it("F4-10 serves a range of a video with 206", async () => {
    const bytes = new Uint8Array(4096).map((_, i) => i % 256);
    const up = await visitor.upload("video/webm", bytes);
    const res = await fetch(`${BASE}/api/media/${up.key}`, { headers: { Range: "bytes=100-199" } });
    expect(res.status).toBe(206);
    expect(res.headers.get("content-range")).toBe("bytes 100-199/4096");
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
    const buf = new Uint8Array(await res.arrayBuffer());
    expect(buf.length).toBe(100);
    expect(buf[0]).toBe(100);
  });

  it("saves a moment with voice, selfie and video together", async () => {
    const a = await visitor.upload("audio/mp4", 1000);
    const s = await visitor.upload("image/webp", 1000);
    const v = await visitor.upload("video/mp4", 1000);
    const m = await visitor.call("POST", "/api/moments", { connectionId: connId, audioKey: a.key, selfieKey: s.key, videoKey: v.key, visibility: "seller" });
    expect(m.status).toBe(201);
    expect(m.json.moment.audioKey).toBe(a.key);
    // A voice key must be audio: a photo key in its place is refused.
    const bad = await visitor.call("POST", "/api/moments", { connectionId: connId, audioKey: s.key });
    expect(bad.status).toBe(400);
  });
});

run("F5 feelings", () => {
  let shop: Client;
  beforeAll(async () => {
    shop = await Client.make("business", "Feeling Shop");
  });

  it("F5-02 refuses someone who never met the business", async () => {
    const v = await Client.make("personal", "Never Met");
    const r = await v.call("PUT", `/api/feelings/${shop.username}`, { value: 80 });
    expect(r.status).toBe(403);
    expect(r.json.error).toMatch(/after meeting/);
  });

  it("F5-03 refuses rating yourself", async () => {
    expect((await shop.call("PUT", `/api/feelings/${shop.username}`, { value: 100 })).status).toBe(400);
  });

  it("F5-06 refuses values outside 0–100", async () => {
    const v = await Client.make("personal", "Bad Value");
    await meet(v, shop);
    expect((await v.call("PUT", `/api/feelings/${shop.username}`, { value: 101 })).status).toBe(400);
    expect((await v.call("PUT", `/api/feelings/${shop.username}`, { value: -1 })).status).toBe(400);
  });

  it("F5-01/04/05 rates, changes, and shows the result only from 3 ratings", async () => {
    const people = await Promise.all([1, 2, 3].map((i) => Client.make("personal", `Rater ${i}`)));
    for (const p of people) await meet(p, shop);
    const r1 = await people[0]!.call("PUT", `/api/feelings/${shop.username}`, { value: 90 });
    expect(r1.status).toBe(200);
    await people[1]!.call("PUT", `/api/feelings/${shop.username}`, { value: 20 });
    let page = await people[2]!.call("GET", `/api/profiles/${shop.username}`);
    expect(page.json.profile.stats.feeling.goodShare).toBeNull();
    await people[2]!.call("PUT", `/api/feelings/${shop.username}`, { value: 70 });
    page = await people[2]!.call("GET", `/api/profiles/${shop.username}`);
    expect(page.json.profile.stats.feeling.count).toBe(3);
    expect(page.json.profile.stats.feeling.goodShare).toBe(67);
    expect(page.json.myFeeling).toBe(70);
    // Changing a rating keeps one row and updates the result at once.
    const changed = await people[1]!.call("PUT", `/api/feelings/${shop.username}`, { value: 65 });
    expect(changed.json.stats.feeling.count).toBe(3);
    expect(changed.json.stats.feeling.goodShare).toBe(100);
    expect(JSON.stringify(page.json)).not.toContain("Rater 1");
  });
});

run("F6 reactions", () => {
  it("F6-01/02 reacts, changes, removes, and refuses other emoji", async () => {
    const shop = await Client.make("business", "React Shop");
    const a = await Client.make("personal", "Reactor A");
    const b = await Client.make("personal", "Reactor B");
    let r = await a.call("PUT", `/api/reactions/${shop.username}`, { emoji: "🔥" });
    expect(r.json.reactions).toMatchObject({ total: 1, mine: "🔥" });
    await b.call("PUT", `/api/reactions/${shop.username}`, { emoji: "🔥" });
    r = await a.call("PUT", `/api/reactions/${shop.username}`, { emoji: "❤️" });
    expect(r.json.reactions.total).toBe(2);
    expect(r.json.reactions.counts).toEqual(expect.arrayContaining([{ emoji: "🔥", n: 1 }, { emoji: "❤️", n: 1 }]));
    r = await a.call("DELETE", `/api/reactions/${shop.username}`);
    expect(r.json.reactions.total).toBe(1);
    expect(r.json.reactions.mine).toBeUndefined();
    expect((await a.call("PUT", `/api/reactions/${shop.username}`, { emoji: "💩" })).status).toBe(400);
    const list = await a.call("GET", `/api/reactions/${shop.username}`);
    expect(list.json.people).toHaveLength(1);
  });
});

run("F7 posts and feed", () => {
  let shop: Client;
  let metVisitor: Client;
  let follower: Client;

  beforeAll(async () => {
    shop = await Client.make("business", "Posting Shop");
    metVisitor = await Client.make("personal", "Met Visitor");
    follower = await Client.make("personal", "Only Follows");
    await meet(metVisitor, shop);
    await follower.call("POST", `/api/follows/${shop.username}`);
  });

  it("F7-01 a personal profile can post, and it starts private", async () => {
    const r = await follower.call("POST", "/api/posts", { text: "hi" });
    expect(r.status).toBe(201);
    expect(r.json.post.audience).toBe("private");
  });

  it("F7-02 a People I met post never reaches someone who only follows", async () => {
    const met = await shop.call("POST", "/api/posts", { text: "Fresh batch for people we met", audience: "met" });
    const fol = await shop.call("POST", "/api/posts", { text: "For followers", audience: "followers" });
    expect(met.status).toBe(201);
    const followerFeed = await follower.call("GET", "/api/feed");
    const ids = followerFeed.json.posts.map((p: any) => p.id);
    expect(ids).not.toContain(met.json.post.id);
    expect(ids).toContain(fol.json.post.id);
    const metFeed = await metVisitor.call("GET", "/api/feed");
    expect(metFeed.json.posts.map((p: any) => p.id)).toContain(met.json.post.id);
    const page = await follower.call("GET", `/api/posts/by/${shop.username}`);
    expect(page.json.posts.map((p: any) => p.id)).not.toContain(met.json.post.id);
  });

  it("F7-04 can't delete someone else's post", async () => {
    const p = await shop.call("POST", "/api/posts", { text: "Mine" });
    const other = await Client.make("business", "Other Shop");
    expect((await other.call("DELETE", `/api/posts/${p.json.post.id}`)).status).toBe(404);
    const page = await follower.call("GET", `/api/posts/by/${shop.username}`);
    expect(page.json.posts.map((x: any) => x.id)).toContain(p.json.post.id);
  });

  it("F7-03 pages a 45-post feed as 20, 20, 5, newest first", async () => {
    const poster = await Client.make("business", "Busy Poster");
    const reader = await Client.make("personal", "Feed Reader");
    await reader.call("POST", `/api/follows/${poster.username}`);
    for (let i = 0; i < 45; i++) expect((await poster.call("POST", "/api/posts", { text: `Post ${i}` })).status).toBe(201);
    const pages: any[][] = [];
    let cursor: string | null = null;
    do {
      const r: any = await reader.call("GET", `/api/feed${cursor ? `?cursor=${encodeURIComponent(cursor)}` : ""}`);
      pages.push(r.json.posts);
      cursor = r.json.next;
    } while (cursor && pages.length < 5);
    expect(pages.map((p) => p.length)).toEqual([20, 20, 5]);
    const all = pages.flat();
    expect(all[0].text).toBe("Post 44");
    expect(all[44].text).toBe("Post 0");
  });
});

run("F8/F9 orders and partner requests", () => {
  let shop: Client;
  let buyer: Client;
  let third: Client;
  let orderId: string;

  beforeAll(async () => {
    shop = await Client.make("business", "Order Shop");
    buyer = await Client.make("personal", "Buyer");
    third = await Client.make("personal", "Third");
    await meet(buyer, shop);
  });

  it("F8-01 sends an order: pending in both boxes, activity for the seller", async () => {
    const item = await shop.call("POST", "/api/catalog", { name: "Khalas dates 1 kg", price: 45, currency: "AED" });
    const r = await buyer.call("POST", "/api/requests", {
      kind: "order", to: shop.username, catalogItemId: item.json.item.id, quantity: 2, delivery: "courier", giftWrap: true, note: "For Friday",
    });
    expect(r.status).toBe(201);
    orderId = r.json.request.id;
    expect(r.json.request).toMatchObject({ status: "pending", role: "buyer", item: "Khalas dates 1 kg", quantity: 2, met: true });
    const inbox = await shop.call("GET", "/api/requests?box=in");
    expect(inbox.json.requests.map((x: any) => x.id)).toContain(orderId);
    const out = await buyer.call("GET", "/api/requests?box=out");
    expect(out.json.requests.map((x: any) => x.id)).toContain(orderId);
  });

  it("F13-01/02 the new order is unread activity for the seller, then read once opened", async () => {
    const unread = await shop.call("GET", "/api/activity/unread");
    expect(unread.json.unread).toBeGreaterThan(0);
    const list = await shop.call("GET", "/api/activity");
    expect(list.json.items.some((i: any) => i.kind === "order" && i.refId === orderId && !i.read)).toBe(true);
    expect((await shop.call("GET", "/api/activity/unread")).json.unread).toBe(0);
  });

  it("F8-02 refuses an order to a personal profile", async () => {
    expect((await buyer.call("POST", "/api/requests", { kind: "order", to: third.username, item: "x" })).status).toBe(400);
  });

  it("F8-03 a third person can't open the order", async () => {
    expect((await third.call("GET", `/api/requests/${orderId}`)).status).toBe(404);
  });

  it("F8-07 messages go both ways in order, with fromMe right", async () => {
    await buyer.call("POST", `/api/requests/${orderId}/messages`, { text: "Can it come by Friday?" });
    await shop.call("POST", `/api/requests/${orderId}/messages`, { text: "Yes", deliveryFee: 15, currency: "AED", paymentLink: "https://pay.example.com/x" });
    expect((await buyer.call("POST", `/api/requests/${orderId}/messages`, { paymentLink: "https://evil.example.com" })).status).toBe(403);
    const view = await buyer.call("GET", `/api/requests/${orderId}`);
    expect(view.json.request.messages.map((m: any) => [m.text, m.fromMe])).toEqual([
      ["Can it come by Friday?", true],
      ["Yes", false],
    ]);
    expect(view.json.request.messages[1].deliveryFee).toBe(15);
  });

  it("F8-04/05 accept then done; the buyer can't accept their own order", async () => {
    expect((await buyer.call("POST", `/api/requests/${orderId}/status`, { status: "accepted" })).status).toBe(409);
    expect((await shop.call("POST", `/api/requests/${orderId}/status`, { status: "accepted" })).json.request.status).toBe("accepted");
    expect((await shop.call("POST", `/api/requests/${orderId}/status`, { status: "done" })).json.request.status).toBe("done");
    const view = await buyer.call("GET", `/api/requests/${orderId}`);
    expect(view.json.request.status).toBe("done");
  });

  it("F8-05 a declined order can't be accepted later", async () => {
    const r = await buyer.call("POST", "/api/requests", { kind: "order", to: shop.username, item: "Dates", mode: "custom" });
    await shop.call("POST", `/api/requests/${r.json.request.id}/status`, { status: "declined" });
    expect((await shop.call("POST", `/api/requests/${r.json.request.id}/status`, { status: "accepted" })).status).toBe(409);
  });

  it("F8-06 the buyer can cancel while pending", async () => {
    const r = await buyer.call("POST", "/api/requests", { kind: "order", to: shop.username, item: "Dates" });
    const c = await buyer.call("POST", `/api/requests/${r.json.request.id}/status`, { status: "cancelled" });
    expect(c.json.request.status).toBe("cancelled");
  });

  it("F9-01/02 a partner request needs a note and shows whether they met", async () => {
    const maker = await Client.make("business", "Maker Co");
    expect((await maker.call("POST", "/api/requests", { kind: "partner", to: shop.username, partnerKind: "stock", note: "" })).status).toBe(400);
    const notMet = await maker.call("POST", "/api/requests", { kind: "partner", to: shop.username, partnerKind: "wholesale", note: "Bulk dates?" });
    expect(notMet.json.request.met).toBe(false);
    await meet(maker, shop);
    const met = await maker.call("POST", "/api/requests", { kind: "partner", to: shop.username, partnerKind: "collaborate", note: "Gift boxes together" });
    expect(met.json.request.met).toBe(true);
  });

  it("F8-08 refuses the 21st request in an hour from one sender", async () => {
    const s = await Client.make("personal", "Spammy");
    for (let i = 0; i < 20; i++) expect((await s.call("POST", "/api/requests", { kind: "order", to: shop.username, item: `x${i}` })).status).toBe(201);
    expect((await s.call("POST", "/api/requests", { kind: "order", to: shop.username, item: "x21" })).status).toBe(429);
  });
});

run("F12 explore and events", () => {
  it("F12-01/02 searches by category and event, and lists an event's sellers", async () => {
    const tag = uniq();
    const a = await Client.make("business", "Liwa Dates", { category: `Dates ${tag}`, eventName: "Liwa Festival", stall: "A12" });
    await Client.make("business", "Other Craft", { category: `Weaving ${tag}` });
    const byCat = await a.call("GET", `/api/search?category=${encodeURIComponent(`dates ${tag}`)}`);
    expect(byCat.json.results.map((r: any) => r.username)).toEqual([a.username]);
    const byEvent = await a.call("GET", `/api/search?q=${tag}&event=liwa%20festival`);
    expect(byEvent.json.results.map((r: any) => r.username)).toEqual([a.username]);
    const ev = await a.call("GET", "/api/events/liwa");
    expect(ev.json.event.name).toBe("Liwa Festival");
    expect(ev.json.sellers.map((r: any) => r.username)).toContain(a.username);
  });
});

run("Settings and safety", () => {
  it("S-03 a blocked person can't order, message, follow or see your moments", async () => {
    const shop = await Client.make("business", "Block Shop");
    const v = await Client.make("personal", "Blocked Buyer");
    const conn = await meet(v, shop);
    const order = await v.call("POST", "/api/requests", { kind: "order", to: shop.username, item: "Dates" });
    const up = await v.upload("image/jpeg", 100);
    const m = await v.call("POST", "/api/moments", { connectionId: conn, photoKey: up.key, visibility: "seller" });
    expect(m.status).toBe(201);
    await shop.call("POST", `/api/blocks/${v.username}`);
    expect((await v.call("POST", "/api/requests", { kind: "order", to: shop.username, item: "Dates" })).status).toBe(403);
    expect((await v.call("POST", `/api/requests/${order.json.request.id}/messages`, { text: "hello?" })).status).toBe(403);
    expect((await v.call("POST", `/api/follows/${shop.username}`)).status).toBe(403);
    expect((await v.call("PUT", `/api/reactions/${shop.username}`, { emoji: "❤️" })).status).toBe(403);
    const shared = await shop.call("GET", "/api/moments/shared");
    expect(shared.json.moments.map((x: any) => x.id)).not.toContain(m.json.moment.id);
    const blocks = await shop.call("GET", "/api/blocks");
    expect(blocks.json.blocked.map((b: any) => b.username)).toEqual([v.username]);
  });

  it("S-04 a report is saved", async () => {
    const shop = await Client.make("business", "Reported Shop");
    const p = await shop.call("POST", "/api/posts", { text: "spam spam" });
    const v = await Client.make("personal", "Reporter");
    const r = await v.call("POST", "/api/reports", { targetType: "post", targetId: p.json.post.id, reason: "Spam" });
    expect(r.status).toBe(201);
    expect((await v.call("POST", "/api/reports", { targetType: "post", targetId: "nope", reason: "x" })).status).toBe(404);
    // The review list is closed to ordinary users.
    expect((await v.call("GET", "/api/admin/reports")).status).toBe(403);
  });

  it("S-02 exports my data as JSON", async () => {
    const shop = await Client.make("business", "Export Shop");
    const v = await Client.make("personal", "Exporter");
    const conn = await meet(v, shop);
    await v.call("POST", "/api/moments", { connectionId: conn, text: "export me" });
    await v.call("POST", "/api/requests", { kind: "order", to: shop.username, item: "Dates" });
    const r = await v.call("GET", "/api/account/export");
    expect(r.status).toBe(200);
    expect(r.json.profiles).toHaveLength(1);
    expect(r.json.contacts.length).toBeGreaterThan(0);
    expect(r.json.moments[0].text).toBe("export me");
    expect(r.json.orders).toHaveLength(1);
  });

  it("S-01 deleting an account removes rows and files; signing in again starts fresh", async () => {
    const shop = await Client.make("business", "Delete Shop");
    const email = `gone-${uniq()}@example.com`;
    const v = new Client();
    await v.signIn(email);
    await v.createProfile({ kind: "personal", username: `gone_${uniq()}`, name: "Leaving Soon" });
    const conn = await meet(v, shop);
    const up = await v.upload("image/jpeg", 300);
    await v.call("POST", "/api/moments", { connectionId: conn, photoKey: up.key, text: "bye" });
    expect((await fetch(`${BASE}/api/media/${up.key}`)).status).toBe(200);

    expect((await v.call("DELETE", "/api/account")).status).toBe(200);
    expect((await fetch(`${BASE}/api/media/${up.key}`)).status).toBe(404);
    expect((await shop.call("GET", `/api/profiles/${v.username}`)).status).toBe(404);
    const shopContacts = await shop.call("GET", "/api/connections");
    expect(shopContacts.json.entries.some((e: any) => e.profile?.username === v.username)).toBe(false);

    const again = new Client();
    await again.signIn(email);
    const me = await again.call("GET", "/api/auth/me");
    expect(me.json.profiles).toHaveLength(0);
  });

  it("answers the uptime check", async () => {
    const r = await fetch(`${BASE}/api/health`);
    expect(r.status).toBe(200);
  });
});
