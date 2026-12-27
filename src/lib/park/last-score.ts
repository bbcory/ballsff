/**
 * Park · the last score against each team, for its card. Kept on this phone only; nothing of it goes anywhere else.
 * Pure but for the store it is handed (kept.ts's), so it can be tested.
 *
 * Only a game played to its end is written: walking out, or a game the phone cut off, changes nothing. Whatever can't be read (nothing kept,
 * rubbish, an older phone) says "never met".
 */
/** (Both sports' stores fit: nothing is ever taken away here.) */
type Store = Pick<Storage, "getItem" | "setItem">;

export type ParkSport = "hoops" | "football";
/** [his, theirs], as the game ended. */
export type LastScore = readonly [number, number];

// (Not "bb-park-last": that is the team he played last, kept.ts, and each would wipe out the other.)
const KEY = "bb-park-scores";
/** No more teams than this are remembered; the ones met longest ago go first. */
const MOST = 200;

const whole = (v: unknown): v is number => typeof v === "number" && Number.isInteger(v) && v >= 0 && v < 1000;
const good = (v: unknown): v is [number, number] => Array.isArray(v) && v.length === 2 && whole(v[0]) && whole(v[1]);
const name = (sport: ParkSport, team: string) => `${sport}:${team}`;

function all(store: Store | null): Record<string, [number, number]> {
  try {
    const got: unknown = JSON.parse(store?.getItem(KEY) ?? "null");
    if (!got || typeof got !== "object" || Array.isArray(got)) return {};
    const out: Record<string, [number, number]> = {};
    for (const [k, v] of Object.entries(got)) if (good(v)) out[k] = [v[0], v[1]];
    return out;
  } catch {
    return {};
  }
}

/** How the last finished game against this team ended; null = never met (or nothing readable). */
export function lastScore(store: Store | null, sport: ParkSport, team: string): LastScore | null {
  return all(store)[name(sport, team)] ?? null;
}

/** A game against this team has been played to its end. (Call it for nothing else.) */
export function keepLastScore(store: Store | null, sport: ParkSport, team: string, score: readonly [number, number]): void {
  if (!store || !team || !good([score[0], score[1]])) return;
  const was = all(store);
  // (Written last = met last: an object keeps the order its keys were put in.)
  delete was[name(sport, team)];
  was[name(sport, team)] = [score[0], score[1]];
  const keys = Object.keys(was);
  for (const k of keys.slice(0, Math.max(0, keys.length - MOST))) delete was[k];
  try {
    store.setItem(KEY, JSON.stringify(was));
  } catch {
    // A full phone: the card says what it said before.
  }
}

// (Beside the scores, not in them: an older version reads a score as two numbers and nothing else.)
const DUNKED = "bb-park-dunked";
const dunked = (store: Store | null): string[] => {
  try {
    const v: unknown = JSON.parse(store?.getItem(DUNKED) ?? "null");
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
};
/** Did he dunk on one of them in the last finished game against this team? */
export const dunkedOn = (store: Store | null, team: string): boolean => dunked(store).includes(team);
/** Kept with the score, at the end of a finished game. */
export function keepDunkedOn(store: Store | null, team: string, did: boolean): void {
  const was = dunked(store);
  if (!store || !team || was.includes(team) === did) return;
  try {
    store.setItem(DUNKED, JSON.stringify(did ? [...was, team].slice(-MOST) : was.filter((x) => x !== team)));
  } catch {
    // (A full phone: they talk about the score.)
  }
}
/** The last game with them, as remembers.ts wants it; undefined = never met. */
export function metLast(store: Store | null, team: string): { won: boolean; margin: number; poster: boolean } | undefined {
  const l = lastScore(store, "hoops", team);
  return l && l[0] !== l[1] ? { won: l[0] > l[1], margin: l[0] - l[1], poster: dunkedOn(store, team) } : undefined;
}
