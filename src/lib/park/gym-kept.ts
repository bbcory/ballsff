/**
 * The Old Gym's five on five when it was cut off (app closed, reload, dead battery): kept on the phone so it can be carried on from the last
 * possession with the same score, with the run of wins as it stood. One game, three days; anything old or broken is dropped without a word.
 * Walking out on purpose ends it.
 */
import type { ParkCourt } from "./court";
import type { ParkSave } from "./game/game";
import { parkWinner } from "./game/rules";
import type { GymRun } from "./game/squad";
import type { Store } from "./kept";

export const GYM_GAME = "bb-park-gym";
export const GYM_GAME_MS = 3 * 24 * 60 * 60 * 1000;

export interface GymCut {
  court: ParkCourt["id"];
  seed: number;
  save: ParkSave;
  you: number | null;
  gym: GymRun;
}

export function dropGym(s: Store | null): void {
  try {
    s?.removeItem(GYM_GAME);
  } catch {
    /* private mode */
  }
}

export function keepGym(s: Store | null, g: GymCut, now = Date.now()): void {
  try {
    s?.setItem(GYM_GAME, JSON.stringify({ v: 1, at: now, ...g }));
  } catch {
    /* Full, or a phone that keeps nothing: the game plays on, it just isn't kept. */
  }
}

const whole = (n: unknown): n is number => typeof n === "number" && Number.isInteger(n) && n >= 0;

export function cutGym(s: Store | null, now = Date.now()): GymCut | null {
  let raw: string | null = null;
  try {
    raw = s?.getItem(GYM_GAME) ?? null;
    if (!raw) return null;
    const g = JSON.parse(raw) as GymCut & { v: number; at: number };
    const v = g.save, r = g.gym;
    const ok = g.v === 1 && now - g.at < GYM_GAME_MS && (g.court === "cage" || g.court === "shore" || g.court === "gym") && whole(g.seed) && v?.v === 1 && whole(v.n) &&
      Array.isArray(v.score) && v.score.length === 2 && v.score.every(whole) && (v.off === 0 || v.off === 1) && parkWinner(v.score, { brains: [] as never }) < 0 &&
      !!r && whole(r.wins) && whole(r.side) && whole(r.game);
    if (!ok) throw new Error("stale");
    return { court: g.court, seed: g.seed, save: { v: 1, n: v.n, score: [v.score[0], v.score[1]], off: v.off, on: [true], ...(v.aim === 1 ? { aim: 1 as const } : {}) }, you: whole(g.you) ? g.you : null, gym: { wins: r.wins, side: r.side, game: r.game } };
  } catch {
    dropGym(s);
    return null;
  }
}
