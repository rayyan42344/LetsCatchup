/**
 * Where the setup screen should send someone instead of showing step 1.
 * Setup is only for a first profile, or for one more profile when opened on purpose
 * from "Add a profile". Coming back to it through history after finishing goes home.
 */
export function onboardingRedirect(s: { created: boolean; finished: boolean; hasProfile: boolean; adding: boolean }): string | null {
  if (s.created) return null; // still on the "Your card is ready" screen
  if (s.finished || (s.hasProfile && !s.adding)) return s.adding ? "/me" : "/home";
  return null;
}
