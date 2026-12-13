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
