/**
 * Park football · how a computer team thinks (docs/park-football.md, "The computer's teams"). Pure.
 *
 * Two things make a team: its LEVEL (1 to 8: how soon it sees, how well it reads, whether it remembers what worked) and its STYLE (what
 * its card promises: "they blitz every time they're allowed to"). Both are fixed before the game. Nothing here looks at the score to
 * help whoever is behind, nothing reads a press, and no dice are loaded: a better team only decides better.
 */
import type { Rng } from "@/lib/games/rng";
import type { ParkLook } from "../down";
import { playOf, type ParkPlay } from "../plays";
import { toGo, type FootGame } from "../rules";
import type { FootballTeam } from "../teams";

export interface Mind {
  /** Seconds between a thing showing and the team acting on it. */
  react: number;
  /** How often a ring is read for what it is. */
  read: number;
  /** Seconds after the snap before the passer has seen enough to choose, and from choosing a man to letting it go. */
  start: number;
  aim: number;
  /** What a yard further down the field is worth to him beside a surer catch, and how much he clings to the play's first man. */
  far: number;
  cling: number;
  /** Pulls it back when the man he chose gets covered before it is out. */
  checks: boolean;
  /** How much what has worked decides the next call (0: not at all). */
  learn: number;
  /** Keeps the takeover for a down that matters. */
  saves: boolean;
}
/** Level 1 is somebody who has played a little; level 8 reads like a good player and never as fast as a machine could. */
export function mindOf(level: number): Mind {
  const u = (Math.max(1, Math.min(8, level)) - 1) / 7;
  return { react: 0.42 - 0.17 * u, read: 0.45 + 0.42 * u, start: 1 - 0.3 * u, aim: 0.4 - 0.18 * u, far: 0.15 + 0.5 * u, cling: 6 - 5 * u, checks: level >= 6, learn: level >= 4 ? 0.6 + 0.9 * u : 0, saves: level >= 5 };
}

export interface Style {
  /** Each play more or less often than anybody would call it. */
  plays: Partial<Record<ParkPlay["id"], number>>;
  /** Man more or less often than zone (1: as anybody). */
  man: number;
  /** How often the one blitz of four downs is used when it may be. */
  blitz: number;
  /** Only ever throws to a man who is open. */
  safe: boolean;
  /** Further than this the passer doesn't look unless he must (yards). */
  deep: number;
  /** Seconds sooner (under 0) or later the ball comes out. */
  hold: number;
  /** When it matters the first look is the go-to man. */
  goTo: boolean;
}
const PLAIN: Style = { plays: {}, man: 1, blitz: 0.3, safe: false, deep: 30, hold: 0, goTo: false };
/** What each card says, as the team plays it. */
export const STYLES: Record<string, Partial<Style>> = {
  // "They know where to stand, and they never throw it to you."
  night: { safe: true, man: 0.5, blitz: 0.1, deep: 14, plays: { deep: 0.4 } },
  // "Speed, all five. One missed tackle and it's over."
  bus: { plays: { deep: 1.8, pitch: 1.5, cross: 0.7 }, man: 1.4 },
  // "Size. They run through you and fall forward."
  moving: { plays: { pitch: 2.2, deep: 0.6 }, blitz: 0.2 },
  // "Short, quick, over the middle." / "They hardly ever go deep."
  cross: { plays: { cross: 2, flood: 1.4, deep: 0.1, pitch: 0.6 }, deep: 12, hold: -0.35 },
  // "They cover." / "They can't score in a hurry."
  cold: { man: 1.8, blitz: 0.15, safe: true, deep: 16, hold: 0.25, plays: { deep: 0.4 } },
  // "Whoever throws has all night."
  double: { plays: { deep: 1.7, flood: 1.2, pitch: 0.6 }, hold: 0.4, blitz: 0.2 },
  // "They blitz every time they're allowed to."
  fuse: { blitz: 1, plays: { deep: 1.5 }, man: 1.3 },
  // "They've seen your play before." / "When it matters, it goes to Night Shift."
  keys: { goTo: true, blitz: 0.4 },
};
/**
 * Where each team stands by how hard it really is to beat (measured, docs/park-game-notes.md), until the teams file is numbered that way:
 * a team's level there is the order somebody guessed before anybody had played them.
 */
export const LADDER: Record<string, number> = { night: 1, moving: 2, cold: 3, double: 4, bus: 5, cross: 6, fuse: 7, keys: 8 };
export const levelOf = (t: FootballTeam) => LADDER[t.id] ?? t.level;
export const styleOf = (id: string): Style => ({ ...PLAIN, ...STYLES[id] });

/** What has worked so far, by play or by coverage: yards each, starting from what everybody expects. */
export type Memory = Map<string, [number, number]>;
export const keep = (m: Memory, k: string, y: number) => {
  const x = m.get(k) ?? [0, 0];
  m.set(k, [x[0] + 1, x[1] + y]);
};
const recall = (m: Memory, k: string) => {
  const [n, y] = m.get(k) ?? [0, 0];
  return (y + 6 * 2) / (n + 2);
};
const pick = <T,>(r: Rng, w: readonly [T, number][]): T => {
  let x = r.next() * w.reduce((s, y) => s + y[1], 0);
  return (w.find((y) => (x -= y[1]) < 0) ?? w[0]!)[0];
};
/** What anybody would call here, by how far there is to go. */
const usual = (n: number): [ParkPlay["id"], number][] =>
  n <= 4 ? [["cross", 3], ["flood", 3], ["pitch", 3], ["deep", 0]] : n <= 10 ? [["cross", 4], ["flood", 3], ["pitch", 2], ["deep", 1]] : [["cross", 3], ["flood", 3], ["pitch", 2], ["deep", 3]];
/** May the one blitz be sent now? (A rule: once every four downs, never on a try.) */
export const mayBlitz = (g: FootGame) => !g.blitzed && !g.tryFor;
/** Does this down matter more than most: the last one, a try, or the goal close. */
export const matters = (g: FootGame) => g.down >= 4 || !!g.tryFor || (g.over && toGo(g) <= 8);

/** A team's calls between downs. `learn` 0 and no style: what a modeled person who doesn't remember would do. */
export function callPlay(g: FootGame, r: Rng, style: Style = PLAIN, learn = 0, mem?: Memory): ParkPlay {
  const w = usual(toGo(g));
  for (const y of w) {
    y[1] *= style.plays[y[0]] ?? 1;
    if (learn && mem) y[1] *= Math.pow(Math.max(0.5, recall(mem, y[0])) / 6, learn);
    // The go-to man carries it when it matters: the pitch is his.
    if (style.goTo && matters(g) && y[0] === "pitch" && toGo(g) <= 6) y[1] *= 2.5;
  }
  return playOf(pick(r, w));
}
export function callLook(g: FootGame, r: Rng, style: Style = PLAIN, learn = 0, mem?: Memory): ParkLook {
  // Somebody who thinks sends him when there is far to go, not at random.
  const when = learn ? (toGo(g) >= 8 ? 1.5 : 0.6) : 1;
  if (mayBlitz(g) && (style.blitz >= 1 || (g.down >= 2 && r.next() < style.blitz * when))) return "blitz";
  const lean = learn && mem ? Math.pow(Math.max(0.5, recall(mem, "zone")) / Math.max(0.5, recall(mem, "man")), learn) : 1;
  const man = 0.6 * style.man * lean;
  return r.next() < man / (man + 0.4) ? "man" : "zone";
}

/** One team's head for a whole game. */
export class FootBrain {
  readonly mind: Mind;
  readonly style: Style;
  readonly o: Memory = new Map();
  readonly d: Memory = new Map();
  constructor(readonly team: FootballTeam, readonly rng: Rng) {
    this.mind = mindOf(levelOf(team));
    this.style = styleOf(team.id);
  }
  call(g: FootGame) {
    return callPlay(g, this.rng, this.style, this.mind.learn, this.o);
  }
  cover(g: FootGame) {
    return callLook(g, this.rng, this.style, this.mind.learn, this.d);
  }
  /** After a down: `mine` when this team had the ball. */
  saw(mine: boolean, play: ParkPlay["id"], look: ParkLook, yards: number) {
    keep(mine ? this.o : this.d, mine ? play : look, yards);
  }
  /** A full meter: now, or kept for a down that matters. */
  fires(g: FootGame) {
    return !this.mind.saves || matters(g) || g.down >= 3;
  }
  /** After a touchdown: 1 or 2. Two works about one time in five, so only when one is no use. */
  tryFor(g: FootGame, lead: number): 1 | 2 {
    if (g.score[g.poss] + 1 >= g.rules.to) return 1;
    return lead === -2 && this.mind.learn > 0 ? 2 : 1;
  }
}
