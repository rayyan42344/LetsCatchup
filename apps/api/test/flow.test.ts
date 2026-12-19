/**
 * End-to-end API test against a running dev server:
 *   pnpm --filter @lcu/api dev   (with DEV_SHOW_CODES=true in .dev.vars)
 *   API_URL=http://127.0.0.1:8787 pnpm --filter @lcu/api test
 */
import { beforeAll, describe, expect, it } from "vitest";

import { BASE, Client } from "./helpers";

const run = BASE ? describe : describe.skip;
const uniq = Math.random().toString(36).slice(2, 8);

run("core flow", () => {
  const shop = new Client();
  const visitor = new Client();
  const friend = new Client();

  beforeAll(async () => {
    await shop.signIn(`shop-${uniq}@example.com`);
    await shop.createProfile({
      kind: "home", username: `shop_${uniq}`, name: "Masala Box", category: "Home food",
      phone: "+91 98200 12345", whatsapp: "+91 98200 12345", cardColor: "spice",
    });
    await visitor.signIn(`visitor-${uniq}@example.com`);
    await visitor.createProfile({ kind: "personal", username: `visitor_${uniq}`, name: "Priya Shah", phone: "+91 90000 00001" });
    await friend.signIn(`friend-${uniq}@example.com`);
    await friend.createProfile({ kind: "personal", username: `friend_${uniq}`, name: "Kenji Sato", phone: "+81 90 0000 0000" });
  });

  it("rejects a wrong sign-in code", async () => {
    const c = new Client();
    await c.call("POST", "/api/auth/request-code", { email: `x-${uniq}@example.com` });
    const r = await c.call("POST", "/api/auth/verify", { email: `x-${uniq}@example.com`, code: "000000" });
    expect(r.status).toBe(400);
  });

  it("blocks cross-site writes", async () => {
    const r = await shop.call("PATCH", "/api/profiles/me", { bio: "x" }, { Origin: "https://evil.example" });
    expect(r.status).toBe(403);
  });

  it("refuses a duplicate username", async () => {
    const r = await friend.call("POST", "/api/profiles", { kind: "personal", username: `shop_${uniq}`, name: "Dup" });
    expect(r.status).toBe(409);
  });

  it("saves a business instantly and swaps cards both ways", async () => {
    const r = await visitor.call("POST", "/api/connections", { code: `shop_${uniq}`, via: "qr", shareBack: true, place: "Winter Makers Market" });
    expect(r.status).toBe(201);
    expect(r.json.entry.status).toBe("accepted");
    expect(r.json.entry.via).toBe("qr");
    expect(r.json.entry.profile.contact.phone).toBe("+91 98200 12345");
    // The shop received the visitor's card and can see their approval-only phone, because the visitor shared it.
    const w = await shop.call("GET", "/api/connections");
    const back = w.json.entries.find((e: any) => e.profile?.username === `visitor_${uniq}`);
    expect(back.status).toBe("accepted");
    expect(back.profile.contact.phone).toBe("+91 90000 00001");
  });

  it("needs approval to see a person's details, then shows them", async () => {
    const r = await shop.call("POST", "/api/connections", { code: `friend_${uniq}`, via: "search", shareBack: false });
    expect(r.json.entry.status).toBe("pending");
    expect(r.json.entry.profile.contact.phone).toBeUndefined();
    expect(r.json.entry.profile.hiddenFields).toContain("phone");

    const reqs = await friend.call("GET", "/api/connections/requests");
    expect(reqs.json.requests).toHaveLength(1);
    const acc = await friend.call("POST", `/api/connections/requests/${reqs.json.requests[0].id}/accept`);
    expect(acc.status).toBe(200);

    const detail = await shop.call("GET", `/api/connections/${r.json.entry.id}`);
    expect(detail.json.contact.profile.contact.phone).toBe("+81 90 0000 0000");
  });

  it("verifies rotating personal QR tokens", async () => {
    const qr = await friend.call("GET", "/api/profiles/me/qr");
    const token = new URL(qr.json.url).searchParams.get("t");
    expect(token).toMatch(/^p\./);
    const ok = await visitor.call("POST", "/api/connections", { code: token, via: "qr", shareBack: false });
    expect(ok.json.entry.via).toBe("qr");
    const forged = await visitor.call("POST", "/api/connections", { code: token!.slice(0, -2) + "xx", via: "qr" });
    expect(forged.status).toBe(400);
  });

  it("records moments and finds them by search", async () => {
    const w = await visitor.call("GET", "/api/connections");
    const entry = w.json.entries.find((e: any) => e.profile?.username === `shop_${uniq}`);
    const m = await visitor.call("POST", "/api/moments", {
      connectionId: entry.id, product: "Green chutney", price: 120, currency: "INR", text: "Fresh every evening", chips: ["Loved it"], clientId: `m-${uniq}`,
    });
    expect(m.status).toBe(201);
    // Retrying the same offline moment does not duplicate it.
    const again = await visitor.call("POST", "/api/moments", { connectionId: entry.id, text: "dup", clientId: `m-${uniq}` });
    expect(again.json.moment.id).toBe(m.json.moment.id);
    const found = await visitor.call("GET", "/api/connections?q=chutney");
    expect(found.json.entries.map((e: any) => e.id)).toContain(entry.id);
    const other = await shop.call("POST", "/api/moments", { connectionId: entry.id, text: "not mine" });
    expect(other.status).toBe(404);
  });

  it("saves a paper card contact", async () => {
    const r = await visitor.call("POST", "/api/connections/paper", { name: "Meera Joshi", business: "Indigo Threads", phone: "+91 98290 55210" });
    expect(r.status).toBe(201);
    expect(r.json.entry.paper.business).toBe("Indigo Threads");
  });

  it("keeps every detail read off a paper card", async () => {
    const r = await visitor.call("POST", "/api/connections/paper", {
      name: "",
      business: "Najma Tailoring Est.",
      title: "Owner",
      whatsapp: "+971 52 118 6644",
      website: "https://najmatailoring.ae",
      instagram: "@najma.tailoring",
      address: "Karama, Dubai",
      other: "خياطة النجمة",
    });
    // The app sends the business as the name when the card has no person's name.
    expect(r.status).toBe(400);
    const ok = await visitor.call("POST", "/api/connections/paper", {
      name: "Najma Tailoring Est.",
      business: "Najma Tailoring Est.",
      title: "Owner",
      whatsapp: "+971 52 118 6644",
      website: "https://najmatailoring.ae",
      instagram: "@najma.tailoring",
      address: "Karama, Dubai",
      other: "خياطة النجمة",
    });
    expect(ok.status).toBe(201);
    expect(ok.json.entry.paper).toMatchObject({ whatsapp: "+971 52 118 6644", instagram: "@najma.tailoring", other: "خياطة النجمة" });
  });

  it("reads card photos only for signed-in people and only as images", async () => {
    const anon = await fetch(BASE + "/api/cards/read", { method: "POST", headers: { "Content-Type": "image/jpeg" }, body: new Uint8Array(10) });
    expect(anon.status).toBe(401);
    const wrong = await fetch(BASE + "/api/cards/read", { method: "POST", headers: { "Content-Type": "text/plain", Cookie: visitor.cookie }, body: "hi" });
    expect(wrong.status).toBe(415);
    const empty = await fetch(BASE + "/api/cards/read", { method: "POST", headers: { "Content-Type": "image/jpeg", Cookie: visitor.cookie }, body: new Uint8Array(0) });
    expect(empty.status).toBe(400);
    // Locally there is no AI model, so the app is told to fall back to reading on the phone.
    const r = await fetch(BASE + "/api/cards/read", { method: "POST", headers: { "Content-Type": "image/jpeg", Cookie: visitor.cookie }, body: new Uint8Array(100).fill(7) });
    expect([200, 503]).toContain(r.status);
  });

  it("serves a public web card that hides approval-only fields", async () => {
    const html = await fetch(`${BASE}/u/friend_${uniq}`).then((r) => r.text());
    expect(html).toContain("Kenji Sato");
    expect(html).not.toContain("+81 90 0000 0000");
    const shopHtml = await fetch(`${BASE}/u/shop_${uniq}`).then((r) => r.text());
    expect(shopHtml).toContain("wa.me/919820012345");
    const vcf = await fetch(`${BASE}/u/shop_${uniq}/contact.vcf`).then((r) => r.text());
    expect(vcf).toContain("BEGIN:VCARD");
  });

  it("escapes user text in the web card", async () => {
    await shop.call("PATCH", "/api/profiles/me", { bio: "<script>alert(1)</script>" });
    const html = await fetch(`${BASE}/u/shop_${uniq}`).then((r) => r.text());
    expect(html).not.toContain("<script>alert(1)</script>");
    expect(html).toContain("&lt;script&gt;");
  });

  it("only lets a profile act for its own user", async () => {
    const r = await visitor.call("GET", "/api/connections", undefined, { "X-Profile-Id": shop.profileId });
    expect(r.status).toBe(403);
  });
});
