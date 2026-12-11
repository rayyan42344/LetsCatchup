import type { Env } from "../env";

/** People listed in ADMIN_EMAILS can review reports. */
export const isAdmin = (env: Env, email: string) =>
  (env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean)
    .includes(email.toLowerCase());
