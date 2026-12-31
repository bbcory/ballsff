/**
 * Rebuild NBA · Gameday — playing a franchise game. The game is always a real 48 minutes: the franchise engine
 * carries it to each stretch you play, HoopSim plays that stretch with the same players, score and fouls, and what
 * happened goes back into the engine's own box score before it carries on. So a played night gives the same kind of
 * stat lines as a simmed one, and nothing downstream (standings, averages, awards, growth, injuries) can tell.
 *
 * How much you play is minutes at the end of each quarter (12 = every minute). Overtime is always yours.
 *
 * No second chances: the game is marked live in the save before it starts and written down at every change of
 * possession (stretch.ts). A reload goes on from there; leaving hands the rest to the engine and books it, and so does
 * opening the franchise without the game (live.ts finishLive).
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
import { applyPlayed, putStand, takeStand, type Played, type Stand } from "./stretch";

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

const ADD: (keyof PStat)[] = ["pts", "fgm", "fga", "tpm", "tpa", "ftm", "fta", "orb", "drb", "ast", "stl", "blk", "tov", "pm"];

/** Mark tonight's game as being played, before anything happens in it. */
export function startPlayed(save: NbaSave, /** The new look: a game begun in it is marked for the newer rules (save.ts `byFt`). */ newLook = false): boolean {
  const g = userGameToday(save);
  if (!g || save.league) return false;
  if (!save.live || save.live.gid !== g.id) save.live = { gid: g.id, mode: "watch", acts: [] };
  // (Only a game that starts here: one already on, or half watched, goes on as it was begun.)
  if (newLook && !save.live.play && !save.live.stand) save.live.byFt = true;
  // (The computer's players playing like the men they are: the same. One already on with nothing written yet is played again from the tip, and as it was.)
  if (!save.live.play && !save.live.stand) save.live.like = true;
  save.live.play = true;
  return true;
}

export interface StretchOptions {
  ease?: number;
  /** Free throws by hand go by the man's free-throw rating (sim.ts `byFt`). */
  byFt?: boolean;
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
  private trips: PlayEvent[] = [];
  /** The game as it stood when last written down, with the five he had out if a stretch was going. */
  private stand: { game: Stand; five?: [number[], number[]]; gold?: true } | null = null;
  /** Its free throws are the gold ones: not a game that was half played before there were any. */
  private readonly gold: boolean;
  private mark9 = { key: "", trips: 0, off: 0, score: [0, 0] as [number, number] };
  /** The five he was in the middle of a stretch with. */
  private keepFive: [number[], number[]] | null = null;
  /** This game's computer players play like the men they are (`LiveState.like`). */
  private readonly like: boolean;
  /** What the engine did since you last had the ball, one line a carry. */
  carried: { q: number; from: [number, number]; to: [number, number]; left: number } | null = null;

  /** Tonight's was begun with the newer rules (the mark `startPlayed` leaves): free throws by rating, late-game coaching, passes to the man pointed at. */
  private readonly marked: boolean;

  constructor(
    save: NbaSave,
    readonly g: NGame,
    readonly amount: Amount,
    private readonly opts: StretchOptions = {},
  ) {
    this.live = new Live(save, g, "watch");
    this.me = this.live.me;
    // A game that was reloaded goes on from what was written down.
    this.stand = (save.live?.gid === g.id ? save.live.stand : undefined) ?? null;
    this.gold = !this.stand || !!this.stand.gold;
    if (this.stand) putStand(this.live.sim, this.stand.game);
    this.keepFive = this.stand?.five ?? null;
    this.marked = save.live?.gid === g.id && !!save.live.byFt;
    this.like = save.live?.gid === g.id && !!save.live.like;
  }

  /** Has any of tonight's been played? */
  get begun(): boolean {
    return !!this.stand;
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
    const keep = this.keepFive;
    this.keepFive = null;
    const rosters = ([0, 1] as const).map((t) => {
      const s = e.sides[t];
      const ok = (i: number) => s.st[i]![BX.pf]! < 6;
      // (Reloaded in the middle of a stretch: the same five, in the same places.)
      if (keep && keep[t].length === 5 && keep[t].every(ok)) return [...keep[t], ...s.inp.order.filter((i) => !keep[t].includes(i) && ok(i)).slice(0, 5)];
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
    const energy = ([0, 1] as const).map((t) => rosters[t].map((i) => (e.sides[t].on.includes(i) || keep?.[t].includes(i) ? clamp(1 - e.sides[t].stint[i]! / 1500, 0.45, 1) : 1))) as [number[], number[]];
    const score: [number, number] = [e.sides[0].score, e.sides[1].score];
    this.from = { score, pf, left: e.left };
    this.trips = [];
    this.hoop = new HoopSim({
      seed: mixSeed(mixSeed(this.live.save.seed, `play:${this.live.save.season}:${this.g.id}`), e.n),
      off: [],
      teams: pl,
      mode: "game",
      quarter: 12,
      human: this.me === 0 ? [true, false] : [false, true],
      ...(this.opts.ease === undefined ? {} : { ease: this.opts.ease }),
      ...(this.marked && this.opts.byFt ? { byFt: true } : {}),
      ...(this.opts.lift === undefined ? {} : { lift: this.opts.lift }),
      ...(this.marked && this.opts.arcade ? { lateWise: true } : {}),
      ...(this.opts.arcade ? { arcade: { clock: STRETCH_CLOCK, ...(this.marked ? { aim: true } : {}), ...(this.gold ? {} : { ftOld: true }), ...(this.opts.flow ? { flow: true } : {}), ...(this.opts.plays ? { plays: true } : {}), ...(this.opts.stunts ? { stunts: true } : {}), ...(this.opts.guard ? { guard: true } : {}), ...(this.like ? { like: true } : {}) } } : {}),
      start: { q: e.per + 1, left: e.left, score, fouls: [Math.min(4, e.sides[0].tf), Math.min(4, e.sides[1].tf)], off: e.ball, pf, energy },
    });
    this.mark9 = { key: `${keyOf(this.hoop)}:false`, trips: this.hoop.trips, off: this.hoop.offTeam, score: [...score] };
  }

  /** Put the stretch into the engine's box score. At the horn the engine moves to the next period. */
  settle() {
    const h = this.hoop;
    if (!h || !this.from) return;
    // (The ball goes to the other side of whoever had it last.)
    applyPlayed(this.live.sim, this.read(h, (1 - h.offTeam) as 0 | 1));
    this.stand = { game: takeStand(this.live.sim), ...(this.gold ? { gold: true as const } : {}) };
    this.hoop = null;
    this.from = null;
  }

  /** The stretch so far, as what it does to the engine's game. */
  private read(h: HoopSim, ball: 0 | 1): Played {
    const from = this.from!;
    this.log(h);
    const left = Math.max(0, h.gclock / HZ);
    const played = Math.max(0, from.left - left);
    const rows = ([0, 1] as const).map((t) => {
      // Everyone's seconds, scaled so five men's minutes are exactly the time that came off the clock.
      const total = h.box[t].reduce((a, b) => a + b.sec, 0) || 1;
      return h.box[t].map((b, k) => [...ADD.map((key) => b[key] as number), b.pf - from.pf[t][k]!, (b.sec / total) * played * 5]);
    }) as [number[][], number[][]];
    return {
      map: [[...this.map[0]], [...this.map[1]]],
      rows,
      made: [h.score[0] - from.score[0], h.score[1] - from.score[1]],
      tf: [h.fouls[0], h.fouls[1]],
      left,
      ball,
      trips: h.trips,
      log: [...this.trips],
    };
  }

  /**
   * The ball has changed hands or a basket has gone in: write the stretch down as it stands. True = there is something
   * new for `keep`. (Not between free throws, so a reload never loses one.)
   */
  mark(): boolean {
    const h = this.hoop;
    // (His own shot is written down as it leaves his hands, as a miss: closing on a miss doesn't give him the ball again. If it
    // drops or he gets the board, the next mark says so.)
    const up = !!h && h.ball.state === "shot" && h.offTeam === this.me;
    if (!h || h.phase === "final" || h.ft || (!up && h.gclock <= HZ / 2)) return false;
    const key = `${keyOf(h)}:${up}`;
    if (key === this.mark9.key) return false;
    // (A basket that still has to be taken out: the ball is the other side's.)
    const scored = h.trips === this.mark9.trips && h.offTeam === this.mark9.off && h.score[h.offTeam] > this.mark9.score[h.offTeam];
    // (The engine's game with the stretch so far in it, and then as it was again: it is not settled yet.)
    const e = this.live.sim;
    const before = takeStand(e);
    applyPlayed(e, this.read(h, (scored || up ? 1 - h.offTeam : h.offTeam) as 0 | 1));
    this.stand = { game: takeStand(e), five: ([0, 1] as const).map((t) => h.ents.filter((x) => x.team === t).map((x) => this.map[t][x.ri]!)) as [number[], number[]], ...(this.gold ? { gold: true as const } : {}) };
    putStand(e, before);
    this.mark9 = { key, trips: h.trips, off: h.offTeam, score: [h.score[0], h.score[1]] };
    return true;
  }

  /** Put what has been played into the save. */
  keep(save: NbaSave) {
    const l = save.live;
    if (l && l.gid === this.g.id && this.stand) l.stand = this.stand;
  }

  /** The played trips join the engine's play list, so the write-up reads the whole game. */
  private log(h: HoopSim) {
    const from = this.from;
    if (!from) return;
    let [hs, as] = from.score;
    // (From the first basket each time: the running score is counted up with them.)
    const q = this.live.sim.per + 1;
    const out: PlayEvent[] = [];
    for (const ev of h.events) {
      if (ev.k !== "make" && ev.k !== "ft") continue;
      const who = h.ents[ev.e]!;
      const pts = ev.k === "make" ? ev.pts : ev.made ? 1 : 0;
      if (who.team === 0) hs += pts;
      else as += pts;
      const e: PlayEvent = { n: this.live.sim.n, q, t: 0, s: who.team, k: ev.k === "make" ? "make" : "ft", hs, as };
      if (ev.k === "make") e.z = ev.pts === 3 ? 2 : ev.kind === "jumper" ? 1 : 0;
      else e.v = pts;
      out.push(e);
    }
    this.trips = out;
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

const keyOf = (h: HoopSim) => `${h.trips}:${h.offTeam}:${h.score[0]}:${h.score[1]}`;

/** Book a finished played game and play the rest of the day. Returns the game's id for its box score. */
export function bookPlayed(save: NbaSave, game: PlayedGame): number | null {
  const g = save.games.find((x) => x.id === game.g.id && x.hs === undefined);
  delete save.live;
  if (!g || !game.over) return null;
  const res = applyResult(save, g, game.result(), { notes: report(game.live) });
  simDay(save, { mine: { g, hurt: res.hurt } });
  return g.id;
}
