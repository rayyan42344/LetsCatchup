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

/** How long a scan made before signing in stays good: long enough to get and type the email code. */
export const HOLD_MS = 30 * 60_000;

/**
 * Someone scanned a rotating personal QR but isn't signed in yet. The live token proves they were
 * in front of the card; this ticket keeps that proof while they sign in, without making the QR
 * itself last longer.
 */
export async function holdTicket(secret: string, profileId: string, at = Date.now()) {
  const exp = (at + HOLD_MS).toString(36);
  const sig = (await hmac(secret, `hold:${profileId}:${exp}`)).slice(0, 22);
  return `h.${profileId}.${exp}.${sig}`;
}

export async function verifyHoldTicket(secret: string, ticket: string, at = Date.now()) {
  const parts = ticket.split(".");
  if (parts.length !== 4 || parts[0] !== "h") return null;
  const [, profileId, exp36, sig] = parts as [string, string, string, string];
  const exp = parseInt(exp36, 36);
  if (!Number.isFinite(exp) || exp < at || exp - at > HOLD_MS) return null;
  const expected = (await hmac(secret, `hold:${profileId}:${exp36}`)).slice(0, 22);
  return safeEqual(expected, sig) ? profileId : null;
}
