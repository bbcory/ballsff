/**
 * Keeps the last My Team screen on the device, per league, so the lineup
 * paints instantly on open and quietly refreshes behind it.
 */
import { outdatedCopy } from "./stale-copy";

const KEY = "bb.last-my-team";

export interface MyTeamSnapshot<T = unknown> {
  teamId: string;
  week: number;
  weeks: number;
  season: number;
  data: T;
  /** When the copy was saved (ms). Copies from before this field existed count as old. */
  at?: number;
}

function store(): Record<string, MyTeamSnapshot> {
  if (typeof window === "undefined") return {};
  try {
    return JSON.parse(window.localStorage.getItem(KEY) ?? "{}") as Record<string, MyTeamSnapshot>;
  } catch {
    return {};
  }
}

export function lastMyTeam<T>(leagueId: string | null): MyTeamSnapshot<T> | undefined {
  if (!leagueId) return undefined;
  const snap = store()[leagueId] as MyTeamSnapshot<T> | undefined;
  // A lineup copy the games have moved past is not shown (stale-copy.ts).
  return snap && !outdatedCopy(snap.data, snap.at) ? snap : undefined;
}

export function rememberMyTeam(leagueId: string | null, snap: MyTeamSnapshot) {
  if (!leagueId || typeof window === "undefined") return;
  try {
    window.localStorage.setItem(KEY, JSON.stringify({ ...store(), [leagueId]: { ...snap, at: Date.now() } }));
  } catch {
    /* storage full or blocked — the live fetch still fills the screen */
  }
}

/** The league the app last had open (mirrors active-league's storage). */
export function storedActiveLeagueId(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const sport = window.localStorage.getItem("bb-active-sport");
    return (sport && window.localStorage.getItem(`bb-active-league-${sport}`)) || window.localStorage.getItem("bb-active-league");
  } catch {
    return null;
  }
}
