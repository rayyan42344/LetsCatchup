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

  it("lets anyone signed in message a business, but a person only once they follow you, saved you or met you", async () => {
    const shop = await Client.make("business", "Open Shop");
    const online = await Client.make("personal", "Online Only");
    // A business is open to customers: no follow, save or scan needed.
    expect((await online.call("GET", `/api/chats/with/${shop.username}`)).json.allowed).toBe(true);
    const chatId = await startChat(online, shop);
    expect((await online.call("POST", `/api/chats/${chatId}/messages`, { text: "Do you deliver?" })).status).toBe(201);

    // The business can't write first to a stranger, or to someone it only follows.
    const person = await Client.make("personal", "Some Person");
    expect((await shop.call("POST", "/api/chats", { to: person.username })).status).toBe(403);
    await shop.call("POST", `/api/follows/${person.username}`);
    const no = await shop.call("POST", "/api/chats", { to: person.username });
    expect(no.status).toBe(403);
    expect(no.json.error).toMatch(/once they follow you/);
    // Once the person follows the business back, the business may message them.
    expect((await person.call("POST", `/api/follows/${shop.username}`)).status).toBeLessThan(300);
    expect((await shop.call("GET", `/api/chats/with/${person.username}`)).json.allowed).toBe(true);
    await startChat(shop, person);
  });

  it("lets two people chat once one of them has shown they want contact", async () => {
    const a = await Client.make("personal", "Person A");
    const b = await Client.make("personal", "Person B");
    expect((await b.call("POST", "/api/chats", { to: a.username })).status).toBe(403);
    // B following A on their own isn't enough for B to write to A...
    await b.call("POST", `/api/follows/${a.username}`);
    expect((await b.call("POST", "/api/chats", { to: a.username })).status).toBe(403);
    // ...but it lets A write to B, because B chose to follow A.
    expect((await a.call("GET", `/api/chats/with/${b.username}`)).json.allowed).toBe(true);
    const chatId = await startChat(a, b);
    expect((await b.call("POST", `/api/chats/${chatId}/messages`, { text: "Hi!" })).status).toBe(201);

    // Saving someone's card: once they accept, either side can write.
    const c = await Client.make("personal", "Person C");
    const d = await Client.make("personal", "Person D");
    await c.call("POST", "/api/connections", { code: d.username, via: "search", shareBack: false });
    // C is waiting for D's yes, so C can't write yet; D can, because C asked for D's card.
    expect((await c.call("POST", "/api/chats", { to: d.username })).status).toBe(403);
    expect((await d.call("GET", `/api/chats/with/${c.username}`)).json.allowed).toBe(true);
    const req = (await d.call("GET", "/api/connections/requests")).json.requests[0];
    expect((await d.call("POST", `/api/connections/requests/${req.id}/accept`)).status).toBe(200);
    expect((await c.call("GET", `/api/chats/with/${d.username}`)).json.allowed).toBe(true);

    expect((await a.call("POST", "/api/chats", { to: a.username })).status).toBe(403);
  });

  it("lists everyone you can message, with why, for the new-chat button", async () => {
    const me = await Client.make("personal", "Picker");
    const shop = await Client.make("business", "Followed Shop");
    const fan = await Client.make("personal", "A Fan");
    const idol = await Client.make("personal", "Someone I Follow");
    const blockedShop = await Client.make("business", "Blocked Shop Two");
    await me.call("POST", `/api/follows/${shop.username}`);
    await fan.call("POST", `/api/follows/${me.username}`);
    await me.call("POST", `/api/follows/${idol.username}`);
    await me.call("POST", `/api/follows/${blockedShop.username}`);
    await blockedShop.call("POST", `/api/blocks/${me.username}`);

    const contacts = (await me.call("GET", "/api/chats/contacts")).json.contacts as any[];
    const by = new Map(contacts.map((c) => [c.profile.username, c]));
    expect(by.get(shop.username)?.reasons).toEqual(["following"]);
    expect(by.get(fan.username)?.reasons).toEqual(["follower"]);
    // Following a person on your own doesn't let you write to them, so they aren't offered.
    expect(by.has(idol.username)).toBe(false);
    expect(by.has(blockedShop.username)).toBe(false);
    expect(by.has(me.username)).toBe(false);

    const chatId = await startChat(me, shop);
    const again = (await me.call("GET", "/api/chats/contacts")).json.contacts as any[];
    expect(again.find((c) => c.profile.username === shop.username).chatId).toBe(chatId);
  });

  it("shows who met you in person, for any profile, and keeps the business list the same", async () => {
    const shop = await Client.make("home", "Met Shop");
    const visitor = await Client.make("personal", "Scanner");
    await scan(visitor, shop);
    const met = (await shop.call("GET", "/api/chats/met")).json.savers;
    expect(met.map((s: any) => s.profile.username)).toEqual([visitor.username]);
    expect((await shop.call("GET", "/api/chats/savers")).json.savers).toEqual(met);
    // The list matches the "met in person" number on the profile.
    expect((await shop.call("GET", `/api/profiles/${shop.username}`)).json.profile.stats.metInPerson).toBe(1);
    // A personal profile gets the list too (empty until someone scans their QR).
    const r = await visitor.call("GET", "/api/chats/met");
    expect(r.status).toBe(200);
    expect(r.json.savers).toEqual([]);
  });

  it("marks chats with sample pages, which nobody reads", async () => {
    const visitor = await Client.make("personal", "Sample Visitor");
    const r = await visitor.call("POST", "/api/chats", { to: "loomandlantern" });
    if (r.status === 404) return; // the sample content isn't in this database
    expect(r.status).toBe(201);
    expect(r.json.chat.sample).toBe(true);
    expect(r.json.chat.met).toBe(false);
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
    // The demo business also can't write first to a real person who follows it.
    const follower = await Client.make("personal", "Real Follower");
    await follower.call("POST", `/api/follows/${demo.username}`);
    expect((await demo.call("POST", "/api/chats", { to: follower.username })).status).toBe(403);
    expect((await demo.call("GET", "/api/chats/contacts")).json.contacts.map((c: any) => c.profile.username)).not.toContain(follower.username);
  });
});
