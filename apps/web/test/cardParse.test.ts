import { describe, expect, it } from "vitest";
import { parseCard } from "../src/lib/cardParse";

describe("parseCard (F11)", () => {
  it("reads a typical English card", () => {
    const f = parseCard(`Hill Honey Co.
Ana Lima
Founder
Tel: +971 50 123 4567
ana@hillhoney.ae
www.hillhoney.ae`);
    expect(f).toEqual({ name: "Ana Lima", business: "Hill Honey Co.", phone: "+971501234567", email: "ana@hillhoney.ae", website: "www.hillhoney.ae" });
  });

  it("skips fax numbers and the job title", () => {
    const f = parseCard(`OMAR SAEED
Sales Manager
Desert Dates Trading LLC
Fax: 04 333 2222
M: 055-765-4321
omar@desertdates.com`);
    expect(f.name).toBe("OMAR SAEED");
    expect(f.business).toBe("Desert Dates Trading LLC");
    expect(f.phone).toBe("0557654321");
    expect(f.email).toBe("omar@desertdates.com");
  });

  it("reads Arabic text and Eastern Arabic digits", () => {
    const f = parseCard(`مطبخ أم أحمد
فاطمة علي
جوال: ٠٥٠ ١٢٣ ٤٥٦٧`);
    expect(f.business).toBe("مطبخ أم أحمد");
    expect(f.name).toBe("فاطمة علي");
    expect(f.phone).toBe("0501234567");
  });

  it("uses 00 as + and ignores short number noise", () => {
    const f = parseCard(`Lima Ceramics
P.O. Box 123
00 44 7700 900123`);
    expect(f.phone).toBe("+447700900123");
    expect(f.business).toBe("Lima Ceramics");
  });

  it("returns empty fields for unreadable text", () => {
    expect(parseCard("~~ ## ..")).toEqual({ name: "", business: "", phone: "", email: "", website: "" });
  });
});
