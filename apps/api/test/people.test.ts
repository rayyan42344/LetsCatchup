import { describe, expect, test } from "vitest";
import { Client, uniq } from "./helpers";

describe("finding people and public posts", () => {
  test("search finds a new personal profile by username and name, not by a category word", async () => {
    const rev = await Client.make("personal", "Rev");
    const tag = uniq();
    const ray = await Client.make("personal", `Ray ${tag}`);
    const byUser = await rev.call("GET", `/api/search?q=${ray.username}`);
    expect(byUser.status).toBe(200);
    expect(byUser.json.results[0].username).toBe(ray.username);
    const withAt = await rev.call("GET", `/api/search?q=@${ray.username.toUpperCase()}`);
    expect(withAt.json.results.some((p: any) => p.username === ray.username)).toBe(true);
    const byName = await new Client().call("GET", `/api/search?q=ray%20${tag}`);
    expect(byName.json.results.some((p: any) => p.username === ray.username)).toBe(true);
    // Browsing with no words lists businesses only, never everyone's personal card.
    const browse = await rev.call("GET", "/api/search?q=");
    expect(browse.json.results.every((p: any) => p.kind !== "personal")).toBe(true);
  });

  test("Everyone posts show in Explore and on the profile for anyone; followers and private posts do not", async () => {
    const author = await Client.make("personal", "Poster");
    const tag = uniq();
    for (const audience of ["everyone", "followers", "private"]) {
      const r = await author.call("POST", "/api/posts", { text: `${audience} ${tag}`, audience });
      expect(r.status).toBe(201);
    }
    const anon = new Client();
    const pub = await anon.call("GET", "/api/posts/public");
    expect(pub.status).toBe(200);
    const mine = pub.json.posts.filter((p: any) => p.text?.endsWith(tag)).map((p: any) => p.text);
    expect(mine).toEqual([`everyone ${tag}`]);

    const stranger = await Client.make("personal", "Stranger");
    const seen = await stranger.call("GET", `/api/posts/by/${author.username}`);
    expect(seen.json.posts.map((p: any) => p.text)).toEqual([`everyone ${tag}`]);
    const pub2 = await stranger.call("GET", "/api/posts/public");
    expect(pub2.json.posts.some((p: any) => p.text === `everyone ${tag}`)).toBe(true);

    // A word search over captions finds the Everyone post only, whatever the case.
    const found = await anon.call("GET", `/api/posts/public?q=${encodeURIComponent(tag.toUpperCase())}`);
    expect(found.json.posts.map((p: any) => p.text)).toEqual([`everyone ${tag}`]);
    const none = await anon.call("GET", `/api/posts/public?q=nothing-matches-${tag}`);
    expect(none.json.posts).toEqual([]);

    const own = await author.call("GET", `/api/posts/by/${author.username}`);
    expect(own.json.posts.map((p: any) => p.text).sort()).toEqual([`everyone ${tag}`, `followers ${tag}`, `private ${tag}`]);
  });

  test("follower and following lists read real follows", async () => {
    const a = await Client.make("personal", "A");
    const b = await Client.make("personal", "B");
    expect((await a.call("POST", `/api/follows/${b.username}`)).status).toBe(200);
    expect((await b.call("POST", `/api/follows/${a.username}`)).status).toBe(200);
    const la = await a.call("GET", "/api/follows");
    expect(la.json.following.map((p: any) => p.username)).toEqual([b.username]);
    expect(la.json.followers.map((p: any) => p.username)).toEqual([b.username]);
    const pa = await a.call("GET", `/api/profiles/${a.username}`);
    expect(pa.json.profile.stats.followers).toBe(1);
  });

  test("a card request reaches the other person, and a shared card tells them", async () => {
    const rev = await Client.make("personal", "Rev");
    const ray = await Client.make("personal", "Ray");
    const r = await rev.call("POST", "/api/connections", { code: ray.username, via: "search", shareBack: true });
    expect(r.status).toBe(201);
    expect(r.json.entry.status).toBe("pending");
    const reqs = await ray.call("GET", "/api/connections/requests");
    expect(reqs.json.requests.map((x: any) => x.from.username)).toEqual([rev.username]);
    expect((await ray.call("GET", "/api/activity/unread")).json.unread).toBe(1);
    const act = await ray.call("GET", "/api/activity");
    expect(act.json.items[0].kind).toBe("contact_request");

    // Saving a business card with your own card shared back tells the business who gave it.
    const shop = await Client.make("business", "Shop", { category: "Food" });
    const ana = await Client.make("personal", "Ana");
    const s = await ana.call("POST", "/api/connections", { code: shop.username, via: "qr", shareBack: true });
    expect(s.status).toBe(201);
    const act2 = await shop.call("GET", "/api/activity");
    expect(act2.json.items.some((x: any) => x.kind === "card_shared" && x.actor.username === ana.username)).toBe(true);
    // Saving it again does not repeat the notice.
    await ana.call("POST", "/api/connections", { code: shop.username, via: "qr", shareBack: true });
    const act3 = await shop.call("GET", "/api/activity");
    expect(act3.json.items.filter((x: any) => x.kind === "card_shared").length).toBe(1);
  });
});

describe("events", () => {
  test("lists the checked events, on now first and ended last", async () => {
    const r = await new Client().call("GET", "/api/events");
    expect(r.status).toBe(200);
    const names = r.json.events.map((e: any) => e.name);
    for (const n of ["GITEX Global", "Dubai Shopping Festival", "Madinat Jumeirah Festive Market", "Winter City", "Winter District"]) expect(names).toContain(n);
    const ranks = r.json.events.map((e: any) => (e.live ? 0 : e.ended ? 2 : 1));
    expect([...ranks].sort()).toEqual(ranks);
    const g = await new Client().call("GET", "/api/events/gitex");
    expect(g.json.event.place).toContain("Expo City");
  });
});
