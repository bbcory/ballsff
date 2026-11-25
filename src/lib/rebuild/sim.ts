/**
 * Rebuild — the play-by-play game engine. Pure and seeded: the same two
 * lineups and the same seed always produce the same game.
 *
 * Every game is simulated one snap at a time, even an instant sim, so the
 * score, the box score and the play list always agree. Each snap is decided by
 * the specific players involved: the pass rush against the line, the receiver
 * against the man covering him, the back against the run defense. Numbers are
 * tuned so league-wide results land on real NFL averages (see realism.ts).
 */
import type { Rng } from "../games/rng";
import type { Lineup } from "./depth";
import type { Player, StatLine } from "./types";

// ---------------------------------------------------------------- shapes

export type PlayKind =
  | "run"
  | "pass"
  | "inc"
  | "sack"
  | "int"
  | "fum"
  | "scr"
  | "fg"
  | "fgx"
  | "punt"
  | "ko"
  | "xp"
  | "xpx"
  | "two"
  | "twox"
  | "pen"
  | "kneel"
  | "safety"
  | "end"
  | "turnover";

export interface PlayLog {
  /** Quarter (5+ = overtime) and seconds left in it when the snap happened. */
  q: number;
  t: number;
  /** Offense: 0 home, 1 away. */
  o: 0 | 1;
  /** Down and distance (0 for kicks), yard line from the offense's own goal (0–100). */
  dn: number;
  tg: number;
  yl: number;
  k: PlayKind;
  y: number;
  txt: string;
  /** Score after the play [home, away]; set on scoring plays only. */
  s?: [number, number];
  /** Touchdown on this play. */
  td?: boolean;
}

export interface TeamBox {
  pts: number;
  q: number[];
  fd: number;
  yds: number;
  py: number;
  ry: number;
  plays: number;
  to: number;
  pen: number;
  peny: number;
  top: number;
  d3c: number;
  d3a: number;
  sacks: number;
}

export interface GameResult {
  hs: number;
  as: number;
  ot: boolean;
  team: [TeamBox, TeamBox];
  /** Stat lines for every player who recorded something, by player id. */
  players: Record<string, StatLine>;
  /** Player id → side (0 home, 1 away), for box-score grouping. */
  side: Record<string, 0 | 1>;
  plays?: PlayLog[];
}

export interface SimOptions {
  /** Keep the play-by-play list (the user's games; other games skip it to stay small). */
  keepPlays?: boolean;
  /** Playoff game: overtime never ends in a tie. */
  playoff?: boolean;
  /** Neutral field (Super Bowl): no home-field edge. */
  neutral?: boolean;
}

// ---------------------------------------------------------------- tuning

/** Every number the engine is tuned with, in one place (realism.ts checks them). */
export const TUNE = {
  homeEdge: 1.6,
  /** QB passing ratings below this count at qbSqueeze per point (see Q). */
  qbFloor: 76,
  qbSqueeze: 0.4,
  form: 6.5,
  passBase: 0.53,
  sackBase: 0.064,
  sackSlope: 0.03,
  pressureBase: 0.2,
  scrambleBase: 0.22,
  comp: { s: 0.785, m: 0.6, d: 0.41 },
  intBase: { s: 0.013, m: 0.022, d: 0.04 },
  depthShare: { WR: [0.55, 0.28, 0.17], TE: [0.7, 0.24, 0.06], RB: [0.93, 0.06, 0.01] } as Record<string, [number, number, number]>,
  air: { s: [-3, 9], m: [10, 19], d: [20, 10] },
  yac: { s: 3.9, m: 2.7, d: 3.8 },
  runMean: 4.9,
  runSd: 2.9,
  stuffBase: 0.17,
  breakBase: 0.06,
  fumbleBase: 0.012,
  penOff: 0.032,
  penDef: 0.026,
  playTime: 6,
  huddle: 32,
  hurry: 13,
  milk: 39,
  fgCenter: 52,
  fgScale: 5.4,
  touchback: 0.62,
};

// ---------------------------------------------------------------- helpers

const A = (p: Player | undefined, k: keyof Player["a"], fallback = 55) => (p?.a[k] ?? fallback) as number;

/**
 * A quarterback's passing ratings with the bottom squeezed: below TUNE.qbFloor
 * each point counts less. Real backup QBs lose games, but not every game —
 * linear ratings made teams starting a backup average 1–2 wins.
 */
const Q = (p: Player | undefined, k: keyof Player["a"], fallback = 55) => {
  const v = A(p, k, fallback);
  return v >= TUNE.qbFloor ? v : TUNE.qbFloor - (TUNE.qbFloor - v) * TUNE.qbSqueeze;
};
const avg = (xs: number[]) => (xs.length ? xs.reduce((t, x) => t + x, 0) / xs.length : 60);
const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
const logit = (p: number) => Math.log(p / (1 - p));
const sigmoid = (x: number) => 1 / (1 + Math.exp(-x));

/** "Josh Allen" → "J.Allen" (the way play-by-play sheets print names). */
export function shortName(n: string): string {
  const parts = n.trim().split(/\s+/);
  if (parts.length < 2) return n;
  const first = parts[0] as string;
  const rest = parts.slice(1).filter((w) => !/^(jr\.?|sr\.?|ii|iii|iv|v)$/i.test(w));
  return `${first[0]}.${rest.join(" ") || parts[1]}`;
}

const yardText = (n: number) => (n === 1 || n === -1 ? `${n} yard` : `${n} yards`);

/** Ratings each unit brings to the field (computed once per game). */
interface Units {
  passBlock: number;
  runBlock: number;
  passRush: number;
  runStop: number;
  coverage: number;
  qbPocket: number;
  /** This game's offensive form (rating points), applied to the QB's throws too. */
  form: number;
}

function units(l: Lineup, home: boolean, neutral: boolean, rng: Rng): Units {
  const edge = home && !neutral ? TUNE.homeEdge : 0;
  // Game-day form: every unit has better and worse days (keeps upsets at real NFL rates).
  const offForm = rng.normal() * TUNE.form;
  const defForm = rng.normal() * TUNE.form;
  const ol = [...l.OT, ...l.IOL];
  const pb = ol.map((p) => A(p, "pbk"));
  const rb = ol.map((p) => A(p, "rbk"));
  const te = l.TE[0];
  const passBlock = 0.72 * avg(pb) + 0.28 * Math.min(...pb, 99) + edge + offForm;
  const runBlock = 0.85 * (0.75 * avg(rb) + 0.25 * Math.min(...rb, 99)) + 0.15 * A(te, "rbk") + edge + offForm;
  const rush = [...l.EDGE.map((p) => Math.max(A(p, "prf"), A(p, "prp")) * 0.85 + 0.15 * Math.min(A(p, "prf"), A(p, "prp"))), ...l.IDL.map((p) => 0.6 * A(p, "prp") + 0.4 * A(p, "prf"))];
  const passRush = 0.32 * (rush[0] ?? 60) + 0.32 * (rush[1] ?? 60) + 0.18 * (rush[2] ?? 60) + 0.18 * (rush[3] ?? 60) + edge + defForm;
  const runStop = 0.4 * avg(l.IDL.map((p) => A(p, "rsh"))) + 0.3 * avg(l.EDGE.map((p) => A(p, "rsh"))) + 0.3 * avg(l.LB.map((p) => 0.5 * A(p, "tak") + 0.5 * A(p, "rsh"))) + edge + defForm;
  const coverage = 0.55 * avg(l.CB.map((p) => 0.5 * A(p, "man") + 0.5 * A(p, "zon"))) + 0.3 * avg(l.S.map((p) => A(p, "zon"))) + 0.15 * avg(l.LB.map((p) => A(p, "zon"))) + edge + defForm;
  const qb = l.QB;
  const qbPocket = 0.5 * Q(qb, "tup") + 0.3 * Q(qb, "awr") + 0.2 * Q(qb, "elu") + offForm;
  return { passBlock, runBlock, passRush, runStop, coverage, qbPocket, form: offForm };
}

// ---------------------------------------------------------------- engine

class Game {
  rng: Rng;
  L: [Lineup, Lineup];
  U: [Units, Units];
  opts: SimOptions;
  score: [number, number] = [0, 0];
  q = 1;
  clock = 900;
  off: 0 | 1 = 0;
  yl = 25;
  down = 1;
  togo = 10;
  timeouts: [number, number] = [3, 3];
  over = false;
  ot = false;
  receivedFirst: 0 | 1 = 0;
  otPossessions = 0;
  team: [TeamBox, TeamBox];
  stats: Record<string, StatLine> = {};
  side: Record<string, 0 | 1> = {};
  plays: PlayLog[] = [];
  driveStartClock = 0;
  twoMinWarned = false;

  constructor(home: Lineup, away: Lineup, rng: Rng, opts: SimOptions) {
    this.rng = rng;
    this.L = [home, away];
    this.U = [units(home, true, !!opts.neutral, rng), units(away, false, !!opts.neutral, rng)];
    this.opts = opts;
    const box = (): TeamBox => ({ pts: 0, q: [0, 0, 0, 0], fd: 0, yds: 0, py: 0, ry: 0, plays: 0, to: 0, pen: 0, peny: 0, top: 0, d3c: 0, d3a: 0, sacks: 0 });
    this.team = [box(), box()];
  }

  // ------------------------------------------------ stats

  stat(p: Player | undefined, side: 0 | 1, k: keyof StatLine, v = 1) {
    if (!p) return;
    const line = (this.stats[p.id] ??= {});
    (line[k] as number | undefined) = ((line[k] as number | undefined) ?? 0) + v;
    this.side[p.id] = side;
  }

  maxStat(p: Player, side: 0 | 1, k: "rl" | "wl" | "fgl", v: number) {
    const line = (this.stats[p.id] ??= {});
    if ((line[k] ?? -99) < v) line[k] = v;
    this.side[p.id] = side;
  }

  log(k: PlayKind, y: number, txt: string, extra: Partial<PlayLog> = {}) {
    if (!this.opts.keepPlays) return;
    this.plays.push({ q: this.q, t: Math.max(0, Math.round(this.clock)), o: this.off, dn: this.down, tg: this.togo, yl: Math.round(this.yl), k, y, txt, ...extra });
  }

  get d(): 0 | 1 {
    return this.off === 0 ? 1 : 0;
  }

  /** Points the offense trails by (negative = leads). */
  get deficit() {
    return this.score[this.d] - this.score[this.off];
  }

  /** Seconds left in the half (or game in the second half). */
  get halfLeft() {
    if (this.q <= 2) return (2 - this.q) * 900 + this.clock;
    if (this.q <= 4) return (4 - this.q) * 900 + this.clock;
    return this.clock;
  }

  get late() {
    return this.q === 4 || this.q >= 5;
  }

  // ------------------------------------------------ clock

  /** Burn clock after a snap. `running` = the clock keeps going until the next snap. */
  tick(running: boolean, outOfBounds = false) {
    const playTime = TUNE.playTime + this.rng.int(3) - 1;
    this.team[this.off].top += playTime;
    this.clock -= playTime;
    let between = 0;
    if (running || (outOfBounds && !this.oobStops())) {
      between = this.tempo();
      if (outOfBounds) between = Math.min(between, 18);
      // The team that needs time calls a timeout.
      if (between > 6 && this.wantsTimeout()) between = 0;
    }
    // Two-minute warning stops the clock once a half.
    const before = this.clock;
    this.clock -= between;
    this.team[this.off].top += Math.max(0, Math.min(between, before));
    if ((this.q === 2 || this.q === 4) && !this.twoMinWarned && before > 120 && this.clock <= 120) {
      this.clock = Math.max(this.clock, 120);
      this.twoMinWarned = true;
    }
  }

  oobStops() {
    return (this.q === 2 && this.clock <= 120) || (this.q >= 4 && this.clock <= 300);
  }

  tempo() {
    const lead = -this.deficit;
    if (this.halfLeft <= 120 && lead <= 0 && (this.q === 2 || this.late)) return TUNE.hurry;
    if (this.late && lead < -8 && this.clock < 600) return TUNE.hurry + 6;
    if (this.late && lead > 0 && this.clock < 420) return TUNE.milk;
    return TUNE.huddle + this.rng.int(7) - 3;
  }

  wantsTimeout(): boolean {
    // Offense in a late drive while trailing or tied.
    if (this.timeouts[this.off] > 0 && this.halfLeft <= 120 && this.deficit >= 0 && (this.q === 2 || this.late) && this.halfLeft > 8) {
      this.timeouts[this.off]--;
      return true;
    }
    // Defense trailing late saves time while the offense runs the clock.
    if (this.timeouts[this.d] > 0 && this.late && this.deficit < 0 && this.halfLeft <= 150 && this.halfLeft > 5) {
      this.timeouts[this.d]--;
      return true;
    }
    return false;
  }

  // ------------------------------------------------ flow

  run(): GameResult {
    this.receivedFirst = this.rng.next() < 0.5 ? 0 : 1;
    this.kickoff(this.receivedFirst === 0 ? 1 : 0);
    let guard = 0;
    while (!this.over && guard++ < 600) {
      if (this.clock <= 0) {
        this.endQuarter();
        continue;
      }
      this.snap();
    }
    const [h, a] = this.score;
    const out: GameResult = { hs: h, as: a, ot: this.ot, team: this.team, players: this.stats, side: this.side };
    if (this.opts.keepPlays) out.plays = this.plays;
    return out;
  }

  endQuarter() {
    if (this.q === 2) {
      this.log("end", 0, "End of first half");
      this.q = 3;
      this.clock = 900;
      this.timeouts = [3, 3];
      this.twoMinWarned = false;
      this.kickoff(this.receivedFirst);
      return;
    }
    if (this.q === 4 || this.q >= 5) {
      const tied = this.score[0] === this.score[1];
      if (!tied) {
        this.over = true;
        this.log("end", 0, "End of game");
        return;
      }
      if (this.q >= 5 && !this.opts.playoff) {
        this.over = true;
        this.log("end", 0, "End of overtime — tie");
        return;
      }
      this.startOvertime();
      return;
    }
    this.log("end", 0, `End of ${this.q === 1 ? "first" : "third"} quarter`);
    this.q++;
    this.clock = 900;
  }

  startOvertime() {
    this.ot = true;
    this.q++;
    this.clock = this.opts.playoff ? 900 : 600;
    this.timeouts = [2, 2];
    // The opening kickoff makes this 0 (first possession under way).
    this.otPossessions = -1;
    this.twoMinWarned = false;
    this.log("end", 0, `Overtime${this.q > 5 ? ` (period ${this.q - 4})` : ""}`);
    const receiver: 0 | 1 = this.rng.next() < 0.5 ? 0 : 1;
    this.kickoff(receiver === 0 ? 1 : 0);
  }

  /** Overtime: both teams get a possession; after that, a lead ends it. */
  checkOvertimeEnd() {
    if (!this.ot || this.over) return;
    if (this.otPossessions >= 2 && this.score[0] !== this.score[1]) {
      this.over = true;
      this.log("end", 0, "End of game (overtime)");
    }
  }

  newPossession(team: 0 | 1, yl: number) {
    if (this.ot) {
      this.otPossessions++;
      this.checkOvertimeEnd();
    }
    this.off = team;
    this.yl = clamp(yl, 1, 99);
    this.down = 1;
    this.togo = Math.min(10, 100 - this.yl);
  }

  kickoff(kicking: 0 | 1) {
    const receiving: 0 | 1 = kicking === 0 ? 1 : 0;
    const K = this.L[kicking].K;
    const savedOff = this.off;
    this.off = kicking;
    // Onside kick when trailing late.
    const trail = this.score[receiving] - this.score[kicking];
    if (this.late && this.clock < 150 && trail > 0 && trail <= 16) {
      const got = this.rng.next() < 0.1;
      this.log("ko", 0, `${shortName(K.n)} onside kick ${got ? "recovered by the kicking team" : "recovered by the return team"}`);
      this.tick(false);
      this.off = savedOff;
      this.newPossession(got ? kicking : receiving, got ? 55 : 45);
      return;
    }
    let yl = 35;
    let txt = `${shortName(K.n)} kicks off, touchback`;
    if (this.rng.next() > TUNE.touchback + (A(K, "kpw") - 80) * 0.006) {
      const ret = Math.round(clamp(20 + this.rng.normal() * 7 + this.rng.next() * 8, 8, 60));
      yl = ret;
      if (this.rng.next() < 0.004) {
        this.off = receiving;
        this.log("ko", 100, `Kickoff returned for a touchdown!`, { td: true });
        this.touchdown(receiving, null, null);
        return;
      }
      txt = `${shortName(K.n)} kicks off, returned to the ${ret > 50 ? "opponent " + (100 - ret) : ret}`;
      this.tick(false);
    }
    this.log("ko", 0, txt);
    this.off = savedOff;
    this.newPossession(receiving, yl);
  }

  // ------------------------------------------------ the snap

  snap() {
    const L = this.L[this.off];
    const U = this.U[this.off];
    const D = this.U[this.d];
    // End-of-half field goal with time running out.
    if (this.clock <= 6 && (this.q === 2 || (this.late && this.deficit >= 0 && this.deficit <= 3)) && this.fgDistance() <= this.fgRange() + 3) {
      this.fieldGoal();
      return;
    }
    if (this.shouldKneel()) {
      this.kneel();
      return;
    }
    if (this.down === 4) {
      const call = this.fourthDown();
      if (call === "punt") return this.punt();
      if (call === "fg") return this.fieldGoal();
    }
    // Penalties before the snap resolves.
    const pr = this.rng.next();
    if (pr < TUNE.penOff) return this.penalty(true);
    if (pr < TUNE.penOff + TUNE.penDef) return this.penalty(false);

    const passRate = this.passRate(L);
    if (this.clock <= 8 && this.late && this.deficit > 0 && this.deficit <= 8 && this.yl >= 45) return this.pass(L, U, D, true);
    if (this.rng.next() < passRate) this.pass(L, U, D, false);
    else this.runPlay(L, U, D);
  }

  passRate(L: Lineup): number {
    let p = TUNE.passBase;
    const { down, togo } = this;
    if (down === 1) p -= 0.04;
    if (down === 2) p += togo >= 7 ? 0.07 : togo <= 3 ? -0.12 : 0;
    if (down === 3) p = togo >= 5 ? 0.86 : togo <= 2 ? 0.42 : 0.68;
    if (down === 4) p = togo >= 3 ? 0.85 : 0.45;
    if (this.yl >= 97 && togo <= 3) p -= 0.15;
    const lead = -this.deficit;
    if (this.q >= 3 && lead <= -9) p += 0.14;
    if (this.late && lead >= 9) p -= 0.22;
    if (this.late && lead > 0 && this.clock < 300) p -= 0.18;
    if (this.halfLeft <= 120 && lead <= 0 && (this.q === 2 || this.late)) p = Math.max(p, 0.84);
    const qb = L.rating.get(L.QB.id) ?? L.QB.ovr;
    const rb = L.RB[0] ? (L.rating.get(L.RB[0].id) ?? L.RB[0].ovr) : 70;
    p += clamp((qb - rb) * 0.004, -0.06, 0.06);
    return clamp(p, 0.15, 0.95);
  }

  shouldKneel(): boolean {
    if (!this.late || this.deficit >= 0) return false;
    const downsLeft = 4 - this.down + 1;
    const defTo = this.timeouts[this.d];
    // Each kneel burns ~40s unless the defense stops the clock.
    const killable = 40 * Math.max(0, downsLeft - defTo) + 2 * Math.min(downsLeft, defTo);
    return this.halfLeft <= killable && this.halfLeft > 0;
  }

  kneel() {
    const QB = this.L[this.off].QB;
    this.stat(QB, this.off, "ra");
    this.stat(QB, this.off, "ry", -1);
    this.log("kneel", -1, `${shortName(QB.n)} kneels`);
    this.yl -= 1;
    this.team[this.off].plays++;
    this.advanceDown(-1);
    this.tick(true);
  }

  fgDistance() {
    return 100 - this.yl + 17;
  }

  fgRange() {
    const K = this.L[this.off].K;
    return 54 + (A(K, "kpw") - 80) * 0.3;
  }

  fourthDown(): "go" | "fg" | "punt" {
    const { togo, yl } = this;
    const deficit = this.deficit;
    const left = this.halfLeft;
    const inRange = this.fgDistance() <= this.fgRange();
    // Desperation: trailing late.
    if (this.late && deficit > 0) {
      if (deficit <= 3 && inRange) return "fg";
      if (left < 300 || (deficit > 8 && left < 600)) return "go";
    }
    // End of first half: kick if in range.
    if (this.q === 2 && left < 30) return inRange ? "fg" : "punt";
    if (togo <= 1 && yl >= 38) return "go";
    if (togo <= 2 && yl >= 45 && yl < 60 && this.rng.next() < 0.45) return "go";
    if (togo <= 2 && yl >= 60 && this.fgDistance() > 38) return "go";
    if (togo <= 4 && yl >= 64 && !inRange) return "go";
    if (togo <= 3 && yl >= 50 && yl < 64 && !inRange && this.rng.next() < 0.4) return "go";
    if (inRange) return "fg";
    return "punt";
  }

  // ------------------------------------------------ run

  runPlay(L: Lineup, U: Units, D: Units) {
    const r = this.rng.next();
    const qbRuns = A(L.QB, "spd") >= 82 ? 0.09 : A(L.QB, "spd") >= 76 ? 0.04 : 0.015;
    let carrier: Player = r < qbRuns ? L.QB : (L.RB[r < qbRuns + 0.64 * (1 - qbRuns) ? 0 : 1] ?? L.RB[0] ?? L.QB);
    if (this.rng.next() < 0.02 && L.WR[0]) carrier = L.WR[0];
    const skill = carrier === L.QB ? 0.4 * A(carrier, "spd") + 0.3 * A(carrier, "elu") + 0.3 * A(carrier, "acc") : 0.3 * A(carrier, "vis") + 0.25 * A(carrier, "elu") + 0.2 * A(carrier, "pow") + 0.15 * A(carrier, "acc") + 0.1 * A(carrier, "spd");
    const boxBonus = this.togo <= 2 ? 3 : 0;
    const edge = (U.runBlock - D.runStop - boxBonus) * 0.042 + (skill - 78) * 0.03;
    let yards: number;
    if (this.rng.next() < clamp(TUNE.stuffBase - 0.035 * edge, 0.06, 0.32)) {
      yards = -Math.round(this.rng.next() * 3);
    } else {
      yards = Math.round(TUNE.runMean + 0.9 * edge + this.rng.normal() * TUNE.runSd);
      yards = Math.max(yards, 0);
      if (this.rng.next() < clamp(TUNE.breakBase + 0.012 * edge + 0.0018 * (A(carrier, "spd") - 85), 0.01, 0.14)) {
        yards += 8 + Math.round(-Math.log(Math.max(1e-6, this.rng.next())) * (9 + (A(carrier, "spd") - 80) * 0.25));
      }
    }
    yards = Math.min(yards, 100 - this.yl);
    const side = this.off;
    const def = this.d;
    this.team[side].plays++;
    this.stat(carrier, side, "ra");
    this.stat(carrier, side, "ry", yards);
    this.maxStat(carrier, side, "rl", yards);
    this.team[side].ry += yards;
    this.team[side].yds += yards;
    const tackler = this.pickTackler(true);
    const name = shortName(carrier.n);
    // Fumble.
    if (this.rng.next() < TUNE.fumbleBase * Math.exp(-(A(carrier, "bsc", 75) - 75) * 0.04) && yards < 100 - this.yl) {
      this.yl += yards;
      const lost = this.rng.next() < 0.55;
      this.stat(tackler, def, "ff");
      if (lost) {
        this.stat(carrier, side, "fum");
        this.team[side].to++;
        this.log("fum", yards, `${name} runs for ${yardText(yards)}, FUMBLES, recovered by the defense`);
        this.tick(false);
        this.turnover(100 - this.yl);
        return;
      }
    }
    if (tackler && yards < 100 - this.yl) {
      this.stat(tackler, def, "tk");
      if (yards < 0) this.stat(tackler, def, "tfl");
    }
    this.gain(yards, carrier, "run", `${name} runs for ${yardText(yards)}${tackler && yards < 100 - this.yl ? ` (${shortName(tackler.n)})` : ""}`, this.rng.next() < 0.07);
  }

  pickTackler(run: boolean, cover?: Player): Player | undefined {
    const D = this.L[this.d];
    const r = this.rng.next();
    if (!run && cover && r < 0.55) return cover;
    if (run) {
      if (r < 0.45) return this.rng.pick(D.LB);
      if (r < 0.6) return this.rng.pick(D.S);
      if (r < 0.8) return this.rng.pick(D.IDL);
      if (r < 0.95) return this.rng.pick(D.EDGE);
      return this.rng.pick(D.CB);
    }
    if (r < 0.8) return this.rng.pick(D.S);
    return this.rng.pick(D.LB);
  }

  // ------------------------------------------------ pass

  pass(L: Lineup, U: Units, D: Units, hailMary: boolean) {
    const side = this.off;
    const def = this.d;
    const QB = L.QB;
    const DL = this.L[def];
    const qbName = shortName(QB.n);
    this.team[side].plays++;
    const rushEdge = D.passRush - U.passBlock;
    const pocket = (U.qbPocket - 75) * 0.015;
    const sackP = clamp(TUNE.sackBase * Math.exp(TUNE.sackSlope * rushEdge - pocket), 0.015, 0.16);
    const pressured = this.rng.next() < clamp(TUNE.pressureBase * Math.exp(0.035 * rushEdge), 0.08, 0.45);
    // Sack.
    if (this.rng.next() < sackP) {
      const loss = Math.round(clamp(4 + this.rng.next() * 6 + this.rng.normal(), 1, 14));
      const lossYds = Math.min(loss, this.yl);
      const r = this.rng.next();
      const sacker = r < 0.55 ? this.rng.pick(DL.EDGE) : r < 0.85 ? this.rng.pick(DL.IDL) : this.rng.pick(DL.LB);
      this.stat(QB, side, "sk");
      this.stat(QB, side, "sky", lossYds);
      this.stat(sacker, def, "sks");
      this.stat(sacker, def, "tk");
      this.stat(sacker, def, "tfl");
      this.team[def].sacks++;
      this.team[side].py -= lossYds;
      this.team[side].yds -= lossYds;
      if (this.rng.next() < 0.08 * Math.exp(-(Q(QB, "bsc", 70) - 70) * 0.03)) {
        this.stat(sacker, def, "ff");
        if (this.rng.next() < 0.5) {
          this.stat(QB, side, "fum");
          this.team[side].to++;
          this.yl -= lossYds;
          this.log("fum", -lossYds, `${qbName} sacked by ${shortName(sacker?.n ?? "")}, FUMBLES, recovered by the defense`);
          this.tick(false);
          if (this.yl <= 0) return this.touchdownByDefense();
          this.turnover(100 - this.yl);
          return;
        }
      }
      this.gain(-lossYds, null, "sack", `${qbName} sacked by ${shortName(sacker?.n ?? "")} for a loss of ${yardText(lossYds)}`, false);
      return;
    }
    // Scramble.
    if (pressured && !hailMary && this.rng.next() < TUNE.scrambleBase * clamp((A(QB, "spd") - 62) / 18, 0.15, 1.6)) {
      const yards = Math.min(100 - this.yl, Math.max(-1, Math.round(4 + (A(QB, "spd") - 75) * 0.15 + this.rng.normal() * 4 + (this.rng.next() < 0.08 ? 10 + this.rng.next() * 15 : 0))));
      this.stat(QB, side, "ra");
      this.stat(QB, side, "ry", yards);
      this.maxStat(QB, side, "rl", yards);
      this.team[side].ry += yards;
      this.team[side].yds += yards;
      const t = this.pickTackler(true);
      if (yards < 100 - this.yl) this.stat(t, def, "tk");
      this.gain(yards, QB, "scr", `${qbName} scrambles for ${yardText(yards)}`, this.rng.next() < 0.3);
      return;
    }
    // Throwaway under pressure.
    if (pressured && !hailMary && this.rng.next() < 0.12) {
      this.stat(QB, side, "pa");
      this.log("inc", 0, `${qbName} throws it away under pressure`);
      this.advanceDown(0);
      this.tick(false);
      return;
    }
    // Target and depth.
    const { target, cover, depth } = this.chooseTarget(L, DL, hailMary);
    const tName = shortName(target.n);
    const acc = depth === "s" ? Q(QB, "ths") : depth === "m" ? Q(QB, "thm") : Q(QB, "thd");
    const recWin =
      depth === "d" ? 0.45 * A(target, "spd") + 0.3 * A(target, "rte") + 0.25 * A(target, "rel") : 0.45 * A(target, "rte") + 0.3 * A(target, "rel") + 0.25 * A(target, "acc");
    const covSkill = cover ? (cover.p === "CB" ? 0.55 * A(cover, "man") + 0.25 * A(cover, "zon") + 0.2 * A(cover, "spd") : 0.6 * A(cover, "zon") + 0.25 * A(cover, "man") + 0.15 * A(cover, "spd")) : 55;
    const sep = (recWin - covSkill) * 0.01 + (depth === "d" ? -(D.coverage - 75) * 0.01 : 0);
    let lg = logit(TUNE.comp[depth]) + (acc + U.form - 76) * 0.013 + sep + (A(target, "cth") - 76) * 0.008 + (Q(QB, "awr") - 76) * 0.006;
    if (depth === "d") lg += (Q(QB, "thp") - 78) * 0.01;
    if (pressured) lg -= 0.55 - (Q(QB, "tup") - 75) * 0.01;
    if (hailMary) lg = logit(0.12);
    const pComp = sigmoid(lg);
    let pInt = TUNE.intBase[depth] * Math.exp(-(Q(QB, "awr") - 76) * 0.02 - (acc - 76) * 0.012 + (A(cover, "bsk", 60) - 70) * 0.018) * (pressured ? 1.55 : 1);
    if (hailMary) pInt = 0.15;
    this.stat(QB, side, "pa");
    this.stat(target, side, "tg");
    const roll = this.rng.next();
    if (roll < pInt) {
      const picker = this.rng.next() < 0.7 && cover ? cover : this.rng.pick(DL.S);
      this.stat(QB, side, "int");
      this.stat(picker, def, "dint");
      this.stat(picker, def, "pd");
      this.team[side].to++;
      const airAt = this.yl + this.airYards(depth);
      const spot = clamp(airAt, 1, 99);
      const ret = Math.round(clamp(this.rng.next() * 18 + this.rng.normal() * 4, 0, 100));
      const newYl = 100 - spot + ret;
      this.log("int", 0, `${qbName} pass ${depth === "d" ? "deep" : "short"} intended for ${tName} INTERCEPTED by ${shortName(picker?.n ?? "")}, returned ${yardText(ret)}`);
      this.tick(false);
      if (newYl >= 100 || this.rng.next() < 0.025) {
        this.stat(picker, def, "dtd");
        this.off = def;
        this.touchdown(def, null, null);
        return;
      }
      this.turnover(newYl);
      return;
    }
    if (roll < pInt + pComp * (1 - pInt)) {
      const air = this.airYards(depth);
      const yac = this.yacYards(depth, target);
      let yards = Math.min(100 - this.yl, air + yac);
      if (hailMary) yards = 100 - this.yl;
      this.stat(QB, side, "pc");
      this.stat(QB, side, "py", yards);
      this.stat(target, side, "rc");
      this.stat(target, side, "wy", yards);
      this.maxStat(target, side, "wl", yards);
      this.team[side].py += yards;
      this.team[side].yds += yards;
      const tackler = this.pickTackler(false, cover);
      if (yards < 100 - this.yl) this.stat(tackler, def, "tk");
      // Fumble after the catch.
      if (yards < 100 - this.yl && this.rng.next() < 0.004 * Math.exp(-(A(target, "bsc", 75) - 75) * 0.04)) {
        this.yl += yards;
        this.stat(target, side, "fum");
        this.stat(tackler, def, "ff");
        this.team[side].to++;
        this.log("fum", yards, `${qbName} pass to ${tName} for ${yardText(yards)}, FUMBLES, recovered by the defense`);
        this.tick(false);
        this.turnover(100 - this.yl);
        return;
      }
      const dir = this.rng.pick(["left", "middle", "right"]);
      const depthWord = depth === "s" ? "short" : depth === "m" ? "" : "deep";
      this.gain(yards, target, "pass", `${qbName} pass ${depthWord ? `${depthWord} ` : ""}${dir} to ${tName} for ${yardText(yards)}`, this.rng.next() < 0.17, QB);
      return;
    }
    if (cover && this.rng.next() < 0.38) this.stat(cover, def, "pd");
    this.log("inc", 0, `${qbName} pass ${depth === "d" ? "deep " : ""}incomplete to ${tName}${cover ? ` (${shortName(cover.n)})` : ""}`);
    this.advanceDown(0);
    this.tick(false);
  }

  chooseTarget(L: Lineup, DL: Lineup, hailMary: boolean): { target: Player; cover: Player | undefined; depth: "s" | "m" | "d" } {
    const pool: { p: Player; w: number; role: "WR" | "TE" | "RB"; cover: Player | undefined }[] = [];
    const q = (p: Player) => {
      const r = L.rating.get(p.id) ?? p.ovr;
      return (r / 80) ** 1.0;
    };
    const wrShares = [0.22, 0.18, 0.13];
    L.WR.slice(0, 3).forEach((p, i) => pool.push({ p, w: (wrShares[i] ?? 0.1) * q(p), role: "WR", cover: DL.CB[i] ?? DL.S[0] }));
    if (L.TE[0]) pool.push({ p: L.TE[0], w: 0.17 * q(L.TE[0]), role: "TE", cover: this.rng.next() < 0.5 ? DL.S[0] : DL.LB[0] });
    if (L.RB[0]) pool.push({ p: L.RB[0], w: 0.12 * q(L.RB[0]), role: "RB", cover: DL.LB[1] ?? DL.LB[0] });
    if (L.RB[1]) pool.push({ p: L.RB[1], w: 0.04 * q(L.RB[1]), role: "RB", cover: DL.LB[1] ?? DL.LB[0] });
    if (hailMary) {
      const wr = L.WR[0] ?? pool[0]?.p ?? L.QB;
      return { target: wr, cover: DL.S[0], depth: "d" };
    }
    const tot = pool.reduce((t, x) => t + x.w, 0);
    let r = this.rng.next() * tot;
    let pick = pool[0];
    for (const x of pool) {
      r -= x.w;
      if (r <= 0) {
        pick = x;
        break;
      }
    }
    const chosen = pick ?? { p: L.QB, role: "WR" as const, cover: undefined };
    let [s, m] = TUNE.depthShare[chosen.role] ?? [0.6, 0.27, 0.13];
    // Fast receivers and big arms go deep more; 3rd and long goes past the sticks.
    const deepTilt = ((A(chosen.p, "spd") - 85) * 0.004 + (A(L.QB, "thp") - 80) * 0.003) * (chosen.role === "RB" ? 0 : 1);
    s -= deepTilt;
    if (this.down === 3 && this.togo >= 8) {
      s -= 0.18;
      m += 0.12;
    }
    if (this.yl >= 90) {
      s += 0.15;
      m = Math.max(0, m - 0.05);
    }
    const r2 = this.rng.next();
    const depth = r2 < s ? "s" : r2 < s + m ? "m" : "d";
    return { target: chosen.p, cover: chosen.cover, depth: this.yl >= 85 && depth === "d" ? "m" : depth };
  }

  airYards(depth: "s" | "m" | "d"): number {
    const [lo, hi] = TUNE.air[depth] as [number, number];
    if (depth === "d") return Math.round(lo + -Math.log(Math.max(1e-6, this.rng.next())) * (hi - lo) * 0.7);
    return Math.round(lo + this.rng.next() * (hi - lo));
  }

  yacYards(depth: "s" | "m" | "d", r: Player): number {
    const skill = 0.4 * A(r, "yac", 70) + 0.35 * A(r, "spd") + 0.25 * A(r, "elu", 70);
    const mean = TUNE.yac[depth] * (1 + (skill - 78) * 0.015);
    let y = -Math.log(Math.max(1e-6, this.rng.next())) * Math.max(1, mean);
    if (this.rng.next() < 0.02 + (skill - 78) * 0.0015) y += 8 + this.rng.next() * 22;
    return Math.round(y);
  }

  // ------------------------------------------------ results

  /** Apply a gain from scrimmage: first downs, touchdowns, turnover on downs, clock. */
  gain(yards: number, ball: Player | null, kind: PlayKind, txt: string, oob: boolean, qb?: Player) {
    const side = this.off;
    const was3rd = this.down === 3;
    this.yl += yards;
    if (this.yl >= 100) {
      if (ball) {
        if (kind === "pass") {
          this.stat(ball, side, "wtd");
          this.stat(qb, side, "ptd");
        } else this.stat(ball, side, "rtd");
      }
      if (was3rd) {
        this.team[side].d3a++;
        this.team[side].d3c++;
      }
      this.team[side].fd++;
      this.log(kind, yards, `${txt}, TOUCHDOWN`, { td: true });
      this.tick(false);
      this.touchdown(side, ball, qb ?? null);
      return;
    }
    if (this.yl <= 0) {
      this.log("safety", yards, `${txt}, SAFETY`);
      this.tick(false);
      this.safety();
      return;
    }
    this.log(kind, yards, txt);
    this.advanceDown(yards);
    this.tick(kind !== "inc", oob);
  }

  advanceDown(yards: number) {
    const side = this.off;
    if (this.down === 3) this.team[side].d3a++;
    if (yards >= this.togo) {
      if (this.down === 3) this.team[side].d3c++;
      this.team[side].fd++;
      this.down = 1;
      this.togo = Math.min(10, 100 - this.yl);
      return;
    }
    this.togo -= yards;
    this.down++;
    if (this.down > 4) {
      this.log("turnover", 0, "Turnover on downs");
      this.turnover(100 - this.yl);
    }
  }

  turnover(newYl: number) {
    this.newPossession(this.d, newYl);
  }

  touchdown(side: 0 | 1, _ball: Player | null, _qb: Player | null) {
    this.addPoints(side, 6);
    this.off = side;
    // Extra point or two.
    const lead = this.score[side] - this.score[side === 0 ? 1 : 0];
    const goTwo = (this.late && [-2, -5, -10, 1, 5, -9, -16].includes(lead)) || (this.q >= 3 && lead === -2) || this.rng.next() < 0.035;
    const K = this.L[side].K;
    if (goTwo) {
      const ok = this.rng.next() < 0.47;
      if (ok) this.addPoints(side, 2);
      this.log(ok ? "two" : "twox", 0, `Two-point try ${ok ? "is GOOD" : "fails"}`, { s: [...this.score] as [number, number] });
    } else {
      const ok = this.rng.next() < clamp(0.94 + (A(K, "kac") - 80) * 0.004, 0.8, 0.995);
      this.stat(K, side, "xpa");
      if (ok) {
        this.stat(K, side, "xpm");
        this.addPoints(side, 1);
      }
      this.log(ok ? "xp" : "xpx", 0, `${shortName(K.n)} extra point ${ok ? "is good" : "is NO GOOD"}`, { s: [...this.score] as [number, number] });
    }
    if (this.overtimeScoreEnds()) return;
    if (this.clock <= 0 && (this.q === 2 || this.q >= 4)) return;
    this.kickoff(side);
  }

  /** Overtime: once the first possession is over, any score that breaks the tie ends the game. */
  overtimeScoreEnds(): boolean {
    if (!this.ot || this.otPossessions < 1 || this.score[0] === this.score[1]) return false;
    this.over = true;
    this.log("end", 0, "End of game (overtime)");
    return true;
  }

  touchdownByDefense() {
    const def = this.d;
    this.off = def;
    this.touchdown(def, null, null);
  }

  safety() {
    const def = this.d;
    this.addPoints(def, 2);
    if (this.overtimeScoreEnds()) return;
    // Free kick from the 20: the scoring team starts around its 40.
    this.newPossession(def, 40 + Math.round(this.rng.normal() * 5));
  }

  addPoints(side: 0 | 1, n: number) {
    this.score[side] += n;
    this.team[side].pts += n;
    const qi = Math.min(this.q, 5) - 1;
    const qs = this.team[side].q;
    while (qs.length <= qi) qs.push(0);
    qs[qi] = (qs[qi] ?? 0) + n;
  }

  fieldGoal() {
    const side = this.off;
    const K = this.L[side].K;
    const dist = this.fgDistance();
    const center = TUNE.fgCenter + (A(K, "kac") - 80) * 0.22 + (A(K, "kpw") - 80) * 0.18;
    const p = sigmoid((center - dist) / TUNE.fgScale);
    const ok = this.rng.next() < p;
    this.stat(K, side, "fga");
    if (ok) {
      this.stat(K, side, "fgm");
      this.maxStat(K, side, "fgl", dist);
      this.addPoints(side, 3);
    }
    this.log(ok ? "fg" : "fgx", 0, `${shortName(K.n)} ${dist}-yard field goal ${ok ? "is GOOD" : "is NO GOOD"}`, ok ? { s: [...this.score] as [number, number] } : {});
    this.tick(false);
    if (ok) {
      if (this.overtimeScoreEnds()) return;
      if (this.clock <= 0 && (this.q === 2 || this.q >= 4)) return;
      this.kickoff(side);
    } else {
      this.turnover(Math.max(20, 100 - (this.yl - 7)));
    }
  }

  punt() {
    const side = this.off;
    const P = this.L[side].P;
    const gross = Math.round(45 + (A(P, "kpw") - 80) * 0.25 + this.rng.normal() * 6);
    let land = this.yl + gross;
    let txt: string;
    this.stat(P, side, "pn");
    if (land >= 100) {
      this.stat(P, side, "pny", 100 - this.yl);
      txt = `${shortName(P.n)} punts ${yardText(100 - this.yl)}, touchback`;
      land = 80;
    } else {
      this.stat(P, side, "pny", gross);
      const fair = this.rng.next() < 0.42 || land >= 88;
      const ret = fair ? 0 : Math.max(0, Math.round(8 + this.rng.normal() * 6 + (this.rng.next() < 0.03 ? 30 : 0)));
      land = Math.max(this.yl + 5, land - ret);
      if (100 - land <= 20) this.stat(P, side, "pi20");
      txt = `${shortName(P.n)} punts ${yardText(gross)}${fair ? ", fair catch" : `, returned ${yardText(ret)}`}`;
    }
    this.log("punt", 0, txt);
    this.tick(false);
    this.turnover(100 - land);
  }

  penalty(offense: boolean) {
    const side = this.off;
    const flagged = offense ? side : this.d;
    if (offense) {
      const holding = this.rng.next() < 0.55;
      const yds = Math.min(holding ? 10 : 5, Math.floor(this.yl / 2) || 1);
      this.yl -= yds;
      this.togo += yds;
      this.team[flagged].pen++;
      this.team[flagged].peny += yds;
      this.log("pen", -yds, `Penalty on the offense: ${holding ? "holding" : "false start"}, ${yardText(yds)}`);
    } else {
      const pi = this.rng.next() < 0.35;
      const yds = Math.min(pi ? 10 + this.rng.int(25) : 5, 99 - this.yl);
      this.yl += yds;
      this.team[flagged].pen++;
      this.team[flagged].peny += yds;
      const auto = pi || this.rng.next() < 0.5;
      if (auto || yds >= this.togo) {
        this.down = 1;
        this.togo = Math.min(10, 100 - this.yl);
      } else this.togo -= yds;
      this.log("pen", yds, `Penalty on the defense: ${pi ? "pass interference" : this.rng.next() < 0.5 ? "offside" : "holding"}, ${yardText(yds)}${auto ? ", automatic first down" : ""}`);
    }
    this.clock -= 2;
  }
}

/**
 * Simulate one game. `home` and `away` are game-day lineups (depth.ts
 * lineupFrom); the RNG decides everything else.
 */
export function simGame(home: Lineup, away: Lineup, rng: Rng, opts: SimOptions = {}): GameResult {
  return new Game(home, away, rng, opts).run();
}
