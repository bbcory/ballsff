/**
 * Rebuild NBA · Gameday — playing a franchise game. The game is always a real 48 minutes: the franchise engine
 * carries it to each stretch you play, HoopSim plays that stretch with the same players, score and fouls, and what
 * happened goes back into the engine's own box score before it carries on. So a played night gives the same kind of
 * stat lines as a simmed one, and nothing downstream (standings, averages, awards, growth, injuries) can tell.
 *
 * How much you play is minutes at the end of each quarter (12 = every minute). Overtime is always yours.
 *
 * No second chances: the game is marked live in the save before it starts, leaving hands the rest to the engine and
 * books it, and an app that was closed mid-game is finished by the engine from the save (live.ts finishLive).
 */
import { mixSeed } from "@/lib/games/rng";
import { Live, report } from "../live";
import { applyResult } from "../league";
import type { GameResult, PlayEvent } from "../engine";
import type { NbaSave } from "../save";
import { simDay, userGameToday } from "../season";
import { BX, type NGame } from "../types";
import { STRETCH_CLOCK } from "./arcade";
import { clamp } from "./court";
import { HoopSim, HZ, toPlayer, type PPlayer, type PStat } from "./sim";

/** Minutes of each quarter you play; "crunch" = only the last five minutes of the fourth. */
export type Amount = "crunch" | 2 | 4 | 6 | 12;
export const AMOUNTS: { v: Amount; short: string; note: string; /** The same in the arcade game, where a trip takes half as long. */ quick: string }[] = [
  { v: "crunch", short: "Crunch time", note: "The last 5 minutes of the fourth. About 6 minutes to play.", quick: "The last 5 minutes of the fourth. About 3 minutes to play." },
  { v: 2, short: "2 min / qtr", note: "The end of every quarter. About 9 minutes to play.", quick: "The end of every quarter. About 5 minutes to play." },
  { v: 4, short: "4 min / qtr", note: "A third of the game, about 18 minutes to play.", quick: "A third of the game, about 9 minutes to play." },
  { v: 6, short: "6 min / qtr", note: "Half the game, about 27 minutes to play.", quick: "Half the game, about 14 minutes to play." },
  { v: 12, short: "All 48", note: "All 48. The better part of an hour.", quick: "All 48. About half an hour." },
];
const secondsFor = (a: Amount, per: number) => (per >= 4 ? 300 : a === "crunch" ? (per === 3 ? 300 : 0) : a * 60);

const ADD: [number, keyof PStat][] = [
  [BX.pts, "pts"], [BX.fgm, "fgm"], [BX.fga, "fga"], [BX.tpm, "tpm"], [BX.tpa, "tpa"], [BX.ftm, "ftm"], [BX.fta, "fta"],
  [BX.orb, "orb"], [BX.drb, "drb"], [BX.ast, "ast"], [BX.stl, "stl"], [BX.blk, "blk"], [BX.tov, "tov"], [BX.pm, "pm"],
];

/** Mark tonight's game as being played, before anything happens in it. */
export function startPlayed(save: NbaSave): boolean {
  const g = userGameToday(save);
  if (!g || save.league) return false;
  if (!save.live || save.live.gid !== g.id) save.live = { gid: g.id, mode: "watch", acts: [] };
  return true;
}

export interface StretchOptions {
  ease?: number;
  lift?: [number, number];
  /** The arcade game (arcade.ts), with the clock set so a stretch holds as many trips as it always did. */
  arcade?: boolean;
  /** With it: the game never stops (flow.ts). */
  flow?: boolean;
  /** With it: ankle breakers and posters that put a man down (plays.ts). */
  plays?: boolean;
  /** With it: chase-downs, lobs finished in the air, off the glass, dives (stunts.ts). */
  stunts?: boolean;
  /** With it: Park's defense for his own man, and a gold that shrinks with a man on him (`ArcadeRules.guard`). */
  guard?: boolean;
}

export class PlayedGame {
  readonly live: Live;
  /** 0 = you're home, 1 = you're away. */
  readonly me: 0 | 1;
  /** The stretch being played, or null while the engine has the game. */
  hoop: HoopSim | null = null;
  /** Your roster order in the stretch → the engine's player index, for both teams. */
  private map: [number[], number[]] = [[], []];
  private from: { score: [number, number]; pf: [number[], number[]]; left: number } | null = null;
  private seen = 0;
  /** What the engine did since you last had the ball, one line a carry. */
  carried: { q: number; from: [number, number]; to: [number, number]; left: number } | null = null;

  constructor(
    save: NbaSave,
    readonly g: NGame,
    readonly amount: Amount,
    private readonly opts: StretchOptions = {},
  ) {
    this.live = new Live(save, g, "watch");
    this.me = this.live.me;
  }

  get over(): boolean {
    return this.live.sim.done;
  }

  /** Let the engine play up to your next stretch. False = the game ended on the way there. */
  carry(): boolean {
    const e = this.live.sim;
    const was: [number, number] = [e.sides[0].score, e.sides[1].score];
    let guard = 0;
    while (!e.done && guard++ < 2000) {
      const mine = secondsFor(this.amount, e.per);
      if (mine > 0 && e.left <= mine + 0.01) break;
      this.live.step();
    }
    this.carried = { q: e.per + 1, from: was, to: [e.sides[0].score, e.sides[1].score], left: e.left };
    if (e.done) return false;
    this.open();
    return true;
  }

  private open() {
    const e = this.live.sim;
    const closing = e.per >= 4 || (e.per === 3 && e.left <= 300 && Math.abs(e.sides[0].score - e.sides[1].score) <= 12);
    const rosters = ([0, 1] as const).map((t) => {
      const s = e.sides[t];
      const ok = (i: number) => s.st[i]![BX.pf]! < 6;
      const five: number[] = [];
      for (const i of [...(closing ? s.inp.close : s.on), ...s.on, ...s.inp.order]) if (five.length < 5 && ok(i) && !five.includes(i)) five.push(i);
      // Smallest to biggest, the way the engine matches people up.
      five.sort((a, b) => s.inp.pl[a]!.ht - s.inp.pl[b]!.ht || s.inp.pl[b]!.a.hnd - s.inp.pl[a]!.a.hnd);
      // The best handler of the three smallest brings it up.
      const pg = [...five.slice(0, 3)].sort((a, b) => s.inp.pl[b]!.a.hnd + s.inp.pl[b]!.a.pas - s.inp.pl[a]!.a.hnd - s.inp.pl[a]!.a.pas)[0]!;
      five.splice(five.indexOf(pg), 1);
      five.unshift(pg);
      return [...five, ...s.inp.order.filter((i) => !five.includes(i) && ok(i)).slice(0, 5)];
    }) as [number[], number[]];
    this.map = rosters;
    const pl = ([0, 1] as const).map((t) => rosters[t].map((i) => toPlayer(e.sides[t].inp.pl[i]!))) as [PPlayer[], PPlayer[]];
    const pf = ([0, 1] as const).map((t) => rosters[t].map((i) => e.sides[t].st[i]![BX.pf]!)) as [number[], number[]];
    const energy = ([0, 1] as const).map((t) => rosters[t].map((i) => (e.sides[t].on.includes(i) ? clamp(1 - e.sides[t].stint[i]! / 1500, 0.45, 1) : 1))) as [number[], number[]];
    const score: [number, number] = [e.sides[0].score, e.sides[1].score];
    this.from = { score, pf, left: e.left };
    this.seen = 0;
    this.hoop = new HoopSim({
      seed: mixSeed(mixSeed(this.live.save.seed, `play:${this.live.save.season}:${this.g.id}`), e.n),
      off: [],
      teams: pl,
      mode: "game",
      quarter: 12,
      human: this.me === 0 ? [true, false] : [false, true],
      ...(this.opts.ease === undefined ? {} : { ease: this.opts.ease }),
      ...(this.opts.lift === undefined ? {} : { lift: this.opts.lift }),
      ...(this.opts.arcade ? { arcade: { clock: STRETCH_CLOCK, ...(this.opts.flow ? { flow: true } : {}), ...(this.opts.plays ? { plays: true } : {}), ...(this.opts.stunts ? { stunts: true } : {}), ...(this.opts.guard ? { guard: true } : {}) } } : {}),
      start: { q: e.per + 1, left: e.left, score, fouls: [Math.min(4, e.sides[0].tf), Math.min(4, e.sides[1].tf)], off: e.ball, pf, energy },
    });
  }

  /** Put the stretch into the engine's box score. At the horn the engine moves to the next period. */
  settle() {
    const h = this.hoop;
    const from = this.from;
    if (!h || !from) return;
    const e = this.live.sim;
    this.log(h);
    const played = Math.max(0, from.left - Math.max(0, h.gclock) / HZ);
    for (const t of [0, 1] as const) {
      const s = e.sides[t];
      // Everyone's seconds, scaled so five men's minutes are exactly the time that came off the clock.
      const total = h.box[t].reduce((a, b) => a + b.sec, 0) || 1;
      h.box[t].forEach((b, k) => {
        const row = s.st[this.map[t][k]!]!;
        for (const [i, key] of ADD) row[i]! += b[key] as number;
        row[BX.pf]! += b.pf - from.pf[t][k]!;
        const sec = (b.sec / total) * played * 5;
        row[BX.min]! += sec;
        s.stint[this.map[t][k]!] = sec > 0 ? s.stint[this.map[t][k]!]! + sec : 0;
      });
      const made = h.score[t] - from.score[t];
      s.score += made;
      s.q[s.q.length - 1]! += made;
      s.tf = h.fouls[t];
      s.run = 0;
      // The rotation is read fresh when the engine takes over.
      s.slot = -1;
    }
    e.n += h.trips;
    e.left = Math.max(0, h.gclock / HZ);
    e.ball = (1 - h.offTeam) as 0 | 1;
    this.hoop = null;
    this.from = null;
    if (e.left <= 0.5) e.closePeriod();
  }

  /** The played trips join the engine's play list, so the write-up reads the whole game. */
  private log(h: HoopSim) {
    const log = this.live.sim.log;
    const from = this.from;
    if (!log || !from) return;
    let [hs, as] = from.score;
    const q = this.live.sim.per + 1;
    for (; this.seen < h.events.length; this.seen++) {
      const ev = h.events[this.seen]!;
      if (ev.k !== "make" && ev.k !== "ft") continue;
      const who = h.ents[ev.e]!;
      const pts = ev.k === "make" ? ev.pts : ev.made ? 1 : 0;
      if (who.team === 0) hs += pts;
      else as += pts;
      const e: PlayEvent = { n: this.live.sim.n, q, t: 0, s: who.team, k: ev.k === "make" ? "make" : "ft", hs, as };
      if (ev.k === "make") e.z = ev.pts === 3 ? 2 : ev.kind === "jumper" ? 1 : 0;
      else e.v = pts;
      log.push(e);
    }
  }

  /** Hand the rest to the bench: whatever you played stands. */
  leave() {
    this.settle();
    let guard = 0;
    while (!this.live.sim.done && guard++ < 2000) this.live.step();
  }

  result(): GameResult {
    return this.live.sim.result();
  }
}

/** Book a finished played game and play the rest of the day. Returns the game's id for its box score. */
export function bookPlayed(save: NbaSave, game: PlayedGame): number | null {
  const g = save.games.find((x) => x.id === game.g.id && x.hs === undefined);
  delete save.live;
  if (!g || !game.over) return null;
  const res = applyResult(save, g, game.result(), { notes: report(game.live) });
  simDay(save, { mine: { g, hurt: res.hurt } });
  return g.id;
}
