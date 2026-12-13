import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { localCurrency } from "../src/lib/format";
import { onboardingRedirect } from "../src/lib/onboarding";

describe("setup screen", () => {
  const base = { created: false, finished: false, hasProfile: false, adding: false };
  it("shows for someone with no profile yet", () => {
    expect(onboardingRedirect(base)).toBeNull();
  });
  it("keeps the finish screen while it is showing", () => {
    expect(onboardingRedirect({ ...base, created: true, hasProfile: true, finished: true })).toBeNull();
  });
  it("goes home when you come back to it after making your first profile", () => {
    expect(onboardingRedirect({ ...base, finished: true, hasProfile: true })).toBe("/home");
    expect(onboardingRedirect({ ...base, hasProfile: true })).toBe("/home");
  });
  it("opens for one more profile only on purpose, and goes back to Me once that is done", () => {
    expect(onboardingRedirect({ ...base, hasProfile: true, adding: true })).toBeNull();
    expect(onboardingRedirect({ ...base, hasProfile: true, adding: true, finished: true })).toBe("/me");
  });
});

describe("UAE first", () => {
  it("prices start in dirhams", () => {
    expect(localCurrency()).toBe("AED");
  });
  it("examples on screen use UAE numbers", () => {
    const dir = join(__dirname, "../src/routes");
    const text = readdirSync(dir).map((f) => readFileSync(join(dir, f), "utf8")).join("\n");
    expect(text).not.toMatch(/\+91|\+44|\+55|INR/);
    expect(text).toMatch(/\+971/);
  });
});
