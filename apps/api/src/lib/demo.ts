import type { Env, SessionUser } from "../env";

/**
 * Two shared demo accounts for testers and event visitors. Typing one of these addresses signs straight in:
 * no code is made and no email is ever sent to them (trial.com is someone else's domain).
 * Switch them off with the DEMO_LOGIN variable (see DEPLOY.md).
 */
export const DEMO_ACCOUNTS = {
  personal: { email: "personal@trial.com", userId: "demo-user-personal", profileId: "demo-prof-trial-personal" },
  business: { email: "business@trial.com", userId: "demo-user-business", profileId: "demo-prof-trial-business" },
} as const;
export type DemoKind = keyof typeof DEMO_ACCOUNTS;

const DEMO_EMAILS: readonly string[] = Object.values(DEMO_ACCOUNTS).map((a) => a.email);
/** The ready-made profiles that come with the demo accounts. */
export const DEMO_PROFILE_IDS: readonly string[] = Object.values(DEMO_ACCOUNTS).map((a) => a.profileId);

export const isDemoEmail = (email: string) => DEMO_EMAILS.includes(email.trim().toLowerCase());

/** On unless DEMO_LOGIN is set to off, false, 0 or no. */
export const demoLoginOn = (env: Env) => !["off", "false", "0", "no"].includes((env.DEMO_LOGIN ?? "on").trim().toLowerCase());

/** A demo session lasts a day, so a borrowed phone doesn't stay signed in to the shared account for weeks. */
export const DEMO_SESSION_DAYS = 1;

/**
 * Many visitors share one demo account, so per-user limits are counted per sign-in instead.
 * Real accounts keep the plain key.
 */
export const limitKey = (user: SessionUser, key: string) => (user.demo && user.sid ? `${key}:${user.sid}` : key);
