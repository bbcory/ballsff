/**
 * Park · TWO ON TWO at the Cage: him and a mate he picks, against two men of a park team, first to 11. (As TWO ON TWO at the Lot is for
 * football: a mate of his own choosing, and the number to beat is wins in a row.) Pure: the switch, who his mate can be, who comes, how
 * it is played, and what a game does to the row. The game itself is the park's (game.ts) with two a side.
 *
 * The other two are a park team's own guard and its better other man, exactly as they play three on three: nobody is made better or
 * worse for this, nothing is added for a row. The teams come in the park's own order, which is from the easiest to the hardest, and
 * after the last it starts over.
 */
import type { PPlayer } from "@/lib/rebuild/nba/play/sim";
import type { ParkSetup } from "./game";
import { parkSquad } from "./squad";
import { PARK_TEAMS, type ParkTeam } from "./teams";

/** The one switch. Off: there is no door to it anywhere, for anybody. On since batch 23 (the lead, Dec 27, 2026). Turning it off is this one line. */
export const PAIRS = { on: true };
/** (Picture pages on this PC can look at it early with ?pairs=1; that is not in the app people get.) */
const early = (): boolean => import.meta.env.DEV && typeof window !== "undefined" && window.location.search.includes("pairs=1");
export const pairsOn = (): boolean => PAIRS.on || early();

/** To what, by ones and twos; and after how many steps of play (six minutes) the next basket wins, whoever makes it. */
export const TWOS = { to: 11, by: 1, last: 6 * 60 * 60 } as const;

/** The two he can pick from: the squad's own two, the kinds of player he isn't, about as good as he is (squad.ts). 0 the first, 1 the second. */
export type MateId = 0 | 1;
export const matesOf = (you?: PPlayer | null): readonly [PPlayer, PPlayer] => {
  const [, a, b] = parkSquad(you);
  return [a!, b!];
};
/** What kept text names a mate; anything else is no choice yet. */
export const mateOf = (v: unknown): MateId | null => (v === "0" || v === 0 ? 0 : v === "1" || v === 1 ? 1 : null);

export interface PairOf {
  /** 1 = the first. */
  number: number;
  team: ParkTeam;
  men: readonly [PPlayer, PPlayer];
}
/** The two who come after so many wins: 1 with none. The team's guard, and of its other two the one who is rated better. */
export function pairOfTwo(number: number): PairOf {
  const team = PARK_TEAMS[(Math.max(1, Math.floor(number)) - 1) % PARK_TEAMS.length]!;
  const [guard, x, y] = team.players;
  const sum = (p: PPlayer) => Object.values(p.a).reduce((s: number, v) => s + (typeof v === "number" ? v : 0), 0);
  return { number, team, men: [guard!, sum(y!) > sum(x!) ? y! : x!] };
}
/** His game with this mate against the pair with this number. (Ones and twos, the court's own rules with a check after every score.) */
export const pairsSetup = (you: PPlayer | null | undefined, mate: MateId, number: number, seed: number): ParkSetup => {
  const [me] = parkSquad(you);
  const p = pairOfTwo(number);
  return { seed, squad: [me!, matesOf(you)[mate]], seats: [0], foe: p.team.id, away: { squad: [...p.men], seats: [] }, awayBrain: p.team.brain, ones: true, to: TWOS.to, by: TWOS.by, last: TWOS.last, ahead: true };
};

/** His two's points and the other two's. */
export type PairScore = readonly [number, number];
export interface PairRow {
  /** Wins in a row, running. */
  row: number;
  /** His best row before this one began. */
  best: number;
}
export const NO_PAIR_ROW: PairRow = { row: 0, best: 0 };
/** After a game. `score` null = he walked out of it, which is a loss. */
export function afterPairs(r: PairRow, score: PairScore | null): PairRow & { won: boolean } {
  const won = !!score && score[0] > score[1];
  return won ? { won, row: r.row + 1, best: r.best } : { won, row: 0, best: Math.max(r.best, r.row) };
}
/** The number to beat, as the card shows it. */
export const bestPairs = (r: PairRow) => Math.max(r.best, r.row);

// ---- kept on this phone
type Store = Pick<Storage, "getItem" | "setItem">;
const KEY = "bb.park.cage.pairs";
const store = (): Store | null => {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
};
export interface PairsKept extends PairRow {
  /** Null: he has never chosen. */
  mate: MateId | null;
}
const whole = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0);
export function keptPairs(s: Store | null = store()): PairsKept {
  try {
    const v = JSON.parse(s?.getItem(KEY) ?? "null") as Partial<PairsKept> | null;
    return { row: whole(v?.row), best: whole(v?.best), mate: mateOf(v?.mate) };
  } catch {
    return { ...NO_PAIR_ROW, mate: null };
  }
}
export function keepPairs(k: PairsKept, s: Store | null = store()) {
  try {
    s?.setItem(KEY, JSON.stringify({ row: k.row, best: k.best, mate: k.mate }));
  } catch {
    // (Nothing kept: this visit's only.)
  }
}
