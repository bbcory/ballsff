/**
 * Rebuild MLB — the game engine. Pure and seeded.
 *
 * A game is played one plate appearance at a time. Each one is the batter's real rates against the
 * pitcher's (combined the way the two would meet in a league-average matchup), moved by the platoon
 * matchup, the park, the defense on the field, and how tired the pitcher is. Managers make the calls a
 * real one makes: when the starter comes out, who comes in, pinch hitters, steals, intentional walks.
 *
 * The same seed and the same answers always give the same game, play for play: a result can't be
 * rerolled, and the box score always agrees with the play list. Every tuning number lives in TUNE;
 * realism.ts holds the real-MLB targets the engine has to hit — retune against those, never by feel.
 */
import { makeRng, type Rng } from "../../games/rng";
import { expit, logit } from "./ratings";
import type { MEnv, MPos } from "./types";

export const TUNE = {
  /** Platoon edges in logit space for the common same-hand matchup; opposite-hand matchups get the mirror image scaled by `oppShare`. */
  platoonK: 0.085,
  platoonBB: -0.09,
  platoonHR: -0.11,
  platoonBabip: -0.007,
  oppShare: 0.8,
  leftyBoost: 1.35,
  /** Home field: a small lift to the home hitters' contact results. */
  homeBabip: 0.011,
  homeK: -0.04,
  /** Third time through the order. */
  ttoK: -0.05,
  ttoHR: 0.07,
  /** A tired pitcher (per 10% past the point he tires). */
  tiredK: -0.07,
  tiredBB: 0.08,
  tiredHR: 0.09,
  tiredAt: 0.92,
  tiredMax: 5,
  /** Defense: hits on balls in play per standard deviation of team glove. */
  gloveBabip: 0.0105,
  /** Balls in play. */
  infieldHit: 0.11,
  popShare: 0.17,
  lineShare: 0.2,
  error: 0.0135,
  /** Runner advancement. */
  firstToThird: 0.27,
  secondHome: 0.6,
  firstHomeOnDouble: 0.43,
  outOnBases: 0.012,
  dp: 0.43,
  dpForce: 0.3,
  groundAdvance: 0.5,
  groundScore: 0.5,
  sacFly: 0.62,
  tagSecond: 0.19,
  /** Running game. */
  stealAtt: 0.078,
  stealSlope: 0.075,
  stealSuccessSlope: 0.035,
  armSlope: 0.012,
  stealThird: 0.012,
  wildPitch: 0.0096,
  /** Managers. */
  hookRuns: 6,
  ibb: 0.3,
  bunt: 0.03,
  /** Pitches. */
  pitchK: 4.85,
  pitchBB: 5.65,
  pitchBIP: 3.32,
} as const;

export interface BatCard {
  id: string;
  /** 0 left, 1 right, 2 switch. */
  hand: 0 | 1 | 2;
  lk: number;
  lbb: number;
  lhr: number;
  babip: number;
  xbh: number;
  tri: number;
  spd: number;
  stl: number;
  /** Glove and arm at the position he is playing in this game. */
  pos: MPos;
  glove: number;
  arm: number;
  /** A rough measure of the bat (weighted on-base value), for managers' choices. */
  bat: number;
  /** Positions he can cover off the bench, with his glove at each. */
  can?: Partial<Record<MPos, number>>;
}

export interface PitCard {
  id: string;
  hand: 0 | 1;
  lk: number;
  lbb: number;
  lhr: number;
  gb: number;
  /** Pitches before he tires. */
  cap: number;
  /** Bullpen job: closer, setup, middle, long. Starters carry "SP". */
  role: "SP" | "CL" | "SU" | "MID" | "LONG";
  /** Runs allowed per nine against an average lineup (lower is better): how managers rank arms. */
  ra: number;
  /** He can pitch today. */
  ok: boolean;
}

export interface SideSetup {
  team: number;
  lineup: BatCard[];
  bench: BatCard[];
  sp: PitCard;
  pen: PitCard[];
  /** Manager habits 0-100. */
  hook: number;
  run: number;
}

export interface GameSetup {
  seed: number;
  home: SideSetup;
  away: SideSetup;
  env: MEnv;
  /** League baselines for the matchup in logit space (re-measured each season); the env's own rates when left out. */
  base?: { k: number; bb: number; hr: number } | undefined;
  /** Park run and home-run factors. */
  pf: number;
  pfh: number;
  /** October: no runner on second in extra innings. */
  post?: boolean | undefined;
  /** Keep the play list (your games); league games skip it for speed. */
  log?: boolean | undefined;
  /** You manage this side (0 away, 1 home): the game pauses at its moments until `answers` covers them. */
  manage?: 0 | 1 | undefined;
  answers?: string[] | undefined;
  /** Manage only from this inning on (step in late). */
  manageFrom?: number | undefined;
}

/** One line of the play list: [inning, half, batter id, pitcher id, code, outs after, bases after (bit 1 = first), runs scored, away score, home score, extra]. */
export type Play = [number, 0 | 1, string, string, string, number, number, number, number, number, string?];

export interface GameResult {
  /** Away then home. */
  score: [number, number];
  innings: number;
  line: [number[], number[]];
  hits: [number, number];
  errors: [number, number];
  /** Batting lines by player id: g, pa, ab, h, 2b, 3b, hr, r, rbi, bb, k, sb, cs, hbp, sf, gdp. */
  bat: [Record<string, number[]>, Record<string, number[]>];
  /** Pitching lines by player id: g, gs, outs, h, r, er, hr, bb, k, w, l, sv, hld, bf, cg, qs, then pitches. */
  pit: [Record<string, number[]>, Record<string, number[]>];
  /** Batting order as it started and who pitched, in order. */
  order: [string[], string[]];
  arms: [string[], string[]];
  wp: string;
  lp: string;
  sv: string;
  plays?: Play[];
}

/** What a paused game is asking the person managing. */
export interface Ask {
  /** You are batting or in the field. */
  side: "bat" | "field";
  inning: number;
  half: 0 | 1;
  outs: number;
  /** Runner ids on first, second, third. */
  bases: [string | null, string | null, string | null];
  score: [number, number];
  batter: string;
  pitcher: string;
  pitches: number;
  /** What your bench coach would do: "" nothing, "pc:<id>", "ph:<id>", "steal", "ibb", "bunt". */
  suggest: string;
  bench: string[];
  pen: string[];
  canSteal: boolean;
  canBunt: boolean;
}

interface Runner {
  /** Lineup spot and side are implied by who is batting; we keep the card. */
  c: BatCard;
  /** Pitcher charged if he scores, and whether the run would be earned. */
  p: string;
  earned: boolean;
}

interface PitState {
  c: PitCard;
  np: number;
  bf: number;
  /** Batters faced in this appearance (three-batter minimum) and runs allowed in it. */
  runs: number;
  startInning: number;
  enteredSave: boolean;
  leadWhenIn: number;
}

const opp = (s: 0 | 1): 0 | 1 => (s === 0 ? 1 : 0);
const inc = (a: number[], i: number, n = 1) => {
  a[i] = (a[i] as number) + n;
};
const OUTFIELD = new Set<MPos>(["LF", "CF", "RF"]);
const GLOVE_W: Partial<Record<MPos, number>> = { SS: 1.3, CF: 1.3, "2B": 1.1, "3B": 1.1, RF: 0.85, LF: 0.8, "1B": 0.55, C: 0.5 };

/** An emergency arm when a club has nobody left: a position player pitching. */
export const EMERGENCY_ARM = (env: MEnv, id: string): PitCard => ({ id, hand: 1, lk: logit(env.k) - 1.1, lbb: logit(env.bb) + 0.5, lhr: logit(env.hrc) + 0.7, gb: 0.4, cap: 40, role: "LONG", ra: 9, ok: true });

export class BallGame {
  readonly setup: GameSetup;
  private rng: Rng;
  private env: MEnv;
  private lk0: number;
  private lbb0: number;
  private lhr0: number;
  inning = 1;
  half: 0 | 1 = 0;
  outs = 0;
  score: [number, number] = [0, 0];
  done = false;
  private bases: [Runner | null, Runner | null, Runner | null] = [null, null, null];
  private sides: [SideSetup, SideSetup];
  private order: [BatCard[], BatCard[]];
  private bench: [BatCard[], BatCard[]];
  private pen: [PitCard[], PitCard[]];
  private at: [number, number] = [0, 0];
  private pit: [PitState, PitState];
  private used: [string[], string[]];
  private gloveAdj: [number, number] = [0, 0];
  private line: [number[], number[]] = [[], []];
  private hits: [number, number] = [0, 0];
  private errs: [number, number] = [0, 0];
  private bst: [Record<string, number[]>, Record<string, number[]>] = [{}, {}];
  private pst: [Record<string, number[]>, Record<string, number[]>] = [{}, {}];
  private startOrder: [string[], string[]];
  /** Outs the defense has given away this half-inning (for earned runs). */
  private gifts = 0;
  private halfRuns = 0;
  /** Decisions. */
  private wp = "";
  private lp = "";
  private holds: string[] = [];
  private plays: Play[] | undefined;
  /** Anything at all has happened (only known when the game keeps its log). */
  get begun(): boolean {
    return !!this.plays?.length;
  }
  /** Managing. */
  private cursor = 0;
  /** In the middle of a moment: a change was made and the game is waiting for what comes next. */
  private mid = false;

  constructor(setup: GameSetup) {
    this.setup = setup;
    this.rng = makeRng(setup.seed);
    this.env = setup.env;
    this.lk0 = setup.base?.k ?? logit(setup.env.k);
    this.lbb0 = setup.base?.bb ?? logit(setup.env.bb);
    this.lhr0 = setup.base?.hr ?? logit(setup.env.hrc);
    this.sides = [setup.away, setup.home];
    this.order = [setup.away.lineup.slice(), setup.home.lineup.slice()];
    this.bench = [setup.away.bench.slice(), setup.home.bench.slice()];
    this.pen = [setup.away.pen.slice(), setup.home.pen.slice()];
    this.pit = [this.newPit(setup.away.sp, 0), this.newPit(setup.home.sp, 1)];
    this.used = [[setup.away.sp.id], [setup.home.sp.id]];
    this.startOrder = [this.order[0].map((c) => c.id), this.order[1].map((c) => c.id)];
    for (const s of [0, 1] as const) {
      for (const c of this.order[s]) this.bline(s, c.id)[0] = 1;
      const pl = this.pline(s, this.pit[s].c.id);
      pl[0] = 1;
      pl[1] = 1;
      this.reGlove(s);
    }
    if (setup.log) this.plays = [];
  }

  // ---------------------------------------------------------------- bookkeeping

  private bline(side: 0 | 1, id: string): number[] {
    return (this.bst[side][id] ??= [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
  }
  private pline(side: 0 | 1, id: string): number[] {
    return (this.pst[side][id] ??= [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
  }
  private newPit(c: PitCard, side: 0 | 1): PitState {
    const lead = this.score[side] - this.score[opp(side)];
    return { c, np: 0, bf: 0, runs: 0, startInning: this.inning, enteredSave: lead > 0 && lead <= 3 && this.inning >= 6, leadWhenIn: lead };
  }
  private reGlove(side: 0 | 1) {
    let z = 0;
    for (const c of this.order[side]) z += ((c.glove - 60) / 13) * (GLOVE_W[c.pos] ?? 0);
    this.gloveAdj[side] = (-z / 7.5) * TUNE.gloveBabip;
  }
  private get bat(): 0 | 1 {
    return this.half;
  }
  private get fld(): 0 | 1 {
    return (1 - this.half) as 0 | 1;
  }
  private basesBits() {
    return (this.bases[0] ? 1 : 0) | (this.bases[1] ? 2 : 0) | (this.bases[2] ? 4 : 0);
  }
  private log(b: string, p: string, code: string, runs: number, extra?: string) {
    if (this.plays) this.plays.push(extra ? [this.inning, this.half, b, p, code, this.outs, this.basesBits(), runs, this.score[0], this.score[1], extra] : [this.inning, this.half, b, p, code, this.outs, this.basesBits(), runs, this.score[0], this.score[1]]);
  }

  private scoreRun(r: Runner, rbiTo: BatCard | null) {
    const b = this.bat;
    const f = this.fld;
    const before = this.score[b] - this.score[f];
    this.score[b]++;
    this.halfRuns++;
    this.line[b][this.inning - 1] = (this.line[b][this.inning - 1] ?? 0) + 1;
    inc(this.bline(b, r.c.id), 7);
    if (rbiTo) inc(this.bline(b, rbiTo.id), 8);
    const pl = this.pline(f, r.p);
    inc(pl, 4);
    if (r.earned && this.gifts + this.outs < 3) inc(pl, 5);
    if (r.p === this.pit[f].c.id) this.pit[f].runs++;
    // Pitchers of record: the lead changes hands.
    if (before <= 0 && before + 1 > 0) {
      this.lp = r.p;
      this.wp = this.pit[b].c.id;
    } else if (before + 1 === 0) {
      this.wp = "";
      this.lp = "";
    }
  }

  // ---------------------------------------------------------------- managers

  private penBest(side: 0 | 1, want: (c: PitCard) => number): PitCard | null {
    let best: PitCard | null = null;
    let bs = -1e9;
    for (const c of this.pen[side]) {
      if (!c.ok || this.used[side].includes(c.id)) continue;
      const s = want(c);
      if (s > bs) (bs = s), (best = c);
    }
    return best;
  }

  /** Who the manager would bring in right now, or null to stay with the pitcher. */
  private wantChange(side: 0 | 1): PitCard | null {
    const st = this.pit[side];
    const lead = this.score[side] - this.score[opp(side)];
    const on = (this.bases[0] ? 1 : 0) + (this.bases[1] ? 1 : 0) + (this.bases[2] ? 1 : 0);
    const startOfHalf = this.outs === 0 && on === 0 && this.halfRuns === 0;
    const hook = (this.sides[side].hook - 50) / 50;
    let pull = false;
    if (st.c.role === "SP") {
      const r = st.np / st.c.cap;
      const limit = 0.91 - hook * 0.05 + (st.runs === 0 && this.inning >= 7 ? 0.08 : 0);
      if (r >= limit) pull = true;
      else if (st.runs >= TUNE.hookRuns) pull = true;
      else if (st.runs >= 4 && this.inning <= 4 && on >= 1 && r > 0.45) pull = true;
      else if (this.inning >= 6 && r >= 0.86 - hook * 0.04 && (on >= 2 || (startOfHalf && r >= 0.9))) pull = true;
      else if (this.inning >= 7 && r >= 0.78 && lead >= 0 && lead <= 2 && on >= 1 && st.bf >= 22) pull = true;
      else if (startOfHalf && r >= 0.88) pull = true;
      else if (startOfHalf && this.inning >= 8 && r >= 0.78 && st.runs > 0) pull = true;
      else if (startOfHalf && this.inning >= 9 && lead > 0 && lead <= 3 && r >= 0.7) pull = true;
    } else {
      if (st.bf < 3 && !startOfHalf) return null; // three-batter minimum (the half-inning ending frees him)
      const r = st.np / st.c.cap;
      if (r >= 1) pull = true;
      else if (st.runs >= 3) pull = true;
      else if (st.runs >= 2 && on >= 1 && Math.abs(lead) <= 2) pull = true;
      else if (startOfHalf && st.bf > 0) {
        // A new inning: closers and setup men go one, long men keep going.
        if (st.c.role === "LONG") pull = r >= 0.75;
        else pull = r >= 0.55 || (this.inning >= 9 && lead > 0 && lead <= 3 && st.c.role !== "CL") || this.inning >= 8;
      }
    }
    if (!pull) return null;
    const next = this.pickReliever(side, lead);
    if (next) return next;
    // Nobody left in the bullpen: once the man on the mound is far past his limit, a position player pitches.
    if (st.np / st.c.cap >= 1.4 && st.c.ra < 9) {
      const body = this.order[side].find((b) => b.pos !== "DH" && !this.used[side].includes(b.id)) ?? this.order[side][8];
      if (body && !this.used[side].includes(body.id)) return EMERGENCY_ARM(this.setup.env, body.id);
    }
    return null;
  }

  private pickReliever(side: 0 | 1, lead: number): PitCard | null {
    const inn = this.inning;
    const close = Math.abs(lead) <= 2;
    // Left-handed bats coming up favor a lefty when the game is close.
    const o = this.order[opp(side)];
    const at = this.at[opp(side)];
    let lefties = 0;
    for (let i = 0; i < 3; i++) if ((o[(at + i) % 9] as BatCard).hand === 0) lefties++;
    const handEdge = (c: PitCard) => (close && lefties >= 2 && c.hand === 0 ? 0.35 : 0);
    if (inn >= 9 && lead > 0 && lead <= 3) return this.penBest(side, (c) => (c.role === "CL" ? 10 : 0) - c.ra + handEdge(c) * 0.3);
    if (inn >= 8 && lead >= 0 && lead <= 3) return this.penBest(side, (c) => (c.role === "SU" ? 4 : c.role === "CL" && inn >= 9 ? 5 : c.role === "CL" ? -3 : 0) - c.ra + handEdge(c));
    if (inn >= 7 && close) return this.penBest(side, (c) => (c.role === "SU" ? 2.5 : c.role === "CL" ? (inn >= 9 ? 4 : -4) : c.role === "LONG" ? -1 : 0.5) - c.ra + handEdge(c));
    if (inn <= 5) return this.penBest(side, (c) => (c.role === "LONG" ? 5 : c.role === "MID" ? 1 : -4) + c.ra * 0.3);
    if (close) return this.penBest(side, (c) => (c.role === "MID" ? 2 : c.role === "SU" ? 0.5 : c.role === "CL" ? -5 : 0) - c.ra + handEdge(c));
    // A lopsided game: save the good arms.
    return this.penBest(side, (c) => (c.role === "LONG" ? 3 : c.role === "MID" ? 2 : -3) + c.ra * 0.5);
  }

  private changePitcher(side: 0 | 1, to: PitCard) {
    const old = this.pit[side];
    const lead = this.score[side] - this.score[opp(side)];
    // A hold: came in with a save chance, got an out, left with the lead.
    if (old.c.role !== "SP" && old.enteredSave && lead > 0 && (this.pline(side, old.c.id)[2] ?? 0) > 0 && old.c.id !== this.wp) this.holds.push(old.c.id);
    this.pline(side, old.c.id)[16] = old.np;
    this.pit[side] = this.newPit(to, side);
    this.used[side].push(to.id);
    this.pline(side, to.id)[0] = 1;
    if (this.plays) this.plays.push([this.inning, this.half, "", to.id, "PC", this.outs, this.basesBits(), 0, this.score[0], this.score[1], old.c.id]);
  }

  /** The bat the manager would send up for the hitter due, or null. */
  private wantPinch(side: 0 | 1): BatCard | null {
    if (this.inning < 7) return null;
    const diff = this.score[side] - this.score[opp(side)];
    if (diff > 2 || diff < -4) return null;
    const due = this.order[side][this.at[side]] as BatCard;
    const hand = this.pit[opp(side)].c.hand;
    const edge = (c: BatCard) => c.bat + (c.hand === 2 || c.hand !== hand ? 0.012 : -0.012);
    let best: BatCard | null = null;
    let bs = edge(due) + 0.04;
    for (const c of this.bench[side]) {
      if (due.pos === "C" && !(c.can && c.can.C != null)) continue;
      const s = edge(c);
      if (s > bs) (bs = s), (best = c);
    }
    return best;
  }

  private pinchHit(side: 0 | 1, c: BatCard) {
    const i = this.at[side];
    const out = this.order[side][i] as BatCard;
    const glove = c.can?.[out.pos] ?? (out.pos === "DH" ? c.glove : Math.max(25, c.glove - 14));
    this.order[side][i] = { ...c, pos: out.pos, glove };
    this.bench[side] = this.bench[side].filter((x) => x.id !== c.id);
    this.bline(side, c.id)[0] = 1;
    this.reGlove(side);
    if (this.plays) this.plays.push([this.inning, this.half, c.id, this.pit[opp(side)].c.id, "PH", this.outs, this.basesBits(), 0, this.score[0], this.score[1], out.id]);
  }

  private wantSteal(side: 0 | 1): boolean {
    const r = this.bases[0];
    if (!r || this.bases[1] || this.outs > 2) return false;
    const diff = this.score[side] - this.score[opp(side)];
    if (diff < -3 || diff > 4) return false;
    const run = 1 + (this.sides[side].run - 50) / 110;
    const p = TUNE.stealAtt * run * Math.exp(TUNE.stealSlope * (r.c.stl - 60)) * (this.outs === 2 ? 1.2 : 1);
    return this.rng.next() < Math.min(0.55, p);
  }

  private doSteal(third = false) {
    const b = this.bat;
    const r = third ? this.bases[1] : this.bases[0];
    if (!r) return;
    const catcher = this.order[this.fld].find((c) => c.pos === "C");
    const p = expit(logit(this.env.sbp) + TUNE.stealSuccessSlope * (r.c.stl - 60) - TUNE.armSlope * ((catcher?.arm ?? 60) - 60) - (third ? 0.25 : 0));
    const pid = this.pit[this.fld].c.id;
    if (this.rng.next() < p) {
      if (third) (this.bases[2] = r), (this.bases[1] = null);
      else (this.bases[1] = r), (this.bases[0] = null);
      inc(this.bline(b, r.c.id), 11);
      this.log(r.c.id, pid, "SB", 0, third ? "3" : "2");
    } else {
      if (third) this.bases[1] = null;
      else this.bases[0] = null;
      this.outs++;
      inc(this.bline(b, r.c.id), 12);
      inc(this.pline(this.fld, pid), 2);
      this.log(r.c.id, pid, "CS", 0, third ? "3" : "2");
    }
  }

  private wantIbb(side: 0 | 1): boolean {
    // side = the team in the field.
    if (this.inning < 8 || this.bases[0] || !(this.bases[1] || this.bases[2]) || this.outs === 0) return false;
    const diff = this.score[side] - this.score[opp(side)];
    if (diff < 0 || diff > 1) return false;
    const o = this.order[opp(side)];
    const due = o[this.at[opp(side)]] as BatCard;
    const next = o[(this.at[opp(side)] + 1) % 9] as BatCard;
    return due.bat - next.bat > 0.035 && this.rng.next() < TUNE.ibb;
  }

  // ---------------------------------------------------------------- one plate appearance

  private ask(side: 0 | 1, batting: boolean, suggest: string): Ask {
    const b = this.order[this.bat][this.at[this.bat]] as BatCard;
    const st = this.pit[this.fld];
    return {
      side: batting ? "bat" : "field",
      inning: this.inning,
      half: this.half,
      outs: this.outs,
      bases: [this.bases[0]?.c.id ?? null, this.bases[1]?.c.id ?? null, this.bases[2]?.c.id ?? null],
      score: [this.score[0], this.score[1]],
      batter: b.id,
      pitcher: st.c.id,
      pitches: st.np,
      suggest,
      bench: this.bench[side].map((c) => c.id),
      pen: this.pen[side].filter((c) => c.ok && !this.used[side].includes(c.id)).map((c) => c.id),
      canSteal: batting && !!this.bases[0] && !this.bases[1],
      canBunt: batting && this.outs < 2 && !!(this.bases[0] || this.bases[1]) && !this.bases[2],
    };
  }

  /** Is this a moment the person managing should see? Pure in the state, so a replay stops at the same places. */
  private moment(me: 0 | 1, suggest: string): boolean {
    if (this.setup.manageFrom && this.inning < this.setup.manageFrom) return false;
    if (suggest) return true;
    const diff = Math.abs(this.score[0] - this.score[1]);
    const on = this.bases[0] || this.bases[1] || this.bases[2];
    if (this.inning >= 7 && diff <= 3 && this.outs === 0 && !on && this.halfRuns === 0 && this.fld === me) return true;
    if (this.inning >= 8 && diff <= 2 && this.bat === me && this.bases[0] && !this.bases[1] && this.outs < 2) return true;
    return false;
  }

  /** How many answers the game has used so far. */
  get answered(): number {
    return this.cursor;
  }

  /**
   * Play until the next plate appearance is finished or the game needs you. Returns an Ask when it is
   * waiting for an answer (nothing has changed), otherwise null.
   */
  step(): Ask | null {
    if (this.done) return null;
    const b = this.bat;
    const f = this.fld;
    const me = this.setup.manage != null && this.inning >= (this.setup.manageFrom ?? 1) ? this.setup.manage : undefined;
    let ibb = false;
    let bunt = false;
    const aiField = () => {
      const to = this.wantChange(f);
      if (to) this.changePitcher(f, to);
      if (this.wantIbb(f)) ibb = true;
    };
    const aiBat = () => {
      const ph = this.wantPinch(b);
      if (ph) this.pinchHit(b, ph);
      if (this.wantSteal(b)) this.doSteal();
    };

    if (me === f) {
      // Your club is in the field. A moment takes answers until one that plays the batter ("go", "auto", "ibb").
      for (;;) {
        let suggest = "";
        if (!this.mid) {
          const to = this.wantChange(f);
          suggest = to ? `pc:${to.id}` : "";
          if (!this.moment(f, suggest)) break;
        }
        const a = this.setup.answers?.[this.cursor];
        if (a == null) return this.ask(f, false, suggest);
        this.cursor++;
        if (a.startsWith("pc:")) {
          const c = this.pen[f].find((x) => x.id === a.slice(3) && x.ok && !this.used[f].includes(x.id));
          const st = this.pit[f];
          const free = st.c.role === "SP" || st.bf >= 3 || (this.outs === 0 && this.halfRuns === 0 && !this.bases[0] && !this.bases[1] && !this.bases[2]);
          if (c && free) this.changePitcher(f, c);
          this.mid = true;
          continue;
        }
        this.mid = false;
        if (a === "ibb") ibb = true;
        else if (a === "auto") {
          const t2 = this.wantChange(f);
          if (t2) this.changePitcher(f, t2);
        }
        break;
      }
      aiBat();
    } else if (me === b) {
      aiField();
      for (;;) {
        let suggest = "";
        if (!this.mid) {
          const ph = this.wantPinch(b);
          suggest = ph ? `ph:${ph.id}` : "";
          if (!this.moment(b, suggest)) {
            // No moment: the routine running game is the bench's call.
            if (this.wantSteal(b)) this.doSteal();
            break;
          }
        }
        const a = this.setup.answers?.[this.cursor];
        if (a == null) return this.ask(b, true, suggest);
        this.cursor++;
        if (a.startsWith("ph:")) {
          const c = this.bench[b].find((x) => x.id === a.slice(3));
          if (c) this.pinchHit(b, c);
          this.mid = true;
          continue;
        }
        if (a === "steal") {
          if (this.bases[0] && !this.bases[1]) this.doSteal();
          if (this.outs < 3) {
            this.mid = true;
            continue;
          }
        }
        this.mid = false;
        if (a === "bunt") bunt = this.outs < 2 && !!(this.bases[0] || this.bases[1]);
        else if (a === "auto") aiBat();
        break;
      }
    } else {
      aiField();
      aiBat();
    }

    if (this.outs >= 3) {
      this.endHalf();
      return null;
    }
    this.plateAppearance(ibb, bunt);
    return null;
  }

  private plateAppearance(ibb: boolean, bunt: boolean) {
    const b = this.bat;
    const f = this.fld;
    const rng = this.rng;
    const bc = this.order[b][this.at[b]] as BatCard;
    const st = this.pit[f];
    const pc = st.c;
    const bl = this.bline(b, bc.id);
    const pl = this.pline(f, pc.id);
    inc(bl, 1);
    inc(pl, 13);
    st.bf++;
    this.at[b] = (this.at[b] + 1) % 9;

    if (ibb) {
      inc(bl, 9);
      inc(pl, 7);
      this.walk(bc, pc.id);
      this.log(bc.id, pc.id, "IBB", 0);
      return this.afterPlay();
    }

    // The matchup.
    const same = bc.hand !== 2 && bc.hand === pc.hand;
    const ps = (same ? 1 : -TUNE.oppShare) * (same && pc.hand === 0 ? TUNE.leftyBoost : 1);
    // Capped: a pitcher left in with nobody behind him gets bad, not endlessly worse.
    const tired = Math.min(TUNE.tiredMax, Math.max(0, st.np / pc.cap - TUNE.tiredAt) * 10);
    const tto = pc.role === "SP" && st.bf > 18 ? 1 : 0;
    const home = b === 1 ? 1 : 0;
    const pK = expit(bc.lk + pc.lk - this.lk0 + ps * TUNE.platoonK + tired * TUNE.tiredK + tto * TUNE.ttoK + home * TUNE.homeK);
    const pBB = expit(bc.lbb + pc.lbb - this.lbb0 + ps * TUNE.platoonBB + tired * TUNE.tiredBB);
    const pHBP = this.env.hbp;

    if (bunt) return this.bunt(bc, pc.id);

    const u = rng.next();
    if (u < pHBP) {
      inc(bl, 13);
      st.np += 2 + rng.int(3);
      this.walk(bc, pc.id);
      this.log(bc.id, pc.id, "HBP", 0);
      return this.afterPlay();
    }
    if (u < pHBP + pBB) {
      inc(bl, 9);
      inc(pl, 7);
      st.np += 4 + Math.min(6, Math.floor(-Math.log(1 - rng.next()) * (TUNE.pitchBB - 4)));
      const runs = this.walk(bc, pc.id);
      this.log(bc.id, pc.id, "BB", runs);
      return this.afterPlay();
    }
    if (u < pHBP + pBB + pK) {
      inc(bl, 2);
      inc(bl, 10);
      inc(pl, 8);
      inc(pl, 2);
      st.np += 3 + Math.min(7, Math.floor(-Math.log(1 - rng.next()) * (TUNE.pitchK - 3)));
      this.outs++;
      this.log(bc.id, pc.id, "K", 0);
      return this.afterPlay();
    }

    // Contact.
    st.np += 1 + Math.min(8, Math.floor(-Math.log(1 - rng.next()) * (TUNE.pitchBIP - 1)));
    inc(bl, 2);
    const pHR = expit(bc.lhr + pc.lhr - this.lhr0 + ps * TUNE.platoonHR + tired * TUNE.tiredHR + tto * TUNE.ttoHR) * this.setup.pfh;
    if (rng.next() < pHR) {
      inc(bl, 3);
      inc(bl, 6);
      inc(pl, 3);
      inc(pl, 6);
      this.hits[b]++;
      let runs = 0;
      for (const r of [this.bases[2], this.bases[1], this.bases[0]]) if (r) (this.scoreRun(r, bc), runs++);
      this.bases = [null, null, null];
      this.scoreRun({ c: bc, p: pc.id, earned: true }, bc);
      this.log(bc.id, pc.id, "HR", runs + 1);
      return this.afterPlay();
    }
    const parkHit = 1 + (this.setup.pf - 1) * 0.55;
    const babip = (bc.babip + this.gloveAdj[f] + ps * TUNE.platoonBabip + home * TUNE.homeBabip + tired * 0.004) * parkHit;
    if (rng.next() < babip) {
      inc(bl, 3);
      inc(pl, 3);
      this.hits[b]++;
      const v = rng.next();
      if (v < bc.xbh * (1 + (this.setup.pf - 1) * 0.4)) {
        if (rng.next() < bc.tri) return this.hit(bc, pc.id, 3);
        return this.hit(bc, pc.id, 2);
      }
      return this.hit(bc, pc.id, 1);
    }
    // An out in play (or an error).
    const ground = rng.next() < pc.gb;
    const errP = TUNE.error * (1 - this.gloveAdj[f] * 18) * (ground ? 1.35 : 0.55);
    if (rng.next() < errP) {
      this.errs[f]++;
      this.gifts++;
      let runs = 0;
      const r3 = this.bases[2];
      if (r3) (this.scoreRun({ ...r3, earned: false }, null), runs++, (this.bases[2] = null));
      if (this.bases[1]) (this.bases[2] = this.bases[1]), (this.bases[1] = null);
      if (this.bases[0]) (this.bases[1] = this.bases[0]), (this.bases[0] = null);
      this.bases[0] = { c: bc, p: pc.id, earned: false };
      this.log(bc.id, pc.id, "E", runs);
      return this.afterPlay();
    }
    inc(pl, 2);
    if (ground) return this.groundOut(bc, pc.id);
    return this.airOut(bc, pc.id);
  }

  private walk(bc: BatCard, pid: string): number {
    let runs = 0;
    if (this.bases[0]) {
      if (this.bases[1]) {
        if (this.bases[2]) (this.scoreRun(this.bases[2], bc), runs++);
        this.bases[2] = this.bases[1];
      }
      this.bases[1] = this.bases[0];
    }
    this.bases[0] = { c: bc, p: pid, earned: true };
    return runs;
  }

  private hit(bc: BatCard, pid: string, n: 1 | 2 | 3) {
    const rng = this.rng;
    const b = this.bat;
    const bl = this.bline(b, bc.id);
    const two = this.outs === 2 ? 0.13 : 0;
    let runs = 0;
    const sp = (r: Runner) => (r.c.spd - 60) * 0.006;
    const [r1, r2, r3] = this.bases;
    this.bases = [null, null, null];
    const thrownOut = (r: Runner) => {
      if (this.outs < 2 && rng.next() < TUNE.outOnBases) {
        this.outs++;
        inc(this.pline(this.fld, pid), 2);
        void r;
        return true;
      }
      return false;
    };
    if (n === 3) {
      inc(bl, 5);
      for (const r of [r3, r2, r1]) if (r) (this.scoreRun(r, bc), runs++);
      this.bases[2] = { c: bc, p: pid, earned: true };
      this.log(bc.id, pid, "3B", runs);
      return this.afterPlay();
    }
    if (n === 2) {
      inc(bl, 4);
      if (r3) (this.scoreRun(r3, bc), runs++);
      if (r2) (this.scoreRun(r2, bc), runs++);
      if (r1) {
        if (rng.next() < TUNE.firstHomeOnDouble + sp(r1) + two) {
          if (!thrownOut(r1)) (this.scoreRun(r1, bc), runs++);
        } else this.bases[2] = r1;
      }
      this.bases[1] = { c: bc, p: pid, earned: true };
      this.log(bc.id, pid, "2B", runs);
      return this.afterPlay();
    }
    // A single.
    if (r3) (this.scoreRun(r3, bc), runs++);
    if (r2) {
      if (rng.next() < TUNE.secondHome + sp(r2) + two) {
        if (!thrownOut(r2)) (this.scoreRun(r2, bc), runs++);
      } else this.bases[2] = r2;
    }
    if (r1) {
      if (!this.bases[2] && rng.next() < TUNE.firstToThird + sp(r1) + two * 0.6) this.bases[2] = r1;
      else this.bases[1] = r1;
    }
    this.bases[0] = { c: bc, p: pid, earned: true };
    this.log(bc.id, pid, "1B", runs);
    return this.afterPlay();
  }

  private groundOut(bc: BatCard, pid: string) {
    const rng = this.rng;
    const b = this.bat;
    const bl = this.bline(b, bc.id);
    const pl = this.pline(this.fld, pid);
    const [r1, r2, r3] = this.bases;
    let runs = 0;
    if (this.outs === 2) {
      this.outs++;
      this.log(bc.id, pid, "GO", 0);
      return this.afterPlay();
    }
    if (r1) {
      const v = rng.next();
      const dp = TUNE.dp - (bc.spd - 60) * 0.004;
      if (v < dp) {
        // Double play: runner and batter out; others move up.
        this.outs += 2;
        inc(pl, 2);
        inc(bl, 15);
        this.bases[0] = null;
        if (this.outs < 3) {
          if (r3) (this.scoreRun(r3, null), runs++, (this.bases[2] = null));
          if (r2) (this.bases[2] = r2), (this.bases[1] = null);
        }
        this.log(bc.id, pid, "DP", runs);
        return this.afterPlay();
      }
      if (v < dp + TUNE.dpForce) {
        // Force at second: the batter is on first.
        this.outs++;
        if (r3) (this.scoreRun(r3, bc), runs++, (this.bases[2] = null));
        if (r2) (this.bases[2] = r2), (this.bases[1] = null);
        this.bases[0] = { c: bc, p: pid, earned: true };
        this.log(bc.id, pid, "FC", runs);
        return this.afterPlay();
      }
      // The batter is out at first and everyone moves up.
      this.outs++;
      if (r3) (this.scoreRun(r3, bc), runs++);
      this.bases[2] = r2 ?? null;
      this.bases[1] = r1;
      this.bases[0] = null;
      if (r2) this.bases[2] = r2;
      this.log(bc.id, pid, "GO", runs);
      return this.afterPlay();
    }
    this.outs++;
    if (r3 && rng.next() < TUNE.groundScore) (this.scoreRun(r3, bc), runs++, (this.bases[2] = null));
    if (r2 && !this.bases[2] && rng.next() < TUNE.groundAdvance) (this.bases[2] = r2), (this.bases[1] = null);
    this.log(bc.id, pid, "GO", runs);
    return this.afterPlay();
  }

  private airOut(bc: BatCard, pid: string) {
    const rng = this.rng;
    const b = this.bat;
    const v = rng.next();
    const code = v < TUNE.popShare ? "PO" : v < TUNE.popShare + TUNE.lineShare ? "LO" : "FO";
    let runs = 0;
    this.outs++;
    if (code === "FO" && this.outs < 3) {
      const r3 = this.bases[2];
      const r2 = this.bases[1];
      if (r3 && rng.next() < TUNE.sacFly + (r3.c.spd - 60) * 0.004) {
        this.scoreRun(r3, bc);
        runs++;
        this.bases[2] = null;
        const bl = this.bline(b, bc.id);
        inc(bl, 14);
        inc(bl, 2, -1);
      }
      if (r2 && !this.bases[2] && rng.next() < TUNE.tagSecond) (this.bases[2] = r2), (this.bases[1] = null);
    }
    this.log(bc.id, pid, runs ? "SF" : code, runs);
    return this.afterPlay();
  }

  private bunt(bc: BatCard, pid: string) {
    const bl = this.bline(this.bat, bc.id);
    const pl = this.pline(this.fld, pid);
    this.pit[this.fld].np += 2;
    const v = this.rng.next();
    if (v < 0.72) {
      // The sacrifice works: batter out, runners up.
      this.outs++;
      inc(pl, 2);
      if (this.bases[1]) (this.bases[2] = this.bases[1]), (this.bases[1] = null);
      if (this.bases[0]) (this.bases[1] = this.bases[0]), (this.bases[0] = null);
      this.log(bc.id, pid, "SH", 0);
    } else if (v < 0.9) {
      // The lead runner is thrown out.
      this.outs++;
      inc(pl, 2);
      inc(bl, 2);
      if (this.bases[1]) (this.bases[1] = this.bases[0]), (this.bases[0] = { c: bc, p: pid, earned: true });
      else this.bases[0] = { c: bc, p: pid, earned: true };
      this.log(bc.id, pid, "FC", 0);
    } else {
      inc(bl, 2);
      inc(bl, 3);
      inc(pl, 3);
      this.hits[this.bat]++;
      return this.hit(bc, pid, 1);
    }
    return this.afterPlay();
  }

  private afterPlay() {
    // A wild pitch or passed ball now and then, and the rare steal of third.
    if (this.outs < 3 && (this.bases[0] || this.bases[1] || this.bases[2])) {
      if (this.rng.next() < TUNE.wildPitch) {
        const r3 = this.bases[2];
        let runs = 0;
        if (r3) (this.scoreRun(r3, null), runs++);
        this.bases[2] = this.bases[1];
        this.bases[1] = this.bases[0];
        this.bases[0] = null;
        this.log("", this.pit[this.fld].c.id, "WP", runs);
      } else if (this.bases[1] && !this.bases[2] && this.setup.manage !== this.bat && this.rng.next() < TUNE.stealThird * Math.exp(TUNE.stealSlope * ((this.bases[1] as Runner).c.stl - 60))) this.doSteal(true);
    }
    // Walk-off.
    if (this.half === 1 && this.inning >= 9 && this.score[1] > this.score[0]) return this.finish();
    if (this.outs >= 3) this.endHalf();
  }

  private endHalf() {
    const b = this.bat;
    this.line[b][this.inning - 1] ??= 0;
    this.outs = 0;
    this.bases = [null, null, null];
    this.gifts = 0;
    this.halfRuns = 0;
    if (this.half === 0) {
      if (this.inning >= 9 && this.score[1] > this.score[0]) return this.finish();
      this.half = 1;
    } else {
      if (this.inning >= 9 && this.score[0] !== this.score[1]) return this.finish();
      this.half = 0;
      this.inning++;
    }
    // Extra innings start with the previous hitter on second (not in October).
    if (this.inning >= 10 && !this.setup.post) {
      const side = this.bat;
      const prev = this.order[side][(this.at[side] + 8) % 9] as BatCard;
      this.bases[1] = { c: prev, p: this.pit[this.fld].c.id, earned: false };
    }
    if (this.inning > 30) this.finish();
  }

  private finish() {
    this.done = true;
    const win: 0 | 1 = this.score[1] > this.score[0] ? 1 : 0;
    const lose = (1 - win) as 0 | 1;
    this.line[lose][this.inning - 1] ??= 0;
    // The win: the pitcher of record, unless a starter didn't go five.
    let wp = this.wp;
    const sp = this.used[win][0] as string;
    if (!wp || !this.pst[win][wp]) wp = this.used[win][this.used[win].length - 1] as string;
    if (wp === sp && (this.pst[win][sp]?.[2] ?? 0) < 15 && this.used[win].length > 1) wp = this.used[win][1] as string;
    let lp = this.lp;
    if (!lp || !this.pst[lose][lp]) lp = this.used[lose][0] as string;
    (this.pst[win][wp] as number[])[9] = 1;
    (this.pst[lose][lp] as number[])[10] = 1;
    // The save.
    let sv = "";
    const last = this.pit[win];
    const lastLine = this.pst[win][last.c.id] as number[];
    if (last.c.id !== wp && this.used[win].length > 1 && ((last.leadWhenIn > 0 && last.leadWhenIn <= 3 && (lastLine[2] as number) >= 3) || (lastLine[2] as number) >= 9 || (last.leadWhenIn > 0 && last.leadWhenIn <= 2 && (lastLine[2] as number) >= 1))) {
      sv = last.c.id;
      lastLine[11] = 1;
    }
    for (const id of this.holds) if (id !== wp && id !== sv && this.pst[win][id]) (this.pst[win][id] as number[])[12] = 1;
    for (const s of [0, 1] as const) {
      const spLine = this.pst[s][this.used[s][0] as string] as number[];
      if (this.used[s].length === 1) spLine[14] = 1;
      if ((spLine[2] as number) >= 18 && (spLine[5] as number) <= 3) spLine[15] = 1;
    }
    this.wp = wp;
    this.lp = lp;
    this.svId = sv;
    // Pitches thrown, for rest.
    for (const s of [0, 1] as const) (this.pst[s][this.pit[s].c.id] as number[])[16] = this.pit[s].np;
  }
  private svId = "";

  /** Play the rest of the game (the bench makes every call that hasn't been answered). */
  run(): GameResult {
    let guard = 0;
    while (!this.done && guard++ < 4000) {
      const a = this.step();
      if (a) {
        // Nobody is answering: the bench coach takes it.
        (this.setup.answers ??= []).push("auto");
      }
    }
    return this.result();
  }

  result(): GameResult {
    const out: GameResult = {
      score: [this.score[0], this.score[1]],
      innings: this.inning,
      line: this.line,
      hits: this.hits,
      errors: this.errs,
      bat: this.bst,
      pit: this.pst,
      order: this.startOrder,
      arms: this.used,
      wp: this.wp,
      lp: this.lp,
      sv: this.svId,
    };
    if (this.plays) out.plays = this.plays;
    return out;
  }
}

export function playGame(setup: GameSetup): GameResult {
  return new BallGame(setup).run();
}
