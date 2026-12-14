/**
 * Which tabs' data to fetch ahead of time (speed pass, Phase 8; `warmTabs` speed switch).
 * Pure rules; components/warm-screens.tsx does the fetching through each route's own loader.
 *
 * "Within reason on cell data": nothing when the phone asks to save data or the connection is
 * 2G-class, only the two most-used tabs on 3G, every bottom tab otherwise. Each tab is fetched at
 * most once per league per WARM_AGAIN_MS, never the tab already on screen, one at a time.
 */
export const FANTASY_TABS = ["/roster", "/scores", "/", "/players", "/trades"] as const;
const FANTASY_AREAS_OUT = ["live", "lab", "cards", "games", "status", "stubs", "points", "baller", "admin", "rebuild", "start", "login", "explore"];
export const WARM_AGAIN_MS = 10 * 60_000;

export interface Net { saveData?: boolean | undefined; effectiveType?: string | undefined }

/** How many tabs this connection may warm. */
export function warmBudget(net: Net | null | undefined): number {
  if (net?.saveData) return 0;
  const t = (net?.effectiveType ?? "").toLowerCase();
  if (t === "slow-2g" || t === "2g") return 0;
  if (t === "3g") return 2;
  return FANTASY_TABS.length;
}

const inFantasy = (path: string) => !FANTASY_AREAS_OUT.includes(path.split("/").filter(Boolean)[0] ?? "");
const onTab = (path: string, tab: string) => (tab === "/" ? path === "/" : path === tab || path.startsWith(`${tab}/`));

/**
 * The tabs to warm now, most-used first. `done` maps "leagueId|tab" to when it was last warmed.
 * Nothing outside the fantasy area (Live, Cards and the rest fetch their own first screen), and
 * nothing without a league.
 */
export function tabsToWarm(opts: { path: string; leagueId: string | null; net: Net | null | undefined; done: Record<string, number>; now: number }): string[] {
  if (!opts.leagueId || !inFantasy(opts.path)) return [];
  const budget = warmBudget(opts.net);
  if (!budget) return [];
  return FANTASY_TABS.filter((tab) => !onTab(opts.path, tab))
    .filter((tab) => opts.now - (opts.done[`${opts.leagueId}|${tab}`] ?? 0) > WARM_AGAIN_MS)
    .slice(0, budget);
}
