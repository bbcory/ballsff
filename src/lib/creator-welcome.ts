/** Cosmetic onboarding only; never use device storage to authorize access. */
export function creatorWelcomeKey(userId: string) {
  return `bb-creator-welcome-v1:${userId}`;
}
export function shouldWelcomeCreator(allowed: boolean, seen: string | null) {
  return allowed && seen !== "seen";
}