/**
 * Keeps cached screens from bleeding between leagues. The app shows the last
 * screen's data while the next one loads; that must never carry one league's
 * data (trades, rosters, awards…) into another league.
 */
import { SPORT_KEYS } from "./sports-config";

let currentLeagueId: string | null = null;
let currentSport: string | null = null;
const knownLeagueIds = new Set<string>();
// Every sport the app covers (was only five, so women's college hoops, soccer etc. slipped through).
const KNOWN_SPORTS = new Set<string>(SPORT_KEYS);
/** Fantasy caches: scoped by the league on screen. Everything else sport-keyed is a public screen. */
const FANTASY_PREFIXES = new Set(["engine", "lab"]);
/** Public keys whose only change is paging (load more), safe to keep within the same sport. */
const PAGED_PREFIXES = new Set(["news"]);

export function setScopeLeague(id: string | null, all: string[] = []) {
  currentLeagueId = id;
  for (const l of all) knownLeagueIds.add(l);
  if (id) knownLeagueIds.add(id);
}

/** Sport of the league on screen now — sport-keyed caches must not bleed across sports either. */
export function setScopeSport(sport: string | null) {
  currentSport = sport;
}

function keySports(key: readonly unknown[]): string[] {
  const out: string[] = [];
  const walk = (v: unknown) => {
    if (typeof v === "string") {
      if (KNOWN_SPORTS.has(v)) out.push(v);
    } else if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === "object") Object.values(v).forEach(walk);
  };
  walk(key);
  return out;
}

function keyLeagues(key: readonly unknown[]): string[] {
  const out: string[] = [];
  const walk = (v: unknown) => {
    if (typeof v === "string") {
      if (knownLeagueIds.has(v)) out.push(v);
    } else if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === "object") Object.values(v).forEach(walk);
  };
  walk(key);
  return out;
}

/** Placeholder that keeps the previous screen only if it belongs to the league on screen now. */
export function sameLeaguePlaceholder<T>(prev: T | undefined, prevQuery?: { queryKey: readonly unknown[] }) {
  if (prev === undefined || !prevQuery) return prev;
  const sports = keySports(prevQuery.queryKey);
  const head = String(prevQuery.queryKey[0] ?? "");
  // Public sport screens (scores, game days, standings, players, teams) switch sport, date and
  // team through the URL, which this scope can't see — keeping the last one put NFL games on
  // the women's college basketball tab. They show their own loading state instead.
  if (sports.length > 0 && !FANTASY_PREFIXES.has(head) && !PAGED_PREFIXES.has(head)) return undefined;
  if (currentSport && sports.length > 0 && !sports.includes(currentSport)) return undefined;
  const leagues = keyLeagues(prevQuery.queryKey);
  if (leagues.length === 0) return prev;
  return leagues.every((l) => l === currentLeagueId) ? prev : undefined;
}
