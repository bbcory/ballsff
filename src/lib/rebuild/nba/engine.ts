/**
 * Rebuild NBA — the game engine. One possession at a time, five against five.
 *
 * Who shoots comes from usage, what he shoots from his tendencies, whether it goes in from his
 * skill against the man guarding him and the rim protection behind that man. Turnovers, fouls,
 * free throws, blocks, rebounds and assists are all credited to players, so the box score, the
 * score and the play list always agree. Everything random comes from one seeded stream, so the
 * same game with the same coaching moves always plays out the same way (a game can't be rerolled).
 *
 * Every tuning number lives in TUNE; realism.ts holds the real-league targets they are tuned to.
 */
import { makeRng, type Rng } from "../../games/rng";
import type { BoxLine, NPlayer } from "./types";

export const TUNE = {
  /** Seconds a trip up the floor takes (uniform between lo and hi), and after a steal or long rebound. */
  possLo: 7.85,
  possHi: 21.95,
  breakMul: 0.55,
  /** Extra seconds after an offensive rebound. */
  putbackLo: 3,
  putbackHi: 9,
  /** Chance a trip ends in a turnover, and how much the defense's hands move it. */
  tov: 0.122,
  tovSteal: 0.0045,
  stealShare: 0.585,
  offFoulShare: 0.11,
  /** Chance of a shooting foul with no shot counted, of a foul on the floor, and of a foul on a made shot by spot. */
  shootFoul: 0.075,
  floorFoul: 0.075,
  and1: [0.078, 0.022, 0.011] as readonly number[],
  threeFoulShare: 0.06,
  /** Make chance: base + (skill − center) × slope, for rim, mid-range and threes. */
  rimBase: 0.632,
  rimSlope: 0.0046,
  rimCenter: 80,
  midBase: 0.412,
  midSlope: 0.0032,
  midCenter: 80,
  threeBase: 0.3505,
  threeSlope: 1 / 300,
  threeCenter: 77,
  /** What defense takes away: the man on the ball, and the rim protection behind him. */
  manD: 0.0018,
  rimD: 0.0026,
  /** Team defense: the five's feel and athleticism (help, rotations, closeouts). */
  helpD: 0.0013,
  helpMid: 68,
  /** A shooter's feel (shot selection) and, at the rim, his athleticism. */
  iqO: 0.0007,
  athO: 0.0008,
  /** Running after a steal or a long rebound beats a set defense; scoring lets the other team set up. */
  breakLift: 0.055,
  setDrop: 0.008,
  /** Open looks: assisted shots go in a little more. */
  assistLift: 0.012,
  /** Blocks on missed shots by spot (rim, mid, three), scaled by the defense's shot blocking. */
  block: [0.3, 0.095, 0.028] as readonly number[],
  /** Offensive rebound chance when both sides rebound equally well. */
  orb: 0.268,
  ftOrb: 0.115,
  /** Misses that go out of bounds or to nobody in particular (no player gets the rebound). */
  teamReb: 0.12,
  /** Free throws run a touch better than the skill map alone. */
  ftLift: 0.012,
  /** Assist chance on a make by spot, before the shooter's own shot creation and his teammates' passing. */
  assist: [0.59, 0.41, 0.87] as readonly number[],
  /** Home floor, tired legs, a back-to-back. */
  home: 0.0085,
  stintTire: 0.0016,
  /** Past eleven straight minutes legs really go: shooting drops this much a minute, and the man he's guarding gains part of it. Coaches never leave anyone out that long; a person might. */
  deadLegs: 0.006,
  b2b: 0.008,
  /** A hot or cold night: each player's shooting swings game to game, and so does the whole team's. */
  formPlayer: 0.02,
  formTeam: 0.006,
  /** Momentum: each unanswered point lifts the hot team's shooting a touch (a timeout resets it). */
  run: 0.0006,
  runMax: 12,
  /** League-average lineup sums the engine reads each lineup against (measured from the starting league by the realism script). */
  orbAvg: 5.24,
  drbAvg: 5.32,
  foulAvg: 5.24,
  blkAvg: 4.91,
  stlMid: 63,
  rimMid: 70,
  pdfMid: 70,
  pasAvg: 0.73,
  /** How steeply rebounds, steals and blocks go to the best at them (smaller = steeper). */
  orbDiv: 32,
  drbDiv: 37,
  stlDiv: 26,
  blkDiv: 23,
  /**
   * The blocks mend (`blk2`): a great shot blocker counted twice, raising his team's chance on every miss and then taking
   * most of those blocks, so the best sent back five a night. Here the best are less far ahead, and one man lifts his
   * team's chance by half as much (`blk2Avg` is the usual five's sum on this footing).
   */
  blk2Div: 26,
  blk2Mix: 0.5,
  blk2Avg: 4.8,
  blk2Cap: 1.6,
  /**
   * The fouls mend (`ft2`): the men who live at the line got two free throws too few a game, because drawing fouls
   * barely separated one man from another (the best 1.4 times the usual man; in real games about twice). The man whose
   * rating is `ft2Mid` draws as many as before the mend's footing of 1; every `ft2Div` points above multiply it by e.
   */
  ft2Mid: 39,
  ft2Div: 32,
  /** The most one man can be multiplied, so the very best don't run past fifteen a night. */
  ft2Cap: 2.3,
  pasPow: 2.8,
  /** A team with a big lead eases off; a team far behind presses (keeps blowouts from snowballing). */
  ease: 0.0024,
  easeFrom: 5,
  easeMax: 0.046,
  /** Garbage time: lead needed with 8 and 4 minutes left. */
  garbage8: 23,
  garbage4: 17,
};

/** Box-score columns kept per player during a game (see BX in types.ts; index 0 holds seconds until the end). */
const S_SEC = 1;
const S_PTS = 2;
const S_FGM = 3;
const S_FGA = 4;
const S_TPM = 5;
const S_TPA = 6;
const S_FTM = 7;
const S_FTA = 8;
const S_ORB = 9;
const S_DRB = 10;
const S_AST = 11;
const S_STL = 12;
const S_BLK = 13;
const S_TOV = 14;
const S_PF = 15;
const S_PM = 16;
const S_GS = 17;

export interface SideInput {
  /** Team index in the league. */
  t: number;
  /** Players dressed for the game (healthy), and each one's index in the league's player list. */
  pl: NPlayer[];
  idx: number[];
  /** The rotation: 24 two-minute slots, five players each (indexes into pl). */
  grid: number[][];
  /** Closing five, and the end of the bench for garbage time. */
  close: number[];
  deep: number[];
  /** Everyone dressed, best first (who comes in when someone can't play). */
  order: number[];
  /** Coach settings, each −2…2: tempo and how hard the offense hunts threes. */
  pace: number;
  three: number;
  /** Lifts from coaching and system fit, in make-chance points (0.004 = +0.4%). */
  offB: number;
  defB: number;
  /** Second night of a back-to-back. */
  b2b?: boolean;
  /** Game plan: run more through this player (index into pl), and double-team that one (index into the other side's pl). */
  feed?: number;
  dbl?: number;
  /** Past eras: how much longer a trip took back then (1 = today; read from the home side). */
  slow?: number;
}

/** One line of the play list. */
export interface PlayEvent {
  /** Possession number, period (1–4, 5+ = overtime) and seconds left in it. */
  n: number;
  q: number;
  t: number;
  /** 0 = home, 1 = away (the side the event belongs to). */
  s: 0 | 1;
  /**
   * make / miss (z = 0 rim, 1 mid, 2 three), ft (v = made), tov, stl-less tov, foul, reb (v: 1 = offensive),
   * sub, timeout, period (end of a period), run.
   */
  k: "make" | "miss" | "ft" | "tov" | "foul" | "reb" | "sub" | "to" | "per" | "tip";
  /** Player (index into that side's pl), and a second player: assist, block, steal. */
  p?: number;
  p2?: number;
  z?: number;
  v?: number;
  hs: number;
  as: number;
}

/** A coaching move during a live game. */
export type CoachAct =
  /** `back`: the bench takes over again at that man's next rest (new look). */
  | { k: "sub"; out: number; in: number; back?: 1 }
  /** Keep them in: your five stays until you say otherwise. */
  | { k: "keep" }
  | { k: "auto" }
  /** `fit`: set from the new look's bench, where what it is worth depends on the two fives on the floor (`FIT`). */
  | { k: "pace"; v: number; fit?: boolean }
  | { k: "three"; v: number; fit?: boolean }
  /** Your man `d` takes their man `on`, wherever the positions would put him; null = back to position (`GUARD`). */
  | { k: "guard"; to: { d: number; on: number } | null }
  | { k: "timeout" }
  | { k: "feed"; p: number | null }
  | { k: "dbl"; p: number | null }
  | { k: "foul"; v: boolean }
  /** A set play for the next trip: who takes it and from where (0 rim, 1 mid, 2 three). */
  | { k: "call"; p: number; z: 0 | 1 | 2 };

/**
 * The bench's own choices (new look, coaching by hand). Never used by a game the computer plays or simulates: they come into it only
 * through the coach's moves, which are saved with the game.
 *
 * GUARD: what your chosen defender takes off their man's chance (`take`, more by each point of the defense that fits him over `mid`, less for each
 * inch too many or too few past `give`), and what it costs: he fouls more and his legs go sooner (`legs`, seconds a trip).
 * FIT: what a step of tempo or threes is worth to the five that suits it, and costs the five that does not.
 */
export const GUARD = { take: 0.045, per: 0.002, mid: 74, tall: 0.008, give: 2, foul: 1.35, legs: 5 };
export const FIT = { pace: 0.008, athletes: 6, three: 0.012, shoot: 0.035, defend: 8, spot: 0.355, two: 0.004 };

interface EP {
  use: number;
  t3: number;
  rim: number;
  fd: number;
  mRim: number;
  mMid: number;
  m3: number;
  ftp: number;
  tovM: number;
  pas: number;
  create: number;
  orbW: number;
  drbW: number;
  stlW: number;
  blkW: number;
  pdf: number;
  idf: number;
  foulW: number;
  size: number;
  form: number;
  ovr: number;
  iq: number;
  ath: number;
}

interface Side {
  inp: SideInput;
  ep: EP[];
  /** Box lines, one per dressed player. */
  st: number[][];
  on: number[];
  /** Seconds each player has been on the floor since he last sat. */
  stint: number[];
  score: number;
  q: number[];
  tf: number;
  to: number;
  run: number;
  form: number;
  hold: boolean;
  /** Set while your five only lasts until the next rest of the man you put in. */
  back?: { i: number; per: number } | undefined;
  feed: number | null;
  dbl: number | null;
  foulLate: boolean;
  call: { p: number; z: 0 | 1 | 2 } | null;
  /** Just came out of a timeout: the next trip runs something drawn up on the board. */
  ato: boolean;
  pace: number;
  three: number;
  /** The bench's choices: there only once one is made (a kept game's stand is compared key for key). */
  fit?: { pace?: boolean; three?: boolean };
  guard?: { d: number; on: number } | null;
  // Lineup sums, refreshed on every substitution.
  useSum: number;
  orbSum: number;
  drbSum: number;
  stlAvg: number;
  blkSum: number;
  rimProt: number;
  pasAvg: number;
  foulSum: number;
  help: number;
  slot: number;
}

function prep(p: NPlayer, rng: Rng): EP {
  const a = p.a;
  const td = p.td;
  return {
    use: Math.max(8, td.us),
    t3: td.t3 / 100,
    rim: td.rim / 100,
    fd: Math.min(2.3, Math.max(0.35, 0.38 + td.fd / 60)),
    mRim: TUNE.rimBase + (a.ins - TUNE.rimCenter) * TUNE.rimSlope,
    mMid: TUNE.midBase + (a.mid - TUNE.midCenter) * TUNE.midSlope,
    m3: TUNE.threeBase + (a.tp - TUNE.threeCenter) * TUNE.threeSlope,
    ftp: Math.min(0.95, Math.max(0.4, 0.45 + (a.ft - 35) * 0.00746 + TUNE.ftLift)),
    tovM: Math.min(1.75, Math.max(0.5, 1 + (70 - a.hnd) * 0.011 + (70 - a.iq) * 0.004)),
    pas: Math.pow(Math.max(30, a.pas) / 70, TUNE.pasPow),
    create: Math.min(0.2, Math.max(-0.14, (td.us - 50) * 0.0034 + (a.hnd - 70) * 0.0022)),
    orbW: Math.exp((a.orb - 60) / TUNE.orbDiv),
    drbW: Math.exp((a.drb - 60) / TUNE.drbDiv),
    stlW: Math.exp((a.stl - 60) / TUNE.stlDiv),
    blkW: Math.exp((a.blk - 55) / TUNE.blkDiv),
    pdf: a.pdf,
    idf: a.idf,
    foulW: 0.75 + (p.ht - 72) * 0.035 + Math.max(0, 70 - a.iq) * 0.008,
    size: ["PG", "SG", "SF", "PF", "C"].indexOf(p.p) * 10 + p.ht,
    form: rng.normal() * TUNE.formPlayer,
    ovr: p.ovr,
    iq: a.iq,
    ath: a.ath,
  };
}

const PERIOD = 720;
const OT = 300;

export interface GameResult {
  hs: number;
  as: number;
  ot: number;
  q: [number[], number[]];
  hl: BoxLine[];
  al: BoxLine[];
  poss: number;
}

/** Past 1.7 a man's pull to the line grows at a third of the pace, up to the cap. */
const softly = (x: number, cap: number) => Math.min(cap, x <= 1.7 ? x : 1.7 + (x - 1.7) / 3);

export class NGameSim {
  /** Only kept, never read by the game. Shots a pass set up, "side:passer>shooter": [went in, missed]. */
  fed: Record<string, [number, number]> = {};
  /** The last shot from the floor in the fourth quarter or later (p2 = who set it up). */
  lastShot?: { s: 0 | 1; p: number; p2?: number };
  readonly rng: Rng;
  readonly sides: [Side, Side];
  /** Period (0-based), seconds left in it, possessions played, who has the ball, whether it's over. */
  per = 0;
  left = PERIOD;
  n = 0;
  ball: 0 | 1 = 0;
  done = false;
  log: PlayEvent[] | null;
  private fast = false;
  private brk = false;
  private afterMake = false;
  private tipped: 0 | 1 = 0;
  /**
   * The seconds before a late foul and the last half second of a period are put in somebody's minutes. Only a career game in the new look
   * asks for it: minutes tire men, so asked for everywhere it would change what every league's simmed games come to.
   */
  declare private readonly whole?: boolean;
  private slow = 1;
  /** Seconds in a period: 12 minutes, or shorter for school games (Career mode). */
  private readonly plen: number;

  /** Career school games only (both left out everywhere else): fouls that put a man out (6), seconds in an overtime (300). */
  declare readonly foulOut?: number;
  declare readonly ot?: number;
  /** The blocks mend: set only when a save asks for it. */
  declare readonly blk2?: boolean;
  declare readonly ft2?: boolean;

  constructor(home: SideInput, away: SideInput, seed: number, opts: { log?: boolean; neutral?: boolean; mins?: number; foulOut?: number; ot?: number; whole?: boolean; blk2?: boolean; ft2?: boolean } = {}) {
    // (Only where asked for, as `foulOut`: a kept game's stand is compared key for key, so one begun before this existed must not gain a key.)
    if (opts.whole) this.whole = true;
    if (opts.foulOut) this.foulOut = opts.foulOut;
    if (opts.ot) this.ot = opts.ot;
    if (opts.blk2) this.blk2 = true;
    if (opts.ft2) this.ft2 = true;
    this.rng = makeRng(seed);
    this.plen = opts.mins ? (opts.mins / 4) * 60 : PERIOD;
    this.left = this.plen;
    this.slow = home.slow ?? 1;
    this.log = opts.log ? [] : null;
    const mk = (inp: SideInput, isHome: boolean): Side => {
      const ep = inp.pl.map((p) => prep(p, this.rng));
      if (this.blk2) ep.forEach((e, i) => (e.blkW = Math.exp((inp.pl[i]!.a.blk - 55) / TUNE.blk2Div)));
      if (this.ft2) ep.forEach((e, i) => (e.fd = softly(Math.max(0.35, Math.exp((inp.pl[i]!.td.fd - TUNE.ft2Mid) / TUNE.ft2Div)), TUNE.ft2Cap)));
      const st = inp.pl.map((_, i) => {
        const row = new Array<number>(18).fill(0);
        row[0] = inp.idx[i]!;
        return row;
      });
      return {
        inp,
        ep,
        st,
        on: [],
        stint: inp.pl.map(() => 0),
        score: 0,
        q: [0],
        tf: 0,
        to: 7,
        run: 0,
        form: this.rng.normal() * TUNE.formTeam + (isHome && !opts.neutral ? TUNE.home : 0) - (inp.b2b ? TUNE.b2b : 0) + inp.offB,
        hold: false,
        feed: inp.feed ?? null,
        dbl: inp.dbl ?? null,
        foulLate: true,
        call: null,
        ato: false,
        pace: inp.pace,
        three: inp.three,
        useSum: 0,
        orbSum: 0,
        drbSum: 0,
        stlAvg: 60,
        blkSum: 0,
        rimProt: 70,
        pasAvg: 1,
        foulSum: 1,
        help: 68,
        slot: -1,
      };
    };
    this.sides = [mk(home, true), mk(away, false)];
    for (const s of this.sides) {
      this.setLineup(s, s.inp.grid[0] ?? s.inp.order.slice(0, 5));
      for (const i of s.on) s.st[i]![S_GS] = 1;
    }
    this.ball = this.rng.next() < 0.5 ? 0 : 1;
    this.tipped = this.ball;
    this.ev({ k: "tip", s: this.ball });
  }

  // ------------------------------------------------------------ lineups

  private setLineup(s: Side, five: number[]) {
    const prev = s.on;
    const next = five.slice(0, 5);
    // Biggest last, so slot k on offense is guarded by slot k on defense.
    next.sort((a, b) => s.ep[a]!.size - s.ep[b]!.size);
    for (const i of prev) if (!next.includes(i)) s.stint[i] = 0;
    s.on = next;
    this.sums(s);
  }

  private sums(s: Side) {
    let use = 0;
    let orb = 0;
    let drb = 0;
    let stl = 0;
    let blk = 0;
    let pas = 0;
    let foul = 0;
    let rimMax = 0;
    let rimAvg = 0;
    let help = 0;
    for (const i of s.on) {
      const e = s.ep[i]!;
      const u = e.use * (s.feed === i ? 1.3 : 1);
      use += u;
      orb += e.orbW;
      drb += e.drbW;
      stl += s.inp.pl[i]!.a.stl;
      blk += e.blkW;
      pas += e.pas;
      foul += e.foulW;
      help += e.iq * 0.55 + e.ath * 0.45;
      const rp = e.idf * 0.6 + s.inp.pl[i]!.a.blk * 0.4;
      rimAvg += rp;
      if (rp > rimMax) rimMax = rp;
    }
    s.useSum = use;
    s.orbSum = orb;
    s.drbSum = drb;
    s.stlAvg = stl / 5;
    s.blkSum = blk;
    s.pasAvg = pas / 5;
    s.foulSum = foul;
    s.help = help / 5;
    s.rimProt = rimMax * 0.6 + (rimAvg / 5) * 0.4;
  }

  private canPlay(s: Side, i: number): boolean {
    return s.st[i]![S_PF]! < (this.foulOut ?? 6);
  }

  /** School games: a man already out who is still on the floor (until the next whistle) is not given another; a teammate is. */
  private eligible(s: Side, i: number): number {
    return this.foulOut && !this.canPlay(s, i) ? (s.on.find((j) => this.canPlay(s, j)) ?? i) : i;
  }

  /** Foul trouble: sit a player with too many for this point of the game, unless it's winning time. */
  private inTrouble(s: Side, i: number): boolean {
    const pf = s.st[i]![S_PF]!;
    if (this.per >= 3) return pf >= (this.foulOut ?? 6) - 1 && this.left > 360 && this.per === 3;
    return pf >= this.per + 2;
  }

  private fill(s: Side, want: number[], closing: boolean): number[] {
    const out: number[] = [];
    for (const i of want) if (this.canPlay(s, i) && (closing || !this.inTrouble(s, i)) && !out.includes(i)) out.push(i);
    if (out.length < 5) {
      // Next best available, same half of the floor first (guard for guard, big for big).
      const need = want.filter((i) => !out.includes(i));
      for (const gone of need) {
        const big = s.ep[gone]!.size >= 20 + 79;
        let pick = -1;
        for (const j of s.inp.order) {
          if (out.includes(j) || !this.canPlay(s, j) || (!closing && this.inTrouble(s, j))) continue;
          const jb = s.ep[j]!.size >= 20 + 79;
          if (jb === big) {
            pick = j;
            break;
          }
          if (pick < 0) pick = j;
        }
        if (pick >= 0) out.push(pick);
      }
      for (const j of s.inp.order) {
        if (out.length >= 5) break;
        if (!out.includes(j) && this.canPlay(s, j)) out.push(j);
      }
    }
    return out.slice(0, 5);
  }

  private rotate() {
    const SHIFT = 360;
    const margin = this.sides[0].score - this.sides[1].score;
    const late = this.per >= 3;
    const slot = this.per >= 4 ? 24 + this.per : this.per * 6 + Math.min(5, Math.floor((this.plen - this.left) / (this.plen / 6)));
    for (let k = 0; k < 2; k++) {
      const s = this.sides[k]!;
      const lead = k === 0 ? margin : -margin;
      const garbage = this.per === 3 && ((this.left <= 480 && Math.abs(lead) >= TUNE.garbage8) || (this.left <= 240 && Math.abs(lead) >= TUNE.garbage4));
      const closing = (late && this.left <= 300 && Math.abs(lead) <= 9) || this.per >= 4;
      const key = garbage ? 100 : closing ? 101 : slot;
      const broken = s.on.some((i) => !this.canPlay(s, i)) || (!closing && s.on.some((i) => this.inTrouble(s, i)));
      // His next rest: a shift of six minutes played, the quarter over, or he's off already.
      if (s.hold && s.back && (this.per !== s.back.per || !s.on.includes(s.back.i) || s.stint[s.back.i]! >= SHIFT)) {
        s.hold = false;
        s.back = undefined;
        s.slot = -1;
      }
      if (s.hold) {
        if (broken) this.swap(s, this.fill(s, s.on, true));
        continue;
      }
      if (key === s.slot && !broken) continue;
      s.slot = key;
      const want = garbage ? s.inp.deep : closing ? s.inp.close : (s.inp.grid[Math.min(23, slot)] ?? s.inp.close);
      this.swap(s, this.fill(s, want, closing));
    }
  }

  private swap(s: Side, five: number[]) {
    if (five.length < 5) return;
    const same = five.every((i) => s.on.includes(i));
    if (same) return;
    if (this.log) {
      const side = (s === this.sides[0] ? 0 : 1) as 0 | 1;
      const outs = s.on.filter((i) => !five.includes(i));
      const ins = five.filter((i) => !s.on.includes(i));
      for (let i = 0; i < ins.length; i++) this.ev({ k: "sub", s: side, p: ins[i]!, p2: outs[i] ?? -1 });
    }
    this.setLineup(s, five);
  }

  /** Career: send on whoever the rotation has out there now, before the next trip (the same change `step` would make). */
  sendOn() {
    this.rotate();
  }

  /** Career: one man stays off for another a little longer (he is waiting at the table). */
  trade(side: 0 | 1, out: number, inn: number) {
    const s = this.sides[side];
    if (s.on.includes(out) && !s.on.includes(inn)) this.swap(s, s.on.map((i) => (i === out ? inn : i)));
  }

  /**
   * Career: who the rotation would have on the floor at another moment (seconds left, own lead), and why, moving nobody.
   * `pf` stands in for one player's fouls while a stretch is being played by hand.
   */
  planned(side: 0 | 1, left: number, lead: number, pf?: { i: number; n: number }): { on: number[]; why: "plan" | "closing" | "garbage" } {
    const s = this.sides[side];
    const was = this.left;
    const row = pf ? s.st[pf.i]! : null;
    const fouls = row ? row[S_PF]! : 0;
    this.left = left;
    if (row) row[S_PF] = pf!.n;
    const garbage = this.per === 3 && ((left <= 480 && Math.abs(lead) >= TUNE.garbage8) || (left <= 240 && Math.abs(lead) >= TUNE.garbage4));
    const closing = (this.per >= 3 && left <= 300 && Math.abs(lead) <= 9) || this.per >= 4;
    const slot = this.per >= 4 ? 24 + this.per : this.per * 6 + Math.min(5, Math.floor((this.plen - left) / (this.plen / 6)));
    const want = garbage ? s.inp.deep : closing ? s.inp.close : (s.inp.grid[Math.min(23, slot)] ?? s.inp.close);
    const on = this.fill(s, want, !garbage && closing);
    this.left = was;
    if (row) row[S_PF] = fouls;
    return { on, why: garbage ? "garbage" : closing ? "closing" : "plan" };
  }

  // ------------------------------------------------------------ coaching

  /** A coaching move by one side (0 = home). Returns false if it can't be done. */
  act(side: 0 | 1, a: CoachAct): boolean {
    const s = this.sides[side];
    switch (a.k) {
      case "sub": {
        if (!s.on.includes(a.out) || s.on.includes(a.in) || !this.canPlay(s, a.in)) return false;
        s.hold = true;
        s.back = a.back ? { i: a.in, per: this.per } : undefined;
        const five = s.on.map((i) => (i === a.out ? a.in : i));
        if (this.log) this.ev({ k: "sub", s: side, p: a.in, p2: a.out });
        this.setLineup(s, five);
        return true;
      }
      case "keep":
        s.back = undefined;
        return true;
      case "auto":
        s.hold = false;
        s.back = undefined;
        s.slot = -1;
        return true;
      case "pace":
        s.pace = Math.max(-2, Math.min(2, a.v));
        if (a.fit) (s.fit ??= {}).pace = true;
        return true;
      case "three":
        s.three = Math.max(-2, Math.min(2, a.v));
        if (a.fit) (s.fit ??= {}).three = true;
        return true;
      case "guard":
        s.guard = a.to;
        return true;
      case "feed":
        s.feed = a.p;
        this.sums(s);
        return true;
      case "dbl":
        s.dbl = a.p;
        return true;
      case "call":
        if (!s.on.includes(a.p)) return false;
        s.call = { p: a.p, z: a.z };
        return true;
      case "foul":
        s.foulLate = a.v;
        return true;
      case "timeout": {
        if (s.to <= 0) return false;
        s.to--;
        this.sides[1 - side]!.run = 0;
        s.ato = true;
        for (const i of s.on) s.stint[i] = Math.max(0, s.stint[i]! - 100);
        this.ev({ k: "to", s: side });
        return true;
      }
    }
  }

  // ------------------------------------------------------------ the game

  private ev(e: Partial<PlayEvent> & { k: PlayEvent["k"]; s: 0 | 1 }) {
    if (!this.log) return;
    this.log.push({ n: this.n, q: this.per + 1, t: Math.max(0, Math.round(this.left)), hs: this.sides[0].score, as: this.sides[1].score, ...e });
  }

  private pickBy(s: Side, w: (e: EP, i: number) => number, skip = -1): number {
    let total = 0;
    for (const i of s.on) if (i !== skip) total += w(s.ep[i]!, i);
    let r = this.rng.next() * total;
    for (const i of s.on) {
      if (i === skip) continue;
      r -= w(s.ep[i]!, i);
      if (r <= 0) return i;
    }
    return s.on[s.on.length - 1 === skip ? 0 : s.on.length - 1]!;
  }

  private score(o: Side, d: Side, pts: number, who: number) {
    o.score += pts;
    o.q[o.q.length - 1]! += pts;
    o.st[who]![S_PTS]! += pts;
    for (const i of o.on) o.st[i]![S_PM]! += pts;
    for (const i of d.on) d.st[i]![S_PM]! -= pts;
    o.run += pts;
    d.run = 0;
  }

  /** What tonight's two fives on the floor say about tempo and threes for a side, each -1…1 (above 0: more suits it). */
  lean(side: 0 | 1): { pace: number; three: number } {
    const [a, b] = [this.sides[side], this.sides[1 - side]!];
    return { pace: this.legsOver(a, b), three: this.shootsOver(a, b) };
  }

  /** Your five on the floor as defenders for their man, best first: what each would take off his chance (`GUARD`). */
  takers(side: 0 | 1, on: number): { d: number; v: number }[] {
    const [a, b] = [this.sides[side], this.sides[1 - side]!];
    return a.on.map((d) => ({ d, v: this.takes(a, d, b, on) })).sort((x, y) => y.v - x.v);
  }

  /** What `d` as his chosen defender takes off their man's chance (`GUARD`): inside defense counts against a big man, outside against the rest. */
  private takes(def: Side, d: number, off: Side, on: number): number {
    const man = off.inp.pl[on]!;
    const skill = man.p === "C" || man.p === "PF" ? def.ep[d]!.idf : def.ep[d]!.pdf;
    return GUARD.take + (skill - GUARD.mid) * GUARD.per - Math.max(0, Math.abs(def.inp.pl[d]!.ht - man.ht) - GUARD.give) * GUARD.tall;
  }

  /** Which five is the more athletic, -1…1. */
  private legsOver(a: Side, b: Side): number {
    const of = (s: Side) => s.on.reduce((n, i) => n + s.ep[i]!.ath, 0) / Math.max(1, s.on.length);
    return Math.max(-1, Math.min(1, (of(a) - of(b)) / FIT.athletes));
  }

  /** How well five shoot it from out there against how well the other five guard it, -1…1. */
  private shootsOver(a: Side, b: Side): number {
    // (The three best shooters: they are the ones who take them.)
    const shot = a.on.map((i) => a.ep[i]!.m3).sort((x, y) => y - x).slice(0, 3).reduce((n, v) => n + v, 0) / 3;
    const guard = b.on.reduce((n, i) => n + b.ep[i]!.pdf, 0) / Math.max(1, b.on.length);
    return Math.max(-1, Math.min(1, (shot - FIT.spot) / FIT.shoot - (guard - TUNE.pdfMid) / FIT.defend));
  }

  private foulOn(d: Side, guard: number): number {
    // Usually the man guarding the ball; otherwise whoever fouls most (bigs, mostly).
    const who = this.eligible(d, this.rng.next() < 0.55 ? guard : this.pickBy(d, (e) => e.foulW));
    d.st[who]![S_PF]!++;
    d.tf++;
    return who;
  }

  private freeThrows(o: Side, d: Side, who: number, n: number, os: 0 | 1): boolean {
    const e = o.ep[who]!;
    let lastMade = true;
    for (let i = 0; i < n; i++) {
      o.st[who]![S_FTA]!++;
      const made = this.rng.next() < e.ftp + e.form * 0.3;
      if (made) {
        o.st[who]![S_FTM]!++;
        this.score(o, d, 1, who);
      }
      this.ev({ k: "ft", s: os, p: who, v: made ? 1 : 0 });
      lastMade = made;
    }
    return lastMade;
  }

  /** Rebound after a miss. True = the offense kept it. */
  private rebound(o: Side, d: Side, os: 0 | 1, chance: number): boolean {
    const O = o.orbSum / TUNE.orbAvg;
    const D = d.drbSum / TUNE.drbAvg;
    const p = Math.min(0.5, Math.max(0.08, (chance * 2 * O) / (O + D)));
    if (this.rng.next() < TUNE.teamReb) return this.rng.next() < p;
    if (this.rng.next() < p) {
      const who = this.pickBy(o, (e) => e.orbW);
      o.st[who]![S_ORB]!++;
      this.ev({ k: "reb", s: os, p: who, v: 1 });
      return true;
    }
    const who = this.pickBy(d, (e) => e.drbW);
    d.st[who]![S_DRB]!++;
    this.ev({ k: "reb", s: (1 - os) as 0 | 1, p: who, v: 0 });
    return false;
  }

  /** One chance to score. Returns true when the offense keeps the ball (offensive rebound). */
  private chance(os: 0 | 1, late: number): boolean {
    const o = this.sides[os];
    const d = this.sides[1 - os]!;
    const rng = this.rng;
    const clutch = this.per >= 3 && this.left <= 300 && Math.abs(o.score - d.score) <= 6;
    // Who finishes the trip.
    const call = o.call && o.on.includes(o.call.p) ? o.call : null;
    o.call = null;
    // A called play usually gets to the man it's for; sometimes the defense takes it away.
    const run = call !== null && rng.next() < 0.84;
    const who = run ? call.p : this.pickBy(o, (e, i) => e.use * (o.feed === i ? 1.3 : 1) * (clutch ? 0.6 + e.ovr / 160 + (e.ovr >= 88 ? 0.35 : 0) : 1));
    const e = o.ep[who]!;
    const slot = o.on.indexOf(who);
    // (A chosen defender takes his man; whoever that leaves takes the chosen one's.)
    const usual = d.on[slot] ?? d.on[0]!;
    const set = d.guard && d.on.includes(d.guard.d) && o.on.includes(d.guard.on) ? d.guard : null;
    const guard = !set ? usual : who === set.on ? set.d : usual === set.d ? (d.on[o.on.indexOf(set.on)] ?? usual) : usual;
    const stopping = !!set && who === set.on;
    if (stopping) d.stint[set.d]! += GUARD.legs;
    const g = d.ep[guard]!;
    const doubled = d.dbl === who;

    // Floor foul (before the shot). In the bonus it's two shots.
    if (rng.next() < TUNE.floorFoul * (d.foulSum / TUNE.foulAvg) * (stopping ? GUARD.foul : 1)) {
      const f = this.foulOn(d, guard);
      this.ev({ k: "foul", s: (1 - os) as 0 | 1, p: f });
      if (d.tf >= 5) {
        this.freeThrows(o, d, who, 2, os);
        return false;
      }
    }

    // Turnover.
    const tovP = TUNE.tov * e.tovM * (1 + (d.stlAvg - TUNE.stlMid) * TUNE.tovSteal * 2.2) * (doubled ? 1.25 : 1) * (1 + (o.fit?.pace ? 0 : o.pace * 0.02));
    if (rng.next() < tovP) {
      o.st[who]![S_TOV]!++;
      const r = rng.next();
      if (r < TUNE.stealShare) {
        const st = this.pickBy(d, (x) => x.stlW);
        d.st[st]![S_STL]!++;
        this.fast = true;
        this.ev({ k: "tov", s: os, p: who, p2: st });
      } else {
        if (r > 1 - TUNE.offFoulShare) o.st[this.eligible(o, who)]![S_PF]!++;
        this.ev({ k: "tov", s: os, p: who });
      }
      return false;
    }

    // Shot selection.
    let t3 = e.t3 + 0.008 + o.three * 0.025;
    if (late === 3) t3 = Math.max(t3, 0.75);
    if (run) t3 = call.z === 2 ? 0.93 : 0.04;
    const isThree = rng.next() < Math.min(0.95, Math.max(0, t3));
    const z = isThree ? 2 : rng.next() < (run ? (call.z === 0 ? 0.9 : 0.1) : e.rim) ? 0 : 1;

    // Shooting foul with no shot counted.
    const foulP = TUNE.shootFoul * e.fd * (z === 0 ? 1.45 : z === 1 ? 0.55 : TUNE.threeFoulShare * 10) * (d.foulSum / TUNE.foulAvg) * (stopping ? GUARD.foul : 1);
    if (rng.next() < foulP) {
      const f = this.foulOn(d, guard);
      this.ev({ k: "foul", s: (1 - os) as 0 | 1, p: f });
      const made = this.freeThrows(o, d, who, z === 2 ? 3 : 2, os);
      if (made) return false;
      return this.rebound(o, d, os, TUNE.ftOrb);
    }

    // Does he have help: a passer finds him.
    const base = TUNE.assist[z]!;
    const helper = this.pickBy(o, (x) => x.pas, who);
    const astP = Math.min(0.97, Math.max(0.05, (base - e.create * (z === 2 ? 0.45 : 1)) * (0.62 + 0.38 * Math.min(1.6, (o.pasAvg * 5 - e.pas) / 4 / TUNE.pasAvg))));
    const assisted = rng.next() < astP;

    // Does it go in.
    const legs = (v: number) => Math.max(0, v - 660) * (TUNE.deadLegs / 60);
    const tired = Math.max(0, o.stint[who]! - 420) * (TUNE.stintTire / 60) + legs(o.stint[who]!) - legs(d.stint[guard]!) * 0.8;
    let p = z === 0 ? e.mRim : z === 1 ? e.mMid : e.m3;
    p += e.form + o.form - d.inp.defB + Math.min(TUNE.runMax, o.run) * TUNE.run - tired;
    const ahead = o.score - d.score;
    if (ahead > TUNE.easeFrom) p -= Math.min(TUNE.easeMax, (ahead - TUNE.easeFrom) * TUNE.ease);
    else if (ahead < -TUNE.easeFrom) p += Math.min(TUNE.easeMax, (-ahead - TUNE.easeFrom) * TUNE.ease) * 0.5;
    p -= (g.pdf - TUNE.pdfMid) * TUNE.manD * (z === 0 ? 0.5 : 1);
    if (z === 0) p -= (d.rimProt - TUNE.rimMid) * TUNE.rimD;
    else if (z === 1) p -= (d.rimProt - TUNE.rimMid) * TUNE.rimD * 0.3;
    p += (e.iq - 70) * TUNE.iqO + (z === 0 ? (e.ath - 70) * TUNE.athO : 0) - (d.help - TUNE.helpMid) * TUNE.helpD;
    if (this.brk) p += TUNE.breakLift;
    else if (this.afterMake) p -= TUNE.setDrop;
    if (assisted) p += TUNE.assistLift;
    if (stopping) p -= this.takes(d, guard, o, who);
    // (Tempo and threes as set from the bench: worth something to the five it suits, on both ends.)
    if (o.fit?.pace) p += o.pace * FIT.pace * this.legsOver(o, d);
    if (d.fit?.pace) p -= d.pace * FIT.pace * this.legsOver(d, o);
    if (o.fit?.three) p += o.three * (z === 2 ? FIT.three : -FIT.two) * this.shootsOver(o, d);
    if (doubled) p -= 0.035;
    else if (d.dbl !== null && d.dbl !== who) p += 0.012;
    // Everyone in the building knows who it's going to.
    if (run) p -= 0.012;
    if (o.ato) p += 0.07;
    o.ato = false;
    if (late === 2) p -= 0.03;
    // Winning time: the team behind plays with urgency, the team ahead gets tight.
    if (clutch && this.left <= 180) p += ahead < 0 ? 0.022 : ahead > 0 ? -0.012 : 0;
    const made = rng.next() < p;
    const st = o.st[who]!;
    st[S_FGA]!++;
    if (assisted) (this.fed[`${os}:${helper}>${who}`] ??= [0, 0])[made ? 0 : 1]++;
    if (this.per >= 3) this.lastShot = { s: os, p: who, ...(assisted ? { p2: helper } : {}) };
    if (isThree) st[S_TPA]!++;
    if (made) {
      st[S_FGM]!++;
      if (isThree) st[S_TPM]!++;
      this.score(o, d, isThree ? 3 : 2, who);
      if (assisted) o.st[helper]![S_AST]!++;
      this.ev({ k: "make", s: os, p: who, z, ...(assisted ? { p2: helper } : {}) });
      if (rng.next() < TUNE.and1[z]! * e.fd * (d.foulSum / TUNE.foulAvg)) {
        const f = this.foulOn(d, guard);
        this.ev({ k: "foul", s: (1 - os) as 0 | 1, p: f });
        const ok = this.freeThrows(o, d, who, 1, os);
        if (!ok) return this.rebound(o, d, os, TUNE.ftOrb);
      }
      return false;
    }
    // Miss: maybe blocked, then the rebound.
    let blocker = -1;
    const wall = this.blk2 ? Math.min(TUNE.blk2Cap, 1 + (d.blkSum / TUNE.blk2Avg - 1) * TUNE.blk2Mix) : Math.min(2.6, d.blkSum / TUNE.blkAvg);
    if (rng.next() < TUNE.block[z]! * wall) {
      blocker = this.pickBy(d, (x) => x.blkW);
      d.st[blocker]![S_BLK]!++;
    }
    this.ev({ k: "miss", s: os, p: who, z, ...(blocker >= 0 ? { p2: blocker } : {}) });
    const kept = this.rebound(o, d, os, TUNE.orb * (blocker >= 0 ? 0.85 : 1) * (z === 2 ? 0.93 : 1.04));
    if (!kept && z === 2 && rng.next() < 0.22) this.fast = true;
    return kept;
  }

  /** Play one possession (one team's trip, with any offensive rebounds). */
  step() {
    if (this.done) return;
    this.rotate();
    const os = this.ball;
    const o = this.sides[os];
    const d = this.sides[1 - os]!;
    const rng = this.rng;
    this.n++;
    const lastPer = this.per >= 3;
    const lead = o.score - d.score;
    let late = 0;
    let t = (TUNE.possLo + rng.next() * (TUNE.possHi - TUNE.possLo)) * (1 - (o.pace + d.pace * 0.35) * 0.022) * this.slow;
    this.brk = this.fast;
    if (this.fast) t *= TUNE.breakMul;
    this.fast = false;
    if (lastPer && this.left <= 130) {
      if (lead > 0) t = Math.max(t, 16 + rng.next() * 7);
      else if (lead < 0) {
        t = 4 + rng.next() * 7;
        late = lead <= -3 ? 3 : 1;
      }
      // The team ahead gets fouled on purpose late.
      if (lead > 0 && lead <= 9 && this.left <= 32 && d.foulLate) {
        const who = this.pickBy(o, (e) => e.use);
        const f = this.eligible(d, this.pickBy(d, (e) => e.foulW));
        d.st[f]![S_PF]!++;
        d.tf++;
        // (The clock runs until the foul: the ten on the floor are on it.)
        const burn = 2 + rng.next() * 3;
        if (this.whole) this.onFloor(Math.min(burn, this.left));
        this.left -= burn;
        this.ev({ k: "foul", s: (1 - os) as 0 | 1, p: f });
        const ok = this.freeThrows(o, d, who, 2, os);
        if (!ok) this.rebound(o, d, os, 0.06);
        this.ball = (1 - os) as 0 | 1;
        this.clock(0);
        return;
      }
    }
    if (t >= this.left) {
      t = this.left;
      if (late === 0) late = 2;
    }
    const before = o.score;
    let kept = this.chance(os, late);
    this.brk = false;
    let used = t;
    let guard = 0;
    while (kept && used < this.left && guard++ < 6) {
      used += TUNE.putbackLo + rng.next() * (TUNE.putbackHi - TUNE.putbackLo);
      kept = this.chance(os, 0);
    }
    this.afterMake = o.score > before;
    this.ball = (1 - os) as 0 | 1;
    this.clock(Math.min(used, this.left));
  }

  /** Seconds that went by with these ten on the floor. */
  private onFloor(used: number) {
    for (const s of this.sides) {
      for (const i of s.on) {
        s.st[i]![S_SEC]! += used;
        s.stint[i]! += used;
      }
    }
  }

  private clock(used: number) {
    this.onFloor(used);
    this.left -= used;
    if (this.left > 0.5) return;
    // (Under half a second is the horn, and theirs too.)
    if (this.whole && this.left > 0) this.onFloor(this.left);
    // End of a period.
    const [h, a] = this.sides;
    this.ev({ k: "per", s: 0 });
    if (this.per >= 3 && h.score !== a.score) {
      this.done = true;
      return;
    }
    this.per++;
    this.left = this.per >= 4 ? (this.ot ?? OT) : this.plen;
    for (const s of this.sides) {
      s.q.push(0);
      s.tf = 0;
      s.run = 0;
      if (this.per === 2) for (let i = 0; i < s.stint.length; i++) s.stint[i] = 0;
      if (this.per >= 4) s.to = Math.max(s.to, 2);
    }
    // Alternate the opening possession (quarters two and three go to the team that lost the tip).
    this.ball = this.per >= 4 ? (this.rng.next() < 0.5 ? 0 : 1) : this.per === 1 || this.per === 2 ? ((1 - this.tipped) as 0 | 1) : this.tipped;
  }

  /**
   * Playable basketball (play/franchise.ts) played the rest of this period by hand and has added its score and
   * stats to the sides: sound the horn and go on to the next period (or end the game).
   */
  closePeriod() {
    if (this.whole && this.left > 0) this.onFloor(this.left);
    this.left = 0;
    this.clock(0);
  }

  runAll(): GameResult {
    let guard = 0;
    while (!this.done && guard++ < 2000) this.step();
    return this.result();
  }

  /** Seconds played so far by a player (index into that side's pl). */
  secondsOf(side: 0 | 1, i: number): number {
    return this.sides[side].st[i]![S_SEC]!;
  }
  line(side: 0 | 1, i: number): number[] {
    return this.sides[side].st[i]!;
  }

  result(): GameResult {
    const lines = (s: Side): BoxLine[] =>
      s.st
        .filter((r) => r[S_SEC]! > 0)
        .map((r) => {
          const out = r.slice();
          out[S_SEC] = Math.round((r[S_SEC]! / 60) * 10) / 10;
          return out;
        });
    const [h, a] = this.sides;
    return { hs: h.score, as: a.score, ot: Math.max(0, this.per - 3 - (this.done ? 0 : 1)), q: [h.q.slice(), a.q.slice()], hl: lines(h), al: lines(a), poss: this.n };
  }
}
