import type { Env } from "../env";
import { isDemoEmail } from "./demo";

/** Sends a plain-text email through Resend. Returns false when email is not set up or the send failed. */
export async function sendEmail(env: Env, to: string, subject: string, text: string) {
  if (!env.RESEND_API_KEY) return false;
  // The demo accounts' addresses are on a domain nobody here owns: never mail them.
  if (isDemoEmail(to)) return false;
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: env.EMAIL_FROM, to, subject, text }),
    });
    if (!res.ok) console.error(`email to ${to.replace(/^.*@/, "*@")} failed: ${res.status}`);
    return res.ok;
  } catch (e) {
    console.error("email send threw", e);
    return false;
  }
}

/** The sign-in email of the user who owns a profile. */
export const ownerEmail = (env: Env, profileId: string) =>
  env.DB.prepare("SELECT u.email FROM profiles p JOIN users u ON u.id = p.user_id WHERE p.id = ?")
    .bind(profileId)
    .first<{ email: string }>()
    .then((r) => r?.email ?? null);
