/**
 * Remembers on this phone whether a league's Trades tab was last showing as Scouting, so the
 * tab can say the right thing the instant the app opens instead of flashing "Trades" while
 * the server is asked (Cory, Dec 8, 2026). The server's answer always replaces it.
 */
const key = (leagueId: string) => `bb-hub-on:${leagueId}`;

export function rememberedHub(leagueId: string | null | undefined): boolean | null {
  if (!leagueId || typeof window === "undefined") return null;
  try { const v = window.localStorage.getItem(key(leagueId)); return v === "1" ? true : v === "0" ? false : null; } catch { return null; }
}
export function rememberHub(leagueId: string | null | undefined, scouting: boolean) {
  if (!leagueId || typeof window === "undefined") return;
  try { window.localStorage.setItem(key(leagueId), scouting ? "1" : "0"); } catch { /* storage unavailable */ }
}
