import { hmac, safeEqual } from "./crypto";

/** Personal QR codes rotate so a screenshot stops working after a minute or two. */
export const QR_WINDOW_MS = 60_000;

export async function personalToken(secret: string, profileId: string, at = Date.now()) {
  const window = Math.floor(at / QR_WINDOW_MS);
  const sig = (await hmac(secret, `qr:${profileId}:${window}`)).slice(0, 22);
  return { token: `p.${profileId}.${window.toString(36)}.${sig}`, expiresAt: (window + 1) * QR_WINDOW_MS };
}

/** Returns the profile id when the token is valid for the current or previous window. */
export async function verifyPersonalToken(secret: string, token: string, at = Date.now()) {
  const parts = token.split(".");
  if (parts.length !== 4 || parts[0] !== "p") return null;
  const [, profileId, w36, sig] = parts as [string, string, string, string];
  const window = parseInt(w36, 36);
  const current = Math.floor(at / QR_WINDOW_MS);
  if (!Number.isFinite(window) || window > current || current - window > 1) return null;
  const expected = (await hmac(secret, `qr:${profileId}:${window}`)).slice(0, 22);
  return safeEqual(expected, sig) ? profileId : null;
}
