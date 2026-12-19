/** Turns the text read off a paper business card into form fields. Pure, so it can be unit tested. */
export interface CardFields {
  name: string;
  business: string;
  phone: string;
  email: string;
  website: string;
}

const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
const URL_RE = /\b((?:https?:\/\/)?(?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|net|org|ae|in|uk|co|io|shop|store|me|info|biz|sa|qa|om|kw|bh)(?:\/[^\s]*)?)\b/i;
// Arabic-Indic and Eastern Arabic digits become 0-9 before matching numbers.
const toLatinDigits = (s: string) => s.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660)).replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x6f0));
const PHONE = /(?:\+|00)?\d[\d\s().-]{6,}\d/;
const LABEL = /^(tel|phone|mob(ile)?|cell|fax|t|m|p|e|email|e-mail|w|web|website|هاتف|جوال|موبايل|فاكس|بريد)\s*[:.]?\s*/i;
const BUSINESS_WORDS =
  /\b(llc|l\.l\.c|ltd|limited|inc|co\.?|company|trading|est\.?|establishment|group|studio|store|shop|bakery|cafe|café|kitchen|boutique|crafts?|foods?|services|solutions|enterprises?|fze|fzco|fz-llc|ceramics|pottery|designs?|arts|honey|perfumes?|oud|dates|sweets|cakes?|flowers?|florist|salon|spa|gallery|textiles?|jewell?e?ry|candles?|soaps?|tailoring|abayas?|coffee|tea|bakes)\b|مؤسسة|شركة|متجر|مطبخ|للتجارة|ذ\.م\.م/i;
const TITLE_WORDS = /\b(manager|director|founder|co-founder|owner|ceo|cto|cfo|chef|designer|engineer|consultant|sales|marketing|head|lead|partner|artist|maker)\b|مدير|مؤسس|مالك/i;

function cleanPhone(raw: string) {
  const s = raw.replace(/[^\d+]/g, "").replace(/^00/, "+");
  return s.replace(/(?!^)\+/g, "");
}

export function parseCard(text: string): CardFields {
  const out: CardFields = { name: "", business: "", phone: "", email: "", website: "" };
  const lines = toLatinDigits(text)
    .split(/\r?\n/)
    .map((l) => l.replace(/[|•·]+/g, " ").replace(/\s+/g, " ").trim())
    .filter((l) => l.length > 1);
  const rest: string[] = [];
  for (const line of lines) {
    let used = false;
    const email = line.match(EMAIL)?.[0];
    if (email && !out.email) {
      out.email = email.toLowerCase();
      used = true;
    }
    const withoutEmail = email ? line.replace(email, " ") : line;
    const url = withoutEmail.match(URL_RE)?.[1];
    if (url && !out.website && !/@/.test(url)) {
      out.website = url.replace(/^https?:\/\//i, "").replace(/\/$/, "").toLowerCase();
      used = true;
    }
    const phone = withoutEmail.replace(LABEL, "").match(PHONE)?.[0];
    if (phone && !out.phone) {
      const digits = phone.replace(/\D/g, "");
      if (digits.length >= 7 && digits.length <= 15 && !/fax|فاكس/i.test(line)) {
        out.phone = cleanPhone(phone);
        used = true;
      }
    }
    if (used || /fax|فاكس/i.test(line)) continue;
    // Lines that are mostly digits or symbols are addresses, P.O. boxes or noise.
    const letters = (line.match(/[\p{L}]/gu) ?? []).length;
    if (letters < 2 || letters / line.length < 0.5) continue;
    rest.push(line);
  }
  const business = rest.find((l) => BUSINESS_WORDS.test(l));
  if (business) out.business = business;
  // A name is a short line of 2-4 words with no business or job-title words.
  const name = rest.find((l) => l !== business && !TITLE_WORDS.test(l) && !BUSINESS_WORDS.test(l) && l.split(" ").length >= 1 && l.split(" ").length <= 4 && l.length <= 40 && !/\d/.test(l));
  if (name) out.name = name;
  if (!out.business) {
    const other = rest.find((l) => l !== name && !TITLE_WORDS.test(l) && l.length <= 50);
    if (other) out.business = other;
  }
  if (!out.business && out.website) out.business = out.website.split(".").find((p) => p !== "www") ?? "";
  return out;
}
