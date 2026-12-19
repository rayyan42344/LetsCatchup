import { describe, expect, it } from "vitest";
import { feelingResult, momentSchema, newRequestSchema, postSchema, requestMessageSchema, usernameSchema } from "../src";

describe("feeling maths", () => {
  it("hides the result under 3 ratings", () => {
    expect(feelingResult([90, 10])).toEqual({ count: 2, goodShare: null });
  });
  it("counts 60 and above as felt good", () => {
    expect(feelingResult([60, 59, 100])).toEqual({ count: 3, goodShare: 67 });
    expect(feelingResult([0, 0, 0, 0])).toEqual({ count: 4, goodShare: 0 });
  });
});

describe("input checks", () => {
  it("usernames", () => {
    expect(usernameSchema.parse("  Date_Farm ")).toBe("date_farm");
    expect(usernameSchema.safeParse("_bad").success).toBe(false);
  });
  it("moments default to private", () => {
    expect(momentSchema.parse({ connectionId: "x", text: "hi" }).visibility).toBe("private");
    expect(momentSchema.safeParse({ connectionId: "x", visibility: "friends" }).success).toBe(false);
  });
  it("posts need something to show", () => {
    expect(postSchema.safeParse({ audience: "met" }).success).toBe(false);
    // The server picks the audience when none is given: private for a person, everyone for a business.
    expect(postSchema.parse({ text: "hello" }).audience).toBeUndefined();
    expect(postSchema.parse({ text: "hi", tag: "@Karak.Corner" }).tag).toBe("karak.corner");
    expect(postSchema.safeParse({ text: "hi", tag: "not a name" }).success).toBe(false);
  });
  it("partner requests need a note; orders default sensibly", () => {
    expect(newRequestSchema.safeParse({ kind: "partner", to: "x", partnerKind: "stock", note: " " }).success).toBe(false);
    const o = newRequestSchema.parse({ kind: "order", to: "Shop", item: "Dates" });
    expect(o).toMatchObject({ to: "shop", quantity: 1, delivery: "collect", mode: "same" });
  });
  it("payment links must be https", () => {
    expect(requestMessageSchema.safeParse({ paymentLink: "http://pay.example.com" }).success).toBe(false);
    expect(requestMessageSchema.safeParse({ paymentLink: "https://pay.example.com/a" }).success).toBe(true);
  });
});
