/**
 * The two shared demo accounts (personal@trial.com, business@trial.com): they sign in with no code and open on a
 * ready-made profile, every normal feature works, and every other address still needs an emailed code.
 * Run against a local dev server like the other API tests. With DEMO_OFF_URL set to a second dev server started
 * with DEMO_LOGIN=off on the same local database, the off switch is checked too.
 */
import { describe, expect, it } from "vitest";
import { BASE, Client, uniq } from "./helpers";

const run = BASE ? describe : describe.skip;
const OFF = process.env.DEMO_OFF_URL;

async function demoClient(how: { email: string } | { kind: "personal" | "business" }) {
  const c = new Client();
  const r = "email" in how ? await c.call("POST", "/api/auth/request-code", how) : await c.call("POST", "/api/auth/demo", how);
  expect(r.status).toBe(200);
  expect(r.json.signedIn).toBe(true);
  expect(r.json.devCode).toBeUndefined();
  const me = await c.call("GET", "/api/auth/me");
  c.profileId = me.json.profiles[0].id;
  c.username = me.json.profiles[0].username;
  return { c, me: me.json, setCookie: r.headers.get("set-cookie") ?? "" };
}

run("Demo accounts", () => {
  it("lists both accounts while demo sign-in is on", async () => {
    const r = await new Client().call("GET", "/api/auth/demo");
    expect(r.status).toBe(200);
    expect(r.json).toEqual({
      enabled: true,
      accounts: [
        { kind: "personal", email: "personal@trial.com" },
        { kind: "business", email: "business@trial.com" },
      ],
    });
  });

  it("typing personal@trial.com signs straight in to the ready-made personal profile", async () => {
    const { me, setCookie } = await demoClient({ email: "Personal@Trial.COM" });
    expect(me.user.email).toBe("personal@trial.com");
    expect(me.user.demo).toBe(true);
    expect(me.user.sid).toBeUndefined();
    expect(me.profiles.map((p: any) => p.username)).toContain("layla.h");
    expect(me.profiles[0].kind).toBe("personal");
    // A demo sign-in lasts a day, not the usual 60.
    expect(setCookie).toMatch(/Max-Age=86400/i);
  });

  it("the business button signs in to the ready-made business with its menu, card and posts", async () => {
    const { c, me } = await demoClient({ kind: "business" });
    expect(me.user.email).toBe("business@trial.com");
    const biz = me.profiles.find((p: any) => p.username === "majlisteahouse");
    expect(biz.kind).toBe("business");
    const page = await c.call("GET", "/api/profiles/majlisteahouse");
    expect(page.status).toBe(200);
    expect(page.json.catalog.length).toBe(6);
    const posts = await c.call("GET", "/api/posts/by/majlisteahouse");
    expect(posts.json.posts.length).toBeGreaterThanOrEqual(2);
  });

  it("the personal account has saved people and a post", async () => {
    const { c } = await demoClient({ kind: "personal" });
    const saved = await c.call("GET", "/api/connections");
    expect(saved.status).toBe(200);
    expect(saved.json.entries.length).toBeGreaterThanOrEqual(5);
    expect(saved.json.entries.some((e: any) => e.paper?.name === "Omar R.")).toBe(true);
    const posts = await c.call("GET", "/api/posts/by/layla.h");
    expect(posts.json.posts.length).toBeGreaterThanOrEqual(1);
  });

  it("every other address still needs a code", async () => {
    const c = new Client();
    const email = `someone-${uniq()}@example.com`;
    const r = await c.call("POST", "/api/auth/request-code", { email });
    expect(r.status).toBe(200);
    expect(r.json.signedIn).toBeUndefined();
    expect(r.json.devCode).toMatch(/^\d{6}$/);
    expect((await c.call("GET", "/api/auth/me")).json.user).toBeNull();
    // Look-alikes are ordinary addresses.
    const look = await c.call("POST", "/api/auth/request-code", { email: "personal@trial.co" });
    expect(look.json.signedIn).toBeUndefined();
    expect((await c.call("GET", "/api/auth/me")).json.user).toBeNull();
  });

  it("no code is ever checked for a demo address", async () => {
    const c = new Client();
    const r = await c.call("POST", "/api/auth/verify", { email: "business@trial.com", code: "123456" });
    expect(r.status).toBe(400);
    expect((await c.call("GET", "/api/auth/me")).json.user).toBeNull();
  });

  it("an unknown demo kind is refused", async () => {
    const r = await new Client().call("POST", "/api/auth/demo", { kind: "admin" });
    expect(r.status).toBe(400);
  });

  it("posting, editing the card and adding a profile all work as usual", async () => {
    const { c } = await demoClient({ kind: "personal" });
    const post = await c.call("POST", "/api/posts", { text: `Trying the demo ${uniq()}`, audience: "everyone" });
    expect(post.status).toBe(201);
    const edit = await c.call("PATCH", "/api/profiles/me", { bio: "Edited by a tester" });
    expect(edit.status).toBe(200);
    expect(edit.json.profile.bio).toBe("Edited by a tester");
    const extra = await c.call("POST", "/api/profiles", { kind: "business", username: `tst_${uniq()}`, name: "Tester's Stall" });
    expect(extra.status).toBe(201);
    // A profile a visitor added can be deleted again.
    const del = await c.call("DELETE", "/api/profiles/me", undefined, { "X-Profile-Id": extra.json.profile.id });
    expect(del.status).toBe(200);
  });

  it("the shared account and its ready-made profile can't be deleted", async () => {
    const { c } = await demoClient({ kind: "business" });
    const acc = await c.call("DELETE", "/api/account");
    expect(acc.status).toBe(403);
    const prof = await c.call("DELETE", "/api/profiles/me");
    expect(prof.status).toBe(403);
    expect((await c.call("GET", "/api/auth/me")).json.profiles.some((p: any) => p.username === "majlisteahouse")).toBe(true);
  });

  it("two visitors in the same demo account are both signed in", async () => {
    const a = await demoClient({ kind: "personal" });
    const b = await demoClient({ kind: "personal" });
    expect((await a.c.call("GET", "/api/auth/me")).json.user.demo).toBe(true);
    await b.c.call("POST", "/api/auth/logout");
    expect((await a.c.call("GET", "/api/auth/me")).json.user.demo).toBe(true);
  });

  (OFF ? it : it.skip)("with DEMO_LOGIN=off: nothing is offered, demo sign-in is refused and demo sessions end", async () => {
    const { c } = await demoClient({ kind: "personal" });
    const call = (path: string, init: RequestInit = {}) =>
      fetch(OFF + path, { ...init, headers: { "Content-Type": "application/json", Cookie: c.cookie, ...(init.headers ?? {}) } });
    expect((await (await call("/api/auth/demo")).json()) as unknown).toEqual({ enabled: false, accounts: [] });
    expect((await call("/api/auth/demo", { method: "POST", body: JSON.stringify({ kind: "business" }) })).status).toBe(403);
    expect((await call("/api/auth/request-code", { method: "POST", body: JSON.stringify({ email: "business@trial.com" }) })).status).toBe(403);
    expect(((await (await call("/api/auth/me")).json()) as { user: unknown }).user).toBeNull();
    // Ordinary sign-in is untouched.
    const r = await call("/api/auth/request-code", { method: "POST", body: JSON.stringify({ email: `x-${uniq()}@example.com` }) });
    expect(r.status).toBe(200);
  });
});
