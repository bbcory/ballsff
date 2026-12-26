/**
 * Park · the last score against each of the eight teams, both sports: the open bill on the page ("They beat you 21 to 19."). Kept on this phone, apart
 * from the records (kept.ts, football/lot/kept.ts), so an older save simply has none and says nothing.
 */
import type { Store } from "./kept";

export type LastScore = readonly [his: number, theirs: number];
type Sport = "nba" | "nfl";
const KEY = "bb-park-scores";
const whole = (n: unknown): n is number => typeof n === "number" && Number.isInteger(n) && n >= 0 && n < 1000;
type Kept = Partial<Record<Sport, Record<string, unknown>>>;
function all(s: Pick<Store, "getItem"> | null): Kept {
  try {
    const v: unknown = JSON.parse(s?.getItem(KEY) ?? "null");
    return v && typeof v === "object" && !Array.isArray(v) ? (v as Kept) : {};
  } catch {
    return {};
  }
}
export function lastScore(s: Pick<Store, "getItem"> | null, sport: Sport, team: string): LastScore | null {
  const v = all(s)[sport]?.[team];
  return Array.isArray(v) && v.length === 2 && whole(v[0]) && whole(v[1]) && v[0] !== v[1] ? [v[0], v[1]] : null;
}
export function keepScore(s: Pick<Store, "getItem" | "setItem"> | null, sport: Sport, team: string, score: readonly number[]): void {
  const [his, theirs] = score;
  if (!whole(his) || !whole(theirs)) return;
  const v = all(s);
  try {
    s?.setItem(KEY, JSON.stringify({ ...v, [sport]: { ...v[sport], [team]: [his, theirs] } }));
  } catch {
    // (Full, or a phone that keeps nothing: the page says nothing then.)
  }
}
/** How it stands between them. Never when: whoever comes back after three weeks finds the same bill open. */
export const billOf = (l: LastScore | null): string | null => l && (l[0] > l[1] ? `You beat them ${l[0]} to ${l[1]}.` : `They beat you ${l[1]} to ${l[0]}.`);
