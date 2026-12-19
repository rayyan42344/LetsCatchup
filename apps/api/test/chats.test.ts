/**
 * Private chats between a business and the people it met in person (one of them scanned the other's QR).
 * Run against a local dev server like the other API tests.
 */
import { describe, expect, it } from "vitest";
import { BASE, Client } from "./helpers";

const run = BASE ? describe : describe.skip;

/** The visitor scans the business's QR at its stall, without sharing their own card back. */
async function scan(visitor: Client, business: Client) {
  const r = await visitor.call("POST", "/api/connections", { code: business.username, via: "qr", shareBack: false });
  expect([200, 201]).toContain(r.status);
}

async function startChat(from: Client, to: Client) {
  const r = await from.call("POST", "/api/chats", { to: to.username });
  expect(r.status).toBe(201);
  return r.json.chat.id as string;
}

run("Chats", () => {
  it("lets a business see who scanned its QR, with only their public details, and message them", async () => {
    const shop = await Client.make("business", "Dates Stall");
    const visitor = await Client.make("personal", "Visitor V", { phone: "+971500000001", bio: "Here for the dates" });

    expect((await shop.call("GET", "/api/chats/savers")).json.savers).toEqual([]);
    expect((await shop.call("POST", "/api/chats", { to: visitor.username })).status).toBe(403);

    await scan(visitor, shop);
    const savers = (await shop.call("GET", "/api/chats/savers")).json.savers;
    expect(savers).toHaveLength(1);
    expect(savers[0].profile.username).toBe(visitor.username);
    expect(savers[0].profile.bio).toBe("Here for the dates");
    // A personal phone number is "approval" by default, so a scan alone never hands it to the seller.
    expect(savers[0].profile.contact.phone).toBeUndefined();
    expect(savers[0].chatId).toBeUndefined();

    const can = await shop.call("GET", `/api/chats/with/${visitor.username}`);
    expect(can.json.allowed).toBe(true);

    const chatId = await startChat(shop, visitor);
    // Starting twice opens the same chat.
    const again = await shop.call("POST", "/api/chats", { to: visitor.username });
    expect(again.status).toBe(200);
    expect(again.json.chat.id).toBe(chatId);
    expect((await shop.call("GET", "/api/chats/savers")).json.savers[0].chatId).toBe(chatId);

    // An empty chat isn't listed and tells no one.
    expect((await visitor.call("GET", "/api/chats")).json.chats).toEqual([]);

    const sent = await shop.call("POST", `/api/chats/${chatId}/messages`, { text: "Thanks for visiting! 10% off dates this week." });
    expect(sent.status).toBe(201);
    expect(sent.json.message.fromMe).toBe(true);

    expect((await visitor.call("GET", "/api/chats/unread")).json.unread).toBe(1);
    const list = (await visitor.call("GET", "/api/chats")).json.chats;
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ id: chatId, unread: true, lastFromMe: false, lastText: "Thanks for visiting! 10% off dates this week." });
    expect(list[0].other.username).toBe(shop.username);

    const activity = (await visitor.call("GET", "/api/activity")).json.items;
    expect(activity.some((a: any) => a.kind === "chat_message" && a.refId === chatId)).toBe(true);

    const open = await visitor.call("GET", `/api/chats/${chatId}`);
    expect(open.status).toBe(200);
    expect(open.json.chat.messages).toHaveLength(1);
    expect(open.json.chat.messages[0].fromMe).toBe(false);
    expect(open.json.chat.place).toBeUndefined();
    expect(typeof open.json.chat.metAt).toBe("number");
    expect((await visitor.call("GET", "/api/chats/unread")).json.unread).toBe(0);

    // The customer can answer, and can also find the chat from the business's page.
    expect((await visitor.call("GET", `/api/chats/with/${shop.username}`)).json).toMatchObject({ allowed: true, chatId });
    expect((await visitor.call("POST", `/api/chats/${chatId}/messages`, { text: "Do you deliver to Madinat Zayed?" })).status).toBe(201);
    const shopView = (await shop.call("GET", `/api/chats/${chatId}`)).json.chat;
    expect(shopView.messages.map((m: any) => m.fromMe)).toEqual([true, false]);
    expect(shopView.sendsLeft).toBeUndefined();
  });

  it("lets the customer start the chat too, with a business they scanned", async () => {
    const shop = await Client.make("home", "Henna Home");
    const visitor = await Client.make("personal", "Visitor W");
    expect((await visitor.call("GET", `/api/chats/with/${shop.username}`)).json.allowed).toBe(false);
    await scan(visitor, shop);
    const chatId = await startChat(visitor, shop);
    expect((await visitor.call("POST", `/api/chats/${chatId}/messages`, { text: "Are you free on Friday?" })).status).toBe(201);
    expect((await shop.call("GET", "/api/chats/unread")).json.unread).toBe(1);
  });

  it("caps the starter at a few messages until the other side replies", async () => {
    const shop = await Client.make("business", "Chatty Shop");
    const visitor = await Client.make("personal", "Quiet Visitor");
    await scan(visitor, shop);
    const chatId = await startChat(shop, visitor);
    for (let i = 0; i < 3; i++) expect((await shop.call("POST", `/api/chats/${chatId}/messages`, { text: `Offer ${i}` })).status).toBe(201);
    expect((await shop.call("GET", `/api/chats/${chatId}`)).json.chat.sendsLeft).toBe(0);
    expect((await shop.call("POST", `/api/chats/${chatId}/messages`, { text: "One more" })).status).toBe(429);
    expect((await visitor.call("POST", `/api/chats/${chatId}/messages`, { text: "Thanks!" })).status).toBe(201);
    expect((await shop.call("POST", `/api/chats/${chatId}/messages`, { text: "You're welcome" })).status).toBe(201);
  });

  it("keeps chats private to their two sides", async () => {
    const shop = await Client.make("business", "Private Shop");
    const visitor = await Client.make("personal", "Visitor P");
    const stranger = await Client.make("personal", "Stranger");
    await scan(visitor, shop);
    const chatId = await startChat(shop, visitor);
    await shop.call("POST", `/api/chats/${chatId}/messages`, { text: "Hello" });
    expect((await stranger.call("GET", `/api/chats/${chatId}`)).status).toBe(404);
    expect((await stranger.call("POST", `/api/chats/${chatId}/messages`, { text: "Hi" })).status).toBe(404);
    expect((await new Client().call("GET", "/api/chats")).status).toBe(401);
  });

  it("refuses chats without an in-person scan, between two people, and from a personal profile's saver list", async () => {
    const shop = await Client.make("business", "Search Shop");
    const online = await Client.make("personal", "Online Only");
    const r = await online.call("POST", "/api/connections", { code: shop.username, via: "search" });
    expect([200, 201]).toContain(r.status);
    expect((await shop.call("GET", "/api/chats/savers")).json.savers).toEqual([]);
    expect((await shop.call("POST", "/api/chats", { to: online.username })).status).toBe(403);
    expect((await online.call("POST", "/api/chats", { to: shop.username })).status).toBe(403);

    const a = await Client.make("personal", "Person A", { autoAccept: true });
    const b = await Client.make("personal", "Person B");
    expect((await b.call("POST", "/api/chats", { to: a.username })).status).toBe(403);
    expect((await a.call("GET", "/api/chats/savers")).status).toBe(403);
    expect((await a.call("POST", "/api/chats", { to: a.username })).status).toBe(403);
  });

  it("stops the chat when either side blocks the other", async () => {
    const shop = await Client.make("business", "Blocked Shop");
    const visitor = await Client.make("personal", "Blocker");
    await scan(visitor, shop);
    const chatId = await startChat(shop, visitor);
    await shop.call("POST", `/api/chats/${chatId}/messages`, { text: "Hi again" });
    expect((await visitor.call("POST", `/api/blocks/${shop.username}`)).status).toBe(200);

    expect((await shop.call("POST", `/api/chats/${chatId}/messages`, { text: "Hello?" })).status).toBe(403);
    expect((await shop.call("GET", "/api/chats/savers")).json.savers).toEqual([]);
    expect((await shop.call("GET", "/api/chats")).json.chats).toEqual([]);
    expect((await visitor.call("GET", "/api/chats")).json.chats).toEqual([]);
    expect((await visitor.call("GET", "/api/chats/unread")).json.unread).toBe(0);
    expect((await shop.call("GET", `/api/chats/with/${visitor.username}`)).json.allowed).toBe(false);
    expect((await shop.call("GET", `/api/chats/${chatId}`)).json.chat.blocked).toBe(true);
  });

  it("refuses empty messages and includes chats in the data export", async () => {
    const shop = await Client.make("business", "Export Shop");
    const visitor = await Client.make("personal", "Exporter");
    await scan(visitor, shop);
    const chatId = await startChat(shop, visitor);
    expect((await shop.call("POST", `/api/chats/${chatId}/messages`, { text: "   " })).status).toBe(400);
    await shop.call("POST", `/api/chats/${chatId}/messages`, { text: "Saved in your export" });
    const data = (await visitor.call("GET", "/api/account/export")).json;
    expect(data.chats.map((c: any) => c.id)).toContain(chatId);
    expect(data.chatMessages.map((m: any) => m.text)).toContain("Saved in your export");
  });

  it("keeps the shared demo business from starting chats with real people, who can still message it", async () => {
    const demo = new Client();
    expect((await demo.call("POST", "/api/auth/demo", { kind: "business" })).status).toBe(200);
    const me = await demo.call("GET", "/api/auth/me");
    demo.profileId = me.json.profiles[0].id;
    demo.username = me.json.profiles[0].username;
    const real = await Client.make("personal", "Real Visitor");
    await scan(real, demo);
    expect((await demo.call("GET", "/api/chats/savers")).json.savers.map((s: any) => s.profile.username)).toContain(real.username);
    const r = await demo.call("POST", "/api/chats", { to: real.username });
    expect(r.status).toBe(403);
    expect(r.json.error).toMatch(/demo/i);
    expect((await real.call("POST", "/api/chats", { to: demo.username })).status).toBe(201);
  });
});
