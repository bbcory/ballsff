/**
 * Back and section memory (Nov 21, 2026 rework). One browser history, but the app behaves
 * as if every section kept its own trail:
 *
 *  - Back (swipe or arrow) goes UP within the section you're in: it skips screens from other
 *    sections, repeats of the same kind of page (player → player → player) and tab/filter
 *    changes (same path, different search). When the section's trail runs out it goes to the
 *    section's home; from a section home it returns to wherever you were before.
 *  - Every section and bottom tab remembers the last screen you had open there (`spotFor`),
 *    with its tab/filter (the URL) and scroll position (`scrollKey`), until the app has been
 *    away for AWAY_RESET_MS.
 *  - "Global" screens reachable from anywhere (Big Baller, BB Points, Shop, profile, chat…)
 *    belong to no section: back from them returns to the screen you opened them from.
 */

export type Section = "fantasy" | "scores" | "cards" | "games" | "lab" | "status" | "stubs" | "predict" | "rebuild";

export const SECTION_HOME: Record<Section, string> = {
  fantasy: "/", scores: "/live", cards: "/cards", games: "/games", lab: "/lab", status: "/status", stubs: "/stubs", predict: "/predict", rebuild: "/rebuild",
};

const SECTION_PREFIX: Array<[RegExp, Section]> = [
  [/^\/(live|brackets|real-mock|draft-night|awards-night|mock-draft-monthly|prospects|picks)(\/|$)/, "scores"],
  [/^\/cards(\/|$)/, "cards"],
  [/^\/games(\/|$)/, "games"],
  // Rebuild (Franchise and Gameday) is a section of its own (Dec 22, 2026).
  [/^\/rebuild(\/|$)/, "rebuild"],
  [/^\/lab(\/|$)/, "lab"],
  [/^\/status(\/|$)/, "status"],
  [/^\/stubs(\/|$)/, "stubs"],
  [/^\/predict(\/|$)/, "predict"],
];
/** Screens you can open from any section; they are nobody's "spot". */
const GLOBAL = /^\/(prospects|baller|points|shop|login|unlock|start|privacy|terms|support|feedback|ask|explore|stream|wrapped|admin\/creator|settings|profile[a-z-]*|safety|whats-new|chat|friends|people|badges|trophy-room|join|leagues|open-leagues|league)(\/|$)/;
/** Live rooms are never a remembered spot: coming back to a section must not drop you into one. */
const NO_SPOT = /^\/(draft|mock-room|live-draft|rebuild\/online)(\/|$)/;

export function sectionOf(pathname: string): Section | null {
  for (const [re, s] of SECTION_PREFIX) if (re.test(pathname)) return s;
  if (GLOBAL.test(pathname)) return null;
  return "fantasy";
}

type LocLike = { pathname: string; state: unknown; href?: string | undefined; searchStr?: string | undefined };
type RouterLike = {
  state: { location: LocLike };
  history: { go: (n: number) => void; back: () => void; canGoBack: () => boolean; push?: (path: string, state?: any) => void };
  subscribe: (event: "onResolved", cb: () => void) => () => void;
};

/** Segments that look like IDs (long numbers, UUIDs, opaque slugs). */
const IDISH = /^(?:\d{3,}|[0-9a-f]{8}-[0-9a-f-]{27,}|[A-Za-z0-9_-]{10,})$/;

export function routePattern(pathname: string): string {
  return pathname
    .split("/")
    .map((s) => (IDISH.test(s) ? "*" : s))
    .join("/");
}

/** The key a screen's scroll position is saved under (also used by router.tsx). */
export function scrollKeyOf(loc: { state: unknown; href?: string | undefined; pathname: string }): string {
  const s = (loc.state ?? {}) as { __bbScroll?: string; __TSR_key?: string; key?: string };
  return s.__bbScroll ?? s.__TSR_key ?? s.key ?? loc.href ?? loc.pathname;
}

interface Entry { pattern: string; section: Section | null }
export interface Spot { path: string; href: string; scrollKey: string; at: number }

const STORE = "bb-nav:v1";
export const AWAY_RESET_MS = 4 * 3600_000;
const MAX_SPOTS = 40;

/** stack[i] = the screen at history index i. */
let stack: Array<Entry | undefined> = [];
/** Most recent first, one per path. */
let spots: Spot[] = [];
let lastActive = 0;
let wired = false;

function save() {
  try {
    sessionStorage.setItem(STORE, JSON.stringify({ stack: stack.slice(-80), base: Math.max(0, stack.length - 80), spots, lastActive }));
  } catch { /* private mode / server: memory only */ }
}
function load() {
  try {
    const raw = sessionStorage.getItem(STORE);
    if (!raw) return;
    const d = JSON.parse(raw) as { stack?: Array<Entry | null>; base?: number; spots?: Spot[]; lastActive?: number };
    const base = Number(d.base) || 0;
    stack = [...new Array<Entry | undefined>(base).fill(undefined), ...(d.stack ?? []).map((e) => e ?? undefined)];
    spots = Array.isArray(d.spots) ? d.spots : [];
    lastActive = Number(d.lastActive) || 0;
  } catch { /* start fresh */ }
}

/** Test-only: clear everything so each test starts fresh. */
export function __resetNavHistoryForTests() {
  stack = [];
  spots = [];
  lastActive = 0;
  wired = false;
}

export function trackNavigation(router: RouterLike, now: () => number = Date.now) {
  if (wired) return;
  wired = true;
  load();
  const record = () => {
    const loc = router.state.location;
    const idx = (loc.state as { __TSR_index?: number }).__TSR_index ?? 0;
    const t = now();
    // Away for hours: sections open at their homes again.
    if (lastActive && t - lastActive > AWAY_RESET_MS) spots = [];
    lastActive = t;
    if (idx < stack.length) stack = stack.slice(0, idx);
    const section = sectionOf(loc.pathname);
    stack[idx] = { pattern: routePattern(loc.pathname), section };
    if (!NO_SPOT.test(loc.pathname)) {
      const href = loc.href ?? loc.pathname + (loc.searchStr ?? "");
      spots = [{ path: loc.pathname, href, scrollKey: scrollKeyOf(loc), at: t }, ...spots.filter((s) => s.path !== loc.pathname)].slice(0, MAX_SPOTS);
    }
    save();
  };
  record();
  router.subscribe("onResolved", record);
  if (typeof document !== "undefined") {
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") { lastActive = now(); save(); }
      else if (lastActive && now() - lastActive > AWAY_RESET_MS) { spots = []; save(); }
    });
  }
}

/**
 * The screen to return to for an area (a section or a bottom tab), or null when you are
 * already in that area (the tap then goes to the area's home/top) or nothing is remembered.
 */
export function spotFor(currentPath: string, inArea: (path: string) => boolean, now: number = Date.now()): Spot | null {
  if (inArea(currentPath)) return null;
  if (lastActive && now - lastActive > AWAY_RESET_MS) return null;
  return spots.find((s) => inArea(s.path)) ?? null;
}

/**
 * Go back/up. Inside a section: the previous different screen of the same section, else the
 * section home. From a section home or a global screen: the previous different screen of any
 * kind. `fallback` runs when history has nowhere to go (default: the section's home).
 */
export function smartBack(router: RouterLike, fallback?: () => void) {
  const loc = router.state.location;
  const idx = (loc.state as { __TSR_index?: number }).__TSR_index ?? 0;
  const pattern = stack[idx]?.pattern ?? routePattern(loc.pathname);
  const section = sectionOf(loc.pathname);
  const home = section ? SECTION_HOME[section] : "/";
  const atHome = loc.pathname === home;
  const toHome = () => {
    if (fallback) return fallback();
    if (!atHome) router.history.push?.(home);
  };
  if (idx <= 0 || !router.history.canGoBack()) return toHome();

  const walk = (sameSection: boolean): number | null => {
    for (let j = idx - 1; j >= 0; j--) {
      const e = stack[j];
      if (!e) return j; // unknown (older than we tracked): plain step back
      if (e.pattern === pattern) continue;
      if (sameSection && e.section !== section) continue;
      return j;
    }
    return null;
  };

  if (section && !atHome) {
    const j = walk(true);
    if (j != null) return router.history.go(j - idx);
    return toHome();
  }
  const j = walk(false);
  if (j != null) return router.history.go(j - idx);
  toHome();
}
