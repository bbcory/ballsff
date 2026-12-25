/** Made-up players, squads and a game to play, for the tests and scripts/gameday. No screen uses it. */
import type { CareerPlayer, GameAsk, GameMode, Ratings } from "../../contract";
import type { PPlayer } from "@/lib/rebuild/nba/play/sim";
import { FEEL } from "./attrs";
import { toGame } from "./player";
import { TABLES } from "./tables";

const LOOK = { skin: "#8a5a3c", head: "a", face: {}, hair: { style: "twists", color: "#15110f" }, beard: { style: "goatee", color: "#15110f" }, shape: { arms: 1.1, waist: 9 }, tattoos: { armL: "x" } };
export function mePlayer(posIdx = 0, starter = 0, age = 24, patch: Ratings = {}): CareerPlayer {
  const pos = (["PG", "SG", "SF", "PF", "C"] as const)[posIdx]!;
  const t = TABLES[pos];
  const b = t.starters[starter]!.build;
  return {
    id: "me-test", first: "Test", last: "Player", num: "7", town: "Here", origin: "smalltown", sport: "nba", pos, age, body: b.body, ceil: { ...b.ceil, [FEEL]: 99 }, now: { ...t.start(b, age), ...patch }, part: {}, points: 0, breaks: 0,
    look: LOOK, gear: { home: { band: "wide", armL: "sleeve", shoeC: "#35d0c0", made: "up" } }, badges: {}, loadouts: [[], []], loadout: 0, anims: {}, persona: { me: 0, loud: 0, brand: 0 }, wear: 0,
  };
}

const POS = ["PG", "SG", "SF", "PF", "C"] as const;
export function squad(tag: string, lvl: number, n = 10): PPlayer[] {
  return Array.from({ length: n }, (_, k) => {
    const pos = POS[k % 5]!;
    const big = k % 5;
    const v = lvl - (k >= 5 ? 6 : 0);
    return { id: `${tag}${k}`, n: `${tag.toUpperCase()} Player${k}`, j: String(k + 10), p: pos, ht: 74 + big * 2.5, wt: 190 + big * 16, a: { ins: v + big * 2, mid: v, tp: v - big * 3, ft: v, hnd: v - big * 4, pas: v - big * 3, orb: v - 12 + big * 6, drb: v - 8 + big * 5, idf: v - 10 + big * 5, pdf: v - big * 2, stl: v - 5, blk: v - 16 + big * 6, ath: v, iq: v }, td: { us: 50, t3: 40 - big * 6, rim: 45 + big * 6, fd: 40 } };
  });
}
export function askFor(mode: GameMode, seed = 11, over: Partial<GameAsk> = {}): GameAsk {
  const player = over.player ?? mePlayer(1, 1, 25);
  const side = (tag: string, name: string, lvl: number) => ({ name, ab: tag.toUpperCase(), c: "#112233", c2: "#ffffff", ovr: lvl + 2, roster: squad(tag, lvl) });
  const ask: GameAsk = { sport: "nba", mode, level: "pro", seed, player, us: side("u", "Us", 76), them: side("t", "Them", 76), home: true, role: { starter: true, share: 0.7 }, trust: 60, chem: 60, ...over };
  // The world hands him over already on his team's roster (in place of the teammate at his position).
  const at = ["PG", "SG", "SF", "PF", "C"].indexOf(ask.player.pos);
  return { ...ask, us: { ...ask.us, roster: (ask.us.roster as PPlayer[]).map((p, k) => (k === at ? toGame(ask.player) : p)) } };
}
