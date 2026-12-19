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

describe("scan hold tickets", () => {
  it("lasts half an hour and can't be forged or stretched", async () => {
    const { holdTicket, verifyHoldTicket, HOLD_MS } = await import("../src/lib/qr");
    const t0 = 2_000_000_000_000;
    const ticket = await holdTicket(SECRET, "abc", t0);
    expect(await verifyHoldTicket(SECRET, ticket, t0 + HOLD_MS - 1)).toBe("abc");
    expect(await verifyHoldTicket(SECRET, ticket, t0 + HOLD_MS + 1)).toBeNull();
    expect(await verifyHoldTicket("another-secret-another-secret-123", ticket, t0)).toBeNull();
    const [h, id, , sig] = ticket.split(".");
    const later = (t0 + 10 * HOLD_MS).toString(36);
    expect(await verifyHoldTicket(SECRET, `${h}.${id}.${later}.${sig}`, t0)).toBeNull();
  });
});
