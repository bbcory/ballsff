/**
 * The account the app's promo videos are recorded with (App Spotlight, Dec 26, 2026). Pure facts; the work is in
 * showcase.server.ts.
 *
 * Not the App Store review login ("demo"): that password is public, so anyone could sign in and change what a video
 * shows. This account has no password anybody knows. The only way in is the render job on GitHub, which proves who it
 * is with GitHub's own signed token and gets a short session back.
 *
 * It can't earn BB Points or keep cards: its packs are rolled at the real odds from real games but never saved, so no
 * numbered card is used up.
 */
export const SHOWCASE_USER_ID = "5b0c7a5e-0000-4000-8000-bb5907700001";
export const SHOWCASE_USERNAME = "bbshowcase";
export const isShowcase = (userId: string | null | undefined) => userId === SHOWCASE_USER_ID;

export const SHOWCASE_LEAGUE = "Sunday Night League";
export const SHOWCASE_TEAM = "Fourth and Long";
/** Made up: no real member's team name ever goes in a video. */
export const SHOWCASE_NAMES = [
  "Red Zone Regulars", "Hail Mary Club", "Gridiron Goats", "Monday Miracle", "Waiver Wire Wolves", "The Audibles", "Two Point Try", "Bench Mob",
  "Deep Route Crew", "Overtime Rules", "Snap Count", "Blitz Brigade", "End Zone Union", "Pocket Presence", "Third Down Club",
] as const;

const abbr = (name: string) => name.replace(/^The /, "").split(/\s+/).map((w) => w[0]).join("").toUpperCase().slice(0, 4);
/** The sample league's teams: the account's own at `mine`, everyone else from the list in order. */
export function showcaseTeams(count: number, mine: number): Array<{ name: string; abbr: string }> {
  let k = 0;
  return Array.from({ length: count }, (_, i) => {
    const name = i === mine ? SHOWCASE_TEAM : SHOWCASE_NAMES[k] ? SHOWCASE_NAMES[k++]! : `Team ${++k}`;
    return { name, abbr: abbr(name) || `T${i + 1}` };
  });
}
