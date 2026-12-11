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
