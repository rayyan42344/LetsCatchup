/** Browsing without an account, and a scan made before signing in. */
import { describe, expect, it } from "vitest";
import { BASE, Client, uniq } from "./helpers";

describe.skipIf(!BASE)("browse without an account", () => {
  it("opens business pages, menus, posts, search, events and loved businesses signed out", async () => {
    const shop = await Client.make("business", "Open Door Bakery", { category: "Food" });
    await shop.call("POST", "/api/catalog", { name: "Date loaf", price: 25, currency: "AED" });
    await shop.call("POST", "/api/posts", { text: "Fresh this morning", audience: "everyone" });
    const guest = new Client();
    const page = await guest.call("GET", `/api/profiles/${shop.username}`);
    expect(page.status).toBe(200);
    expect(page.json.profile.name).toBe("Open Door Bakery");
    expect(page.json.catalog[0].name).toBe("Date loaf");
    expect(page.json.following).toBe(false);
    const posts = await guest.call("GET", `/api/posts/by/${shop.username}`);
    expect(posts.status).toBe(200);
    expect(posts.json.posts.some((p: any) => p.text === "Fresh this morning")).toBe(true);
    expect((await guest.call("GET", "/api/search?q=open%20door")).json.results.length).toBeGreaterThan(0);
    const events = await guest.call("GET", "/api/events");
    expect(events.status).toBe(200);
    expect(typeof events.json.events[0].live).toBe("boolean");
    const loved = await guest.call("GET", "/api/loved");
    expect(loved.status).toBe(200);
    expect(Array.isArray(loved.json.results)).toBe(true);
    expect((await guest.call("GET", `/api/profiles/username-available?u=free_${uniq()}`)).json.available).toBe(true);
  });

  it("marks a printed business QR so the web card's Save counts as being there", async () => {
    const shop = await Client.make("business", "Printed QR Shop");
    const qr = await shop.call("GET", "/api/profiles/me/qr");
    expect(qr.json.url).toMatch(/\/u\/[^?]+\?via=qr$/);
    const card = await fetch(qr.json.url.replace(/^https?:\/\/[^/]+/, BASE!));
    expect(await card.text()).toContain("&amp;via=qr");
    const plain = await (await fetch(`${BASE}/u/${shop.username}`)).text();
    expect(plain).not.toContain("via=qr");
  });

  it("still needs sign-in to save, follow, react or order", async () => {
    const shop = await Client.make("business", "Closed Till Signin");
    const guest = new Client();
    expect((await guest.call("POST", "/api/connections", { code: shop.username, via: "link" })).status).toBe(401);
    expect((await guest.call("POST", `/api/follows/${shop.username}`)).status).toBe(401);
    expect((await guest.call("PUT", `/api/reactions/${shop.username}`, { emoji: "love" })).status).toBe(401);
    expect((await guest.call("POST", "/api/requests", { kind: "order", to: shop.username, note: "Hi" })).status).toBe(401);
    expect((await guest.call("GET", "/api/profiles/me/qr")).status).toBe(401);
    expect((await guest.call("PATCH", "/api/profiles/me", { name: "x" })).status).toBe(401);
  });

  it("keeps a personal QR scan as in person while the scanner signs in", async () => {
    const friend = await Client.make("personal", "Friend", { autoAccept: true });
    const qr = await friend.call("GET", "/api/profiles/me/qr");
    const token = new URL(qr.json.url).searchParams.get("t")!;
    const guest = new Client();
    const hold = await guest.call("GET", `/api/qr/hold?t=${encodeURIComponent(token)}`);
    expect(hold.status).toBe(200);
    expect(hold.json.username).toBe(friend.username);
    expect(hold.json.ticket.startsWith("h.")).toBe(true);
    expect((await guest.call("GET", "/api/qr/hold?t=p.bad.token.x")).status).toBe(400);

    await guest.signIn(`late-${uniq()}@example.com`);
    await guest.createProfile({ kind: "personal", username: `lat_${uniq()}`, name: "Late Signer" });
    const saved = await guest.call("POST", "/api/connections", { code: hold.json.ticket, via: "qr", shareBack: true });
    expect(saved.status).toBe(201);
    expect(saved.json.entry.via).toBe("qr");
    expect(saved.json.entry.status).toBe("accepted");
    const forged = hold.json.ticket.slice(0, -2) + "xx";
    expect((await guest.call("POST", "/api/connections", { code: forged, via: "qr" })).status).toBe(400);
  });
});
