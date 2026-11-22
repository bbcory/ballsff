/**
 * Keeps the last My Team screen on the device, per league, so the lineup
 * paints instantly on open and quietly refreshes behind it.
 */
const KEY = "bb.last-my-team";

export interface MyTeamSnapshot<T = unknown> {
  teamId: string;
  week: number;
  weeks: number;
  season: number;
  data: T;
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
  return store()[leagueId] as MyTeamSnapshot<T> | undefined;
}

/**
 * Your team in a league as last saved on this device (from My Team and the
 * home matchup). Screens use it until the league info loads, so your side
 * never starts on the wrong side and flips.
 */
export function savedMyTeamId(leagueId: string | null): string | null {
  if (!leagueId || typeof window === "undefined") return null;
  const snap = store()[leagueId];
  if (snap?.teamId) return snap.teamId;
  try {
    const all = JSON.parse(window.localStorage.getItem("bb.last-matchups") ?? "{}") as Record<string, { data?: { myTeamId?: unknown } }>;
    const mine = all[JSON.stringify(["my-matchup", leagueId])]?.data?.myTeamId;
    return typeof mine === "string" && mine ? mine : null;
  } catch {
    return null;
  }
}

export function rememberMyTeam(leagueId: string | null, snap: MyTeamSnapshot) {
  if (!leagueId || typeof window === "undefined") return;
  try {
    window.localStorage.setItem(KEY, JSON.stringify({ ...store(), [leagueId]: snap }));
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
