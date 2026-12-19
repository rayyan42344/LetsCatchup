import { describe, expect, it } from "vitest";
import { isEditing } from "../src/lib/updates";

const doc = (active: Partial<HTMLElement> | null, textareas: string[] = []) =>
  ({ activeElement: active, querySelectorAll: () => textareas.map((value) => ({ value })) }) as unknown as Document;

describe("update reload waits while someone is typing", () => {
  it("reloads straight away on an ordinary screen", () => {
    expect(isEditing(doc({ tagName: "BODY" }), "/home")).toBe(false);
  });
  it("waits while a text box has focus", () => {
    expect(isEditing(doc({ tagName: "INPUT" }), "/home")).toBe(true);
  });
  it("waits when a text area holds unsent words", () => {
    expect(isEditing(doc({ tagName: "BODY" }, ["half a review"]), "/chats/x")).toBe(true);
  });
  it("waits on screens where a form is being filled", () => {
    for (const p of ["/post/new", "/onboarding", "/me/card", "/order/abc"]) expect(isEditing(doc(null), p)).toBe(true);
  });
});

import { isStaleVersionError, reloadForNewVersion } from "../src/lib/updates";

describe("an old version asking for replaced files", () => {
  it("recognises the errors phones show", () => {
    expect(isStaleVersionError(new TypeError("'text/html' is not a valid JavaScript MIME type for module script https://x/assets/PostNew-B6JkUGeM.js"))).toBe(true);
    expect(isStaleVersionError(new TypeError("Failed to fetch dynamically imported module: https://x/assets/a.js"))).toBe(true);
    expect(isStaleVersionError(new TypeError("Importing a module script failed."))).toBe(true);
    expect(isStaleVersionError(new Error("Cannot read properties of undefined"))).toBe(false);
  });
  it("reloads at most once a minute, so it can't loop", () => {
    const m = new Map<string, string>();
    const store = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
    expect(reloadForNewVersion(store, 1_000_000)).toBe(true);
    expect(reloadForNewVersion(store, 1_030_000)).toBe(false);
    expect(reloadForNewVersion(store, 1_070_000)).toBe(true);
  });
});
