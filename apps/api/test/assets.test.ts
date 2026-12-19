/** Files of the web app: a missing built file is a real 404, never the app's HTML, so old versions can reload. */
import { describe, expect, it } from "vitest";
import { BASE } from "./helpers";

describe.skipIf(!BASE)("web app files", () => {
  it("answers 404 for a built file that no longer exists", async () => {
    const r = await fetch(`${BASE}/assets/PostNew-B6JkUGeM.js`);
    expect(r.status).toBe(404);
    expect(r.headers.get("content-type") ?? "").not.toContain("text/html");
  });
  it("serves real built files with a long cache", async () => {
    const page = await (await fetch(`${BASE}/`)).text();
    const js = page.match(/\/assets\/index-[\w-]+\.js/)?.[0];
    expect(js).toBeTruthy();
    const r = await fetch(`${BASE}${js}`);
    expect(r.status).toBe(200);
    expect(r.headers.get("cache-control")).toContain("immutable");
  });
  it("never lets the browser keep an old service worker or start page", async () => {
    for (const p of ["/sw.js", "/"]) expect((await fetch(`${BASE}${p}`)).headers.get("cache-control")).toContain("no-cache");
  });
  it("still opens app screens directly", async () => {
    const r = await fetch(`${BASE}/post/new`);
    expect(r.status).toBe(200);
    expect(r.headers.get("content-type")).toContain("text/html");
  });
});
