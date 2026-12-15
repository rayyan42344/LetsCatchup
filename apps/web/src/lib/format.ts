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

/**
 * Currency for new prices. The app is built for the UAE, so prices start in AED
 * whatever language the phone is set to (an en-IN or en-US phone in Dubai still
 * sells in dirhams). Sellers can change it on each item.
 */
export const localCurrency = () => "AED";

export const money = (n?: number, currency = "AED") =>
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

/** A link someone typed, with https:// added when they left it off: "shop.ae" becomes "https://shop.ae". */
export function withScheme(v: string): string {
  const t = v.trim();
  if (!t) return "";
  return /^[a-z][a-z0-9+.-]*:\/\//i.test(t) ? t : `https://${t.replace(/^\/+/, "")}`;
}
