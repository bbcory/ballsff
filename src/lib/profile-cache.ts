/**
 * The signed-in person's profile and roles, kept on the phone (Dec 14, 2026 speed pass, Phase 2,
 * `fastSignIn` speed switch).
 *
 * Why: at launch the splash used to wait for two database reads (profile, roles) before any screen
 * could show, on top of restoring the login. With this copy the app opens at once as the person
 * who was signed in, and the same two reads run in the background and replace it.
 *
 * What it may be trusted for: what to DRAW. Roles here only decide which buttons are visible; every
 * admin, commissioner and creator action is checked again on the server (has_role), so an old copy
 * can never grant anything. It is only ever used together with the saved login for the SAME
 * account id, and it is removed on sign-out.
 * Pure rules (tested); auth.tsx does the reading and writing.
 */
export const PROFILE_CACHE_KEY = "bb-profile-cache";
export const PROFILE_CACHE_MAX_AGE = 30 * 86_400_000;

export interface CachedRoles { isCommish: boolean; isSiteAdmin: boolean; isCreator: boolean; isBeta: boolean }
export interface CachedProfile<P = unknown> { id: string; at: number; profile: P; roles: CachedRoles }

export function packProfile<P>(id: string, profile: P, roles: CachedRoles, now = Date.now()): string {
  return JSON.stringify({ id, at: now, profile, roles } satisfies CachedProfile<P>);
}

/** The saved copy for this account, or null when there is none, it is someone else's, too old or damaged. */
export function unpackProfile<P extends { user_id?: unknown }>(raw: string | null, userId: string, now = Date.now()): CachedProfile<P> | null {
  if (!raw) return null;
  try {
    const c = JSON.parse(raw) as Partial<CachedProfile<P>>;
    if (!c || c.id !== userId || typeof c.at !== "number" || now - c.at > PROFILE_CACHE_MAX_AGE || now < c.at - 86_400_000) return null;
    if (!c.profile || typeof c.profile !== "object" || (c.profile as { user_id?: unknown }).user_id !== userId) return null;
    const r = c.roles as Partial<CachedRoles> | undefined;
    if (!r) return null;
    return { id: userId, at: c.at, profile: c.profile, roles: { isCommish: r.isCommish === true, isSiteAdmin: r.isSiteAdmin === true, isCreator: r.isCreator === true, isBeta: r.isBeta === true } };
  } catch {
    return null;
  }
}

/**
 * Cheap "is somebody signed in on this phone" check for route loaders, which run before the app
 * knows the session: true when a saved profile exists. Only used to decide whether asking for a
 * signed-in screen's data ahead of time is worth it; it grants nothing.
 */
export function hasSavedSignIn(): boolean {
  try { return typeof window !== "undefined" && Boolean(window.localStorage.getItem(PROFILE_CACHE_KEY)); } catch { return false; }
}
