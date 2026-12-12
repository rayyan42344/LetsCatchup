/** Turns what a QR or link contains into a code the API understands (a username or a rotating token). */
export function codeFromScan(text: string): string | null {
  const raw = text.trim();
  try {
    const url = new URL(raw);
    const t = url.searchParams.get("t") ?? url.searchParams.get("code");
    if (t) return t;
    const m = url.pathname.match(/^\/(?:u|p)\/([a-z0-9._]{3,30})\/?$/i);
    return m ? m[1]!.toLowerCase() : null;
  } catch {
    if (/^p\.[\w-]+\.[0-9a-z]+\.[\w-]+$/.test(raw)) return raw;
    const u = raw.replace(/^@/, "");
    return /^[a-z0-9._]{3,30}$/i.test(u) ? u.toLowerCase() : null;
  }
}

export function timeAgo(ms: number) {
  const s = Math.round((Date.now() - ms) / 1000);
  if (s < 60) return "now";
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h`;
  const d = Math.round(h / 24);
  if (d < 7) return `${d} d`;
  return new Date(ms).toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

export const dayLabel = (ms: number) =>
  new Date(ms).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

export const timeLabel = (ms: number) => new Date(ms).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });

/** Currency for new prices: from the browser's region, with a sensible default. */
export function localCurrency() {
  const region = (navigator.language.split("-")[1] ?? "").toUpperCase();
  const map: Record<string, string> = {
    IN: "INR", AE: "AED", US: "USD", GB: "GBP", SA: "SAR", PK: "PKR", BD: "BDT", NG: "NGN", KE: "KES", JP: "JPY",
    SG: "SGD", MY: "MYR", ID: "IDR", PH: "PHP", AU: "AUD", CA: "CAD", ZA: "ZAR", EG: "EGP", BR: "BRL", MX: "MXN",
    DE: "EUR", FR: "EUR", ES: "EUR", IT: "EUR", NL: "EUR",
  };
  return map[region] ?? "USD";
}

export const money = (n?: number, currency = "USD") =>
  n === undefined ? "" : new Intl.NumberFormat(undefined, { style: "currency", currency, maximumFractionDigits: 2 }).format(n);

/** wa.me wants digits only, country code included. */
export const whatsappLink = (num: string) => `https://wa.me/${num.replace(/[^\d]/g, "")}`;
export const telLink = (num: string) => `tel:${num.replace(/[^\d+]/g, "")}`;

/** A username suggestion from a name: lowercase letters, digits, dots and underscores. */
export const suggestUsername = (name: string) =>
  name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\w\s.]/g, "")
    .trim()
    .replace(/\s+/g, ".")
    .replace(/[^a-z0-9._]/g, "")
    .replace(/^[._]+|[._]+$/g, "")
    .slice(0, 24);

/** The username inside a scanned LetsCatchup link (/u/name or /p/name), if there is one. */
export function usernameFromScan(text: string): string | null {
  try {
    const m = new URL(text.trim()).pathname.match(/^\/(?:u|p)\/([a-z0-9._]{3,30})\/?$/i);
    return m ? m[1]!.toLowerCase() : null;
  } catch {
    const u = text.trim().replace(/^@/, "");
    return /^[a-z0-9._]{3,30}$/i.test(u) ? u.toLowerCase() : null;
  }
}
