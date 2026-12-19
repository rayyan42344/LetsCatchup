import { describe, expect, it } from "vitest";
import { dictionaries } from "../src/lib/i18n";
import { suggestUsername, usernameFromScan } from "../src/lib/format";

describe("first start text", () => {
  it("has every English line in Arabic too, and none left empty", () => {
    const en = Object.keys(dictionaries.en).sort();
    expect(Object.keys(dictionaries.ar).sort()).toEqual(en);
    for (const k of en) expect(dictionaries.ar[k as keyof typeof dictionaries.ar].trim()).not.toBe("");
  });

  it("no longer talks about stalls or a single festival", () => {
    const all = Object.values(dictionaries.en).join(" ").toLowerCase();
    expect(all).not.toMatch(/\bstalls?\b|liwa|festival/);
  });
});

describe("scan helpers", () => {
  it("finds the username in a card link, with or without a rotating token", () => {
    expect(usernameFromScan("https://letscatchup.example/u/hill.honey?t=p.abc.1.sig")).toBe("hill.honey");
    expect(usernameFromScan("https://letscatchup.example/p/Noor_Bakes")).toBe("noor_bakes");
    expect(usernameFromScan("@sara.a")).toBe("sara.a");
    expect(usernameFromScan("https://example.com/menu")).toBeNull();
  });

  it("suggests a clean username from a name", () => {
    expect(suggestUsername("Hill Honey Co.")).toBe("hill.honey.co");
    expect(suggestUsername("  Café Noor ")).toBe("cafe.noor");
  });
});
