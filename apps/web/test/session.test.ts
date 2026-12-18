import { describe, expect, it } from "vitest";
import { pickProfile } from "../src/lib/session";

describe("pickProfile", () => {
  const list = [{ id: "a" }, { id: "b" }];
  it("uses the chosen profile", () => expect(pickProfile(list, "b")?.id).toBe("b"));
  it("falls back to the first when the chosen one is gone or unset", () => {
    expect(pickProfile(list, "zzz")?.id).toBe("a");
    expect(pickProfile(list, null)?.id).toBe("a");
  });
  it("gives nothing when there are no profiles", () => expect(pickProfile([], "a")).toBeNull());
});
