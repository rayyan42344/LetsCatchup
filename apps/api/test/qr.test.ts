import { describe, expect, it } from "vitest";
import { QR_WINDOW_MS, personalToken, verifyPersonalToken } from "../src/lib/qr";

const SECRET = "unit-test-secret";

describe("personal QR tokens (unit)", () => {
  it("accepts a fresh token", async () => {
    const { token } = await personalToken(SECRET, "abc", 1_000_000_000);
    expect(await verifyPersonalToken(SECRET, token, 1_000_000_000)).toBe("abc");
  });

  it("F3-03 refuses a token two windows old", async () => {
    const t = 1_000_000_000;
    const { token } = await personalToken(SECRET, "abc", t);
    expect(await verifyPersonalToken(SECRET, token, t + 2 * QR_WINDOW_MS)).toBeNull();
  });

  it("F3-04 refuses a tampered token or another secret", async () => {
    const { token } = await personalToken(SECRET, "abc", 5);
    expect(await verifyPersonalToken(SECRET, token.replace(".abc.", ".abd."), 5)).toBeNull();
    expect(await verifyPersonalToken("other", token, 5)).toBeNull();
  });
});
