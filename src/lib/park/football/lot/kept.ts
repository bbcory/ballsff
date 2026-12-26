/**
 * Park football · what the phone remembers: games won and lost against each of the computer's teams, and the team he played
 * last. Its own key, apart from basketball's (lib/park/kept.ts): the two games' teams are different people.
 */
import { FOOTBALL_TEAMS } from "../teams";

export type Store = Pick<Storage, "getItem" | "setItem">;
/** Team id → [won, lost]. */
export type LotRecord = Record<string, [number, number]>;
const KEY = "bb-park-football";
interface Kept {
  rec: LotRecord;
  last?: string;
}
export function phone(): Store | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}
function read(s: Store | null): Kept {
  try {
    const k = JSON.parse(s?.getItem(KEY) ?? "null") as Kept | null;
    const rec: LotRecord = {};
    for (const t of FOOTBALL_TEAMS) {
      const r = k?.rec?.[t.id];
      if (Array.isArray(r) && r.length === 2 && r.every((n) => Number.isInteger(n) && n >= 0)) rec[t.id] = [r[0], r[1]];
    }
    return { rec, ...(typeof k?.last === "string" && FOOTBALL_TEAMS.some((t) => t.id === k.last) ? { last: k.last } : {}) };
  } catch {
    return { rec: {} };
  }
}
const write = (s: Store | null, k: Kept) => {
  try {
    s?.setItem(KEY, JSON.stringify(k));
  } catch {
    // A full or closed store: the game goes on, unremembered.
  }
};
export const lotRecord = (s: Store | null): LotRecord => read(s).rec;
export const lastLotTeam = (s: Store | null): string | undefined => read(s).last;
/** A finished game. Returns how many times he has now beaten them. */
export function countLot(s: Store | null, team: string, won: boolean): number {
  const k = read(s);
  const [w, l] = k.rec[team] ?? [0, 0];
  k.rec[team] = won ? [w + 1, l] : [w, l + 1];
  k.last = team;
  write(s, k);
  return k.rec[team]![0];
}
/** The team after this one, by how hard they are; none after the last. */
export const nextLotTeam = (team: string) => {
  const by = [...FOOTBALL_TEAMS].sort((a, b) => a.level - b.level);
  return by[by.findIndex((t) => t.id === team) + 1];
};
