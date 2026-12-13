/**
 * Personal posts as experiences: who sees them (Only me, Followers, Everyone), tags on a shop or person,
 * proof the app saw happen, and the shop's Reviews. Run against a local dev server like the other API tests.
 */
import { beforeAll, describe, expect, it } from "vitest";
import { BASE, Client } from "./helpers";

const run = BASE ? describe : describe.skip;

/** Scans the other profile's QR in person. A personal QR carries a rotating token; a business QR is its username. */
async function meet(visitor: Client, other: Client) {
  const qr = await other.call("GET", "/api/profiles/me/qr");
  const code = new URL(qr.json.url).searchParams.get("t") ?? other.username;
  const r = await visitor.call("POST", "/api/connections", { code, via: "qr", shareBack: true });
  expect([200, 201]).toContain(r.status);
  expect(r.json.entry.via).toBe("qr");
}

const ids = (r: { json: any }) => (r.json.posts as any[]).map((p) => p.id);

run("Experience posts", () => {
  let shop: Client;
  let author: Client;
  let follower: Client;
  let metFriend: Client;
  let stranger: Client;

  beforeAll(async () => {
    shop = await Client.make("business", "Karak Corner");
    author = await Client.make("personal", "Sara Writes");
    follower = await Client.make("personal", "Follows Sara");
    metFriend = await Client.make("personal", "Met Sara");
    stranger = await Client.make("personal", "Never Met");
    await follower.call("POST", `/api/follows/${author.username}`);
    await meet(metFriend, author);
  });

  it("a personal post starts private: only the author sees it", async () => {
    const p = await author.call("POST", "/api/posts", { text: "Note to self: great karak" });
    expect(p.status).toBe(201);
    expect(p.json.post.audience).toBe("private");
    expect(ids(await author.call("GET", `/api/posts/by/${author.username}`))).toContain(p.json.post.id);
    for (const viewer of [follower, metFriend, stranger]) {
      expect(ids(await viewer.call("GET", `/api/posts/by/${author.username}`))).not.toContain(p.json.post.id);
      expect(ids(await viewer.call("GET", "/api/feed"))).not.toContain(p.json.post.id);
    }
    expect(ids(await new Client().call("GET", `/api/posts/by/${author.username}`))).not.toContain(p.json.post.id);
  });

  it("My followers means followers only, not people met who don't follow", async () => {
    const p = await author.call("POST", "/api/posts", { text: "For my followers", audience: "followers" });
    expect(ids(await follower.call("GET", "/api/feed"))).toContain(p.json.post.id);
    expect(ids(await follower.call("GET", `/api/posts/by/${author.username}`))).toContain(p.json.post.id);
    expect(ids(await metFriend.call("GET", `/api/posts/by/${author.username}`))).not.toContain(p.json.post.id);
    expect(ids(await stranger.call("GET", `/api/posts/by/${author.username}`))).not.toContain(p.json.post.id);
  });

  it("Everyone is open to anyone, signed in or not", async () => {
    const p = await author.call("POST", "/api/posts", { text: "Open to all", audience: "everyone" });
    expect(ids(await stranger.call("GET", `/api/posts/by/${author.username}`))).toContain(p.json.post.id);
    expect(ids(await new Client().call("GET", `/api/posts/by/${author.username}`))).toContain(p.json.post.id);
  });

  it("keeps personal choices to Only me, Followers and Everyone, with no menu items", async () => {
    expect((await author.call("POST", "/api/posts", { text: "x", audience: "met" })).status).toBe(400);
    const item = await shop.call("POST", "/api/catalog", { name: "Karak", price: 3, currency: "AED" });
    expect((await author.call("POST", "/api/posts", { text: "x", catalogItemId: item.json.item?.id ?? item.json.id ?? "x" })).status).toBe(400);
    expect((await shop.call("POST", "/api/posts", { text: "x", audience: "private" })).status).toBe(400);
  });

  it("a tagged Everyone post shows on the shop's Reviews, a private one doesn't", async () => {
    const pub = await author.call("POST", "/api/posts", { text: "Best karak in Al Ain", tag: shop.username, audience: "everyone" });
    expect(pub.status).toBe(201);
    expect(pub.json.post.tag.username).toBe(shop.username);
    const priv = await author.call("POST", "/api/posts", { text: "Private about the shop", tag: `@${shop.username}` });
    expect(priv.status).toBe(201);
    const about = await new Client().call("GET", `/api/posts/about/${shop.username}`);
    expect(about.status).toBe(200);
    expect(ids(about)).toContain(pub.json.post.id);
    expect(ids(about)).not.toContain(priv.json.post.id);
    // The shop hears that someone posted about it.
    const act = await shop.call("GET", "/api/activity");
    expect(act.json.items.some((i: any) => i.kind === "tagged" && i.refId === pub.json.post.id)).toBe(true);
  });

  it("proof badges come from what the app saw: met in person, then an accepted order", async () => {
    const visitor = await Client.make("personal", "Proof Visitor");
    const first = await visitor.call("POST", "/api/posts", { text: "Before anything", tag: shop.username, audience: "everyone" });
    expect(first.json.post.proof).toEqual({ met: false, ordered: false });
    await meet(visitor, shop);
    const order = await visitor.call("POST", "/api/requests", { kind: "order", to: shop.username, item: "Karak x2" });
    expect(order.status).toBe(201);
    const pending = (await new Client().call("GET", `/api/posts/about/${shop.username}`)).json.posts.find((p: any) => p.id === first.json.post.id);
    expect(pending.proof).toEqual({ met: true, ordered: false });
    await shop.call("POST", `/api/requests/${order.json.request.id}/status`, { status: "accepted" });
    const after = (await new Client().call("GET", `/api/posts/about/${shop.username}`)).json.posts.find((p: any) => p.id === first.json.post.id);
    expect(after.proof).toEqual({ met: true, ordered: true });
  });

  it("tags a person only after meeting them, and never a business post", async () => {
    expect((await author.call("POST", "/api/posts", { text: "x", tag: stranger.username })).status).toBe(403);
    expect((await author.call("POST", "/api/posts", { text: "x", tag: metFriend.username })).status).toBe(201);
    expect((await author.call("POST", "/api/posts", { text: "x", tag: "no_such_user_zz" })).status).toBe(404);
    expect((await author.call("POST", "/api/posts", { text: "x", tag: author.username })).status).toBe(400);
    expect((await shop.call("POST", "/api/posts", { text: "x", tag: author.username })).status).toBe(400);
  });

  it("the tagged shop can report a post, and blocking hides it from the shop's Reviews", async () => {
    const troll = await Client.make("personal", "Unfair Reviewer");
    const p = await troll.call("POST", "/api/posts", { text: "Rude!!", tag: shop.username, audience: "everyone" });
    expect((await shop.call("POST", "/api/reports", { targetType: "post", targetId: p.json.post.id, reason: "Not true" })).status).toBe(201);
    expect(ids(await new Client().call("GET", `/api/posts/about/${shop.username}`))).toContain(p.json.post.id);
    expect((await shop.call("POST", `/api/blocks/${troll.username}`)).status).toBeLessThan(300);
    expect(ids(await new Client().call("GET", `/api/posts/about/${shop.username}`))).not.toContain(p.json.post.id);
    // Once blocked, they can't tag the shop again.
    expect((await troll.call("POST", "/api/posts", { text: "again", tag: shop.username })).status).toBe(403);
  });
});
