/** Business page photos, menu photo ownership and the admin flag. */
import { describe, expect, it } from "vitest";
import { BASE, Client } from "./helpers";

describe.skipIf(!BASE)("page photos (F2)", () => {
  it("sets and removes a logo and a cover, shown on the public page", async () => {
    const shop = await Client.make("business", "Cover Shop");
    const logo = await shop.upload("image/png", 800);
    const cover = await shop.upload("image/jpeg", 1200);
    const r = await shop.call("PATCH", "/api/profiles/me", { logoKey: logo.key, coverKey: cover.key });
    expect(r.status).toBe(200);
    const visitor = await Client.make("personal", "Visitor");
    const page = await visitor.call("GET", `/api/profiles/${shop.username}`);
    expect(page.json.profile.logoKey).toBe(logo.key);
    expect(page.json.profile.coverKey).toBe(cover.key);
    const off = await shop.call("PATCH", "/api/profiles/me", { coverKey: null });
    expect(off.status).toBe(200);
    const again = await visitor.call("GET", `/api/profiles/${shop.username}`);
    expect(again.json.profile.coverKey).toBeUndefined();
    expect(again.json.profile.logoKey).toBe(logo.key);
  });

  it("refuses someone else's upload or a non-image as a cover", async () => {
    const shop = await Client.make("business", "Careful Shop");
    const other = await Client.make("personal", "Other");
    const theirs = await other.upload("image/jpeg", 500);
    expect((await shop.call("PATCH", "/api/profiles/me", { coverKey: theirs.key })).status).toBe(400);
    const voice = await shop.upload("audio/webm", 500);
    expect((await shop.call("PATCH", "/api/profiles/me", { logoKey: voice.key })).status).toBe(400);
  });

  it("refuses a menu photo that isn't the seller's own upload", async () => {
    const shop = await Client.make("business", "Menu Shop");
    const other = await Client.make("personal", "Someone");
    const theirs = await other.upload("image/jpeg", 500);
    expect((await shop.call("POST", "/api/catalog", { name: "Stolen photo", photoKey: theirs.key })).status).toBe(400);
    const mine = await shop.upload("image/jpeg", 500);
    expect((await shop.call("POST", "/api/catalog", { name: "Own photo", photoKey: mine.key })).status).toBe(201);
  });
});

describe.skipIf(!BASE)("admin flag (S-05)", () => {
  it("is false for ordinary accounts and their reports list is refused", async () => {
    const c = await Client.make("personal", "Plain");
    const me = await c.call("GET", "/api/auth/me");
    expect(me.json.user.admin).toBe(false);
    expect((await c.call("GET", "/api/admin/reports")).status).toBe(403);
  });
});

describe.skipIf(!BASE)("own card design", () => {
  it("lets a business set its own card image, shown on its page, its web card and in a visitor's saved card", async () => {
    const shop = await Client.make("business", "Design Shop");
    const img = await shop.upload("image/jpeg", 1500);
    const r = await shop.call("PATCH", "/api/profiles/me", { cardImageKey: img.key });
    expect(r.status).toBe(200);
    expect(r.json.profile.cardImageKey).toBe(img.key);
    const me = await shop.call("GET", "/api/auth/me");
    expect(me.json.profiles[0].cardImageKey).toBe(img.key);

    const visitor = await Client.make("personal", "Card Fan");
    const page = await visitor.call("GET", `/api/profiles/${shop.username}`);
    expect(page.json.profile.cardImageKey).toBe(img.key);

    const html = await fetch(`${BASE}/u/${shop.username}`).then((x) => x.text());
    expect(html).toContain(`src="/api/media/${img.key}"`);
    expect(html).toContain("Design Shop business card");

    const saved = await visitor.call("POST", "/api/connections", { code: shop.username, via: "link" });
    expect(saved.status).toBeLessThan(300);
    const wallet = await visitor.call("GET", "/api/connections");
    const entry = wallet.json.entries.find((x: any) => x.profile?.username === shop.username);
    expect(entry.profile.cardImageKey).toBe(img.key);
  });

  it("removes the card image, and the plain coloured card comes back", async () => {
    const shop = await Client.make("business", "Undo Shop");
    const img = await shop.upload("image/png", 900);
    expect((await shop.call("PATCH", "/api/profiles/me", { cardImageKey: img.key })).status).toBe(200);
    const off = await shop.call("PATCH", "/api/profiles/me", { cardImageKey: null });
    expect(off.status).toBe(200);
    expect(off.json.profile.cardImageKey).toBeUndefined();
    const html = await fetch(`${BASE}/u/${shop.username}`).then((x) => x.text());
    expect(html).toContain('class="card"');
    expect(html).not.toContain('class="cardimg"');
  });

  it("refuses a card image on a personal profile, someone else's upload or a voice note", async () => {
    const person = await Client.make("personal", "Just Me");
    const mine = await person.upload("image/jpeg", 600);
    expect((await person.call("PATCH", "/api/profiles/me", { cardImageKey: mine.key })).status).toBe(400);

    const shop = await Client.make("business", "Strict Shop");
    expect((await shop.call("PATCH", "/api/profiles/me", { cardImageKey: mine.key })).status).toBe(400);
    const voice = await shop.upload("audio/webm", 600);
    expect((await shop.call("PATCH", "/api/profiles/me", { cardImageKey: voice.key })).status).toBe(400);
    const page = await person.call("GET", `/api/profiles/${shop.username}`);
    expect(page.json.profile.cardImageKey).toBeUndefined();
  });
});
