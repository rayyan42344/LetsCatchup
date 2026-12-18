/** A business's own card design shows in place of the coloured card; personal profiles never use one. */
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BusinessCard } from "../src/components/ui";

const base = { name: "Dune Brew", username: "dunebrew", cardColor: "ocean" as const, phone: "+971 50 000 0000" };

describe("BusinessCard with an own card design", () => {
  it("shows the uploaded image, named for screen readers, for a business", () => {
    const html = renderToStaticMarkup(createElement(BusinessCard, { profile: { ...base, kind: "business", cardImageKey: "p/abc123" } }));
    expect(html).toContain('src="/api/media/p/abc123"');
    expect(html).toContain('alt="Dune Brew business card"');
    expect(html).not.toContain("+971 50 000 0000");
  });

  it("keeps the coloured card when there is no image", () => {
    const html = renderToStaticMarkup(createElement(BusinessCard, { profile: { ...base, kind: "business" } }));
    expect(html).not.toContain("<img");
    expect(html).toContain("+971 50 000 0000");
  });

  it("ignores an image on a personal profile", () => {
    const html = renderToStaticMarkup(createElement(BusinessCard, { profile: { ...base, kind: "personal", cardImageKey: "p/abc123" } }));
    expect(html).not.toContain("/api/media/p/abc123");
  });
});
