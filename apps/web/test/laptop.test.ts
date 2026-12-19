import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { cardEditorExit, LAPTOP_WIDTH, pickLaptopWidth } from "../src/lib/layout";

describe("Card design Back", () => {
  it("steps back when opened from your profile", () => {
    expect(cardEditorExit({ from: "me" })).toBe("back");
  });
  it("goes to your profile from anywhere else, or with no history", () => {
    expect(cardEditorExit(null)).toBe("/me");
    expect(cardEditorExit(undefined)).toBe("/me");
    expect(cardEditorExit({ from: "home" })).toBe("/me");
    expect(cardEditorExit("me")).toBe("/me");
  });
});

describe("laptop widths", () => {
  it("are normal pages unless a route asks for more", () => {
    expect(pickLaptopWidth([])).toBe(LAPTOP_WIDTH.page);
    expect(pickLaptopWidth([undefined, { width: "nope" }])).toBe(LAPTOP_WIDTH.page);
    expect(pickLaptopWidth([undefined, { width: "wide" }])).toBe(LAPTOP_WIDTH.wide);
    expect(pickLaptopWidth([{ width: "wide" }, { width: "profile" }])).toBe(LAPTOP_WIDTH.profile);
  });
  it("only ever apply from laptop width, so phones keep their layout", () => {
    for (const c of Object.values(LAPTOP_WIDTH)) expect(c.startsWith("lg:")).toBe(true);
  });
});

describe("phone layout stays as it was", () => {
  const src = (f: string) => readFileSync(join(__dirname, "../src", f), "utf8");
  it("keeps the bottom tabs on phones and hides them only on a laptop", () => {
    expect(src("components/AppShell.tsx")).toMatch(/aria-label="Main" className="safe-bottom fixed inset-x-0 bottom-0 z-30 mx-auto max-w-\[480px\][^"]* lg:hidden"/);
  });
  it("mounts the side menu only on a laptop-wide window", () => {
    const nav = src("components/DesktopNav.tsx");
    expect(nav).toContain("return wide ? <SideMenu /> : null;");
    expect(nav).toContain("hidden w-[244px]");
  });
});
