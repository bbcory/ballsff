/**
 * Rebuild NHL — the game engine. Pure and seeded: the same seed and the same bench
 * decisions always play the same game, so a result can't be rerolled and the box score
 * always agrees with the goal list.
 *
 * A game is played in 20-second ticks. Each tick one forward line and one defense pair is
 * on the ice for each team (or the special-teams units), and those skaters and the goalie
 * decide whether a shot happens, who takes it and whether it goes in. Every tuning number
 * lives in TUNE; retune against realism.ts (real league numbers), never by feel.
 */
import { makeRng, type Rng } from "../../games/rng";
import { D_SHARE, F_SHARE, type Lines } from "./lines";
import { defOf, goalieOf, offOf, play } from "./ratings";
import { clamp, type HPlayer, type HStat } from "./types";

export const TUNE = {
  /** Chance of a shot on goal per team per tick at even strength, between two average units. */
  shot: 0.1315,
  /** How much a rating point of offense (and of defense) moves shot volume. */
  kOff: 0.0149,
  kDef: 0.0132,
  /** Goal chance of an average forward's shot on an average goalie, and a defenseman's shot relative to it. */
  sh: 0.0903,
  dShot: 0.52,
  /** How much the shooter's finishing, his linemates' passing and the goalie move that chance. */
  kSht: 0.1,
  /** Extra for the few true finishers (per point of shooting above 87). */
  elite: 0.004,
  /** How sharply assists go to the best passers on the ice. */
  aPow: 3.4,
  /** How far a line's offense is pulled toward its best player (stars drive their line). */
  lift: 0.45,
  kPas: 0.24,
  kGoalie: 0.193,
  /** A second chance right after a save. */
  rebound: 0.07,
  reboundSh: 1.55,
  /** Defensemen take fewer shots. */
  dShotShare: 0.54,
  /** Power play: shot chance per tick and goal chance per shot; short-handed chances. */
  ppShot: 0.273,
  ppSh: 0.112,
  shShot: 0.034,
  shSh: 0.1,
  /** Minor penalties per team per even-strength tick, and the rarer calls as shares of that. */
  pen: 0.0225,
  doubleMinor: 0.02,
  fight: 0.022,
  rough: 0.035,
  misconduct: 0.008,
  /** Assist chances: first and second, at even strength and on the power play. */
  a1: 0.935,
  a2: 0.81,
  a1pp: 0.975,
  a2pp: 0.905,
  /** Home ice (shot volume and quality). */
  home: 1.022,
  /** A team that's behind pushes; one that's ahead sits back a little. */
  chase: 0.1,
  /** Goalie's night: spread of his form from game to game. */
  night: 0.125,
  /** Empty net: the trailing team's extra shots, and the leader's chance at the open net per tick. */
  pullShot: 1.6,
  enShot: 0.105,
  enSh: 0.62,
  /** Overtime 3-on-3: shot chance per team per tick and goal chance per shot. */
  otShot: 0.27,
  otSh: 0.122,
  /** Shootout: an average shooter on an average goalie. */
  soBase: 0.32,
  /** Team totals a game for the box-score extras. */
  hits: 20.0,
  blocks: 14.7,
  give: 15.5,
  take: 5.6,
  faceoff: 0.31,
  /** Reference ratings the rates above are centered on. */
  off0: 72,
  def0: 72,
  sht0: 75,
  pas0: 72,
  g0: 82,
};
export type Tune = typeof TUNE;

/** What the bench asks for in a period. */
export interface BenchPlan {
  /** Ice time: roll = four lines evenly, normal, ride = lean on the top two lines. */
  ride?: "roll" | "normal" | "ride";
  /** push = more shots both ways, sit = fewer both ways. */
  pace?: "push" | "normal" | "sit";
  /** Seconds left in the third when the goalie comes out if trailing (0 = never). */
  pull?: number;
  /** Put the backup in for this period on. */
  swap?: boolean;
  /** Send this forward line out against their top line when you have last change (home). */
  match?: number;
}

/** Small pushes on a side, in rating points (0 = none): coach, chemistry, morale, tired legs. */
export interface SideMods {
  off?: number;
  def?: number;
  pp?: number;
  pk?: number;
  /** Per forward line and per pair, percent (chemistry). */
  lf?: number[];
  ld?: number[];
  /** Goalie, in rating points (a second night in a row is negative). */
  g?: number;
  /** Multipliers. */
  hit?: number;
  pen?: number;
  pace?: number;
}

export interface SideIn {
  lines: Lines;
  by: (id: string) => HPlayer | undefined;
  mod?: SideMods;
}

export interface GameOpts {
  seed: number;
  home: SideIn;
  away: SideIn;
  playoff?: boolean;
  tune?: Tune;
}

export type Strength = "ev" | "pp" | "sh" | "en" | "so";
export interface GEvent {
  /** Seconds from the opening faceoff. */
  t: number;
  /** g goal, p penalty, s big save, f fight, c goalie change, e end of a period. */
  k: "g" | "p" | "s" | "f" | "c" | "e";
  /** Side: 0 home, 1 away. */
  s: 0 | 1;
  p?: string;
  a1?: string;
  a2?: string;
  str?: Strength;
  /** Minutes (penalties) and the call. */
  m?: number;
  why?: string;
  /** Where the shot came from, 0–100 across and 0–100 out from the goal line. */
  x?: number;
  y?: number;
  /** Score after a goal: [home, away]. */
  sc?: [number, number];
}
export interface TeamBox {
  ppg: number;
  ppn: number;
  hit: number;
  blk: number;
  fow: number;
  pim: number;
  gv: number;
  tk: number;
}
export interface Box {
  /** Final score [home, away]. */
  score: [number, number];
  /** 1 = decided in overtime, 2 = in a shootout. */
  ot?: 1 | 2;
  /** Goals and shots by period (regulation three, then overtime), per side. */
  per: [number[], number[]];
  sog: [number[], number[]];
  ev: GEvent[];
  sk: [Record<string, HStat>, Record<string, HStat>];
  gl: [Record<string, HStat>, Record<string, HStat>];
  tm: [TeamBox, TeamBox];
  /** Three stars, best first. */
  stars: string[];
  /** Shootout attempts in order. */
  so?: { s: 0 | 1; p: string; g: boolean }[];
}

interface Unit {
  ids: string[];
  ps: HPlayer[];
  off: number;
  def: number;
  pas: number;
  fo: number;
  shotW: number[];
  pen: number;
  mod: number;
}
interface SideState {
  fl: Unit[];
  dp: Unit[];
  pp: Unit[];
  pk: Unit[];
  ot: Unit[];
  goalies: HPlayer[];
  gi: number;
  gNight: number[];
  mod: SideMods;
  plan: BenchPlan;
  all: HPlayer[];
}

const PEN_WHY = ["Tripping", "Hooking", "Slashing", "Holding", "Interference", "High-sticking", "Cross-checking", "Roughing", "Delay of game", "Too many men"];

const PHANTOM: HPlayer = { id: "", n: "Call-up", p: "C", sh: "L", t: -1, st: "nhl", j: "", bd: 0, age: 25, ht: 73, wt: 195, nat: "", exp: 0, pro: 0, gpn: 0, ovr: 58, pot: 58, a: { sht: 56, pas: 56, skt: 60, hnd: 56, ofs: 56, dfs: 58, phy: 60, fo: 50, dis: 70, end: 60 }, td: { s: 45, h: 55, b: 50, pn: 50 }, role: "grinder", h: "" };
const PHANTOM_G: HPlayer = { ...PHANTOM, p: "G", ovr: 62, a: { gre: 62, gpo: 62, grb: 62, gco: 60, gst: 60 }, td: { s: 0, h: 0, b: 0, pn: 30 }, role: "backup" };

function unit(ids: string[], by: (id: string) => HPlayer | undefined, mod = 0): Unit {
  const ps = ids.map((id) => by(id) ?? PHANTOM);
  const n = ps.length || 1;
  let off = 0;
  let def = 0;
  let pas = 0;
  let best = 0;
  let pen = 0;
  const shotW: number[] = [];
  for (const p of ps) {
    const o = offOf(p);
    off += o;
    best = Math.max(best, o);
    def += defOf(p);
    pas += play(p.a.pas ?? 55);
    pen += p.td.pn;
    shotW.push((p.p === "D" ? TUNE.dShotShare : 1) * (0.85 + p.td.s / 100));
  }
  off /= n;
  // A star lifts a unit by more than his share of the average.
  off += (best - off) * TUNE.lift;
  const center = ps.find((p) => p.p === "C") ?? ps[1] ?? ps[0];
  return { ids: ps.map((p) => p.id), ps, off, def: def / n, pas: pas / n, fo: center?.a.fo ?? 50, shotW, pen: pen / n, mod };
}

function sideState(side: SideIn, rng: Rng, tune: Tune): SideState {
  const mod = side.mod ?? {};
  const by = side.by;
  const fl = side.lines.f.map((ids, i) => unit(ids.filter(Boolean), by, mod.lf?.[i] ?? 0));
  const dp = side.lines.d.map((ids, i) => unit(ids.filter(Boolean), by, mod.ld?.[i] ?? 0));
  while (fl.length < 4) fl.push(unit(["", "", ""], by));
  while (dp.length < 3) dp.push(unit(["", ""], by));
  for (const u of fl) while (u.ps.length < 3) Object.assign(u, unit([...u.ids, ""], by, u.mod));
  for (const u of dp) while (u.ps.length < 2) Object.assign(u, unit([...u.ids, ""], by, u.mod));
  const pp = side.lines.pp.map((ids) => unit(ids, by));
  const pk = side.lines.pk.map((ids) => unit(ids, by));
  while (pp.length < 2) pp.push(unit([...(fl[pp.length]?.ids ?? []), ...(dp[pp.length]?.ids ?? [])], by));
  while (pk.length < 2) pk.push(unit([...(fl[pk.length + 1]?.ids.slice(0, 2) ?? []), ...(dp[pk.length]?.ids ?? [])], by));
  // Overtime trios: each of the top three lines' two best attackers with that pair's better puck-mover.
  const ot = [0, 1, 2].map((i) => {
    const f = [...(fl[i] as Unit).ps].sort((a, b) => offOf(b) - offOf(a)).slice(0, 2);
    const d = [...(dp[i] as Unit).ps].sort((a, b) => offOf(b) - offOf(a)).slice(0, 1);
    return unit([...f, ...d].map((p) => p.id), by);
  });
  const goalies = [by(side.lines.g[0] ?? "") ?? PHANTOM_G, by(side.lines.g[1] ?? "") ?? PHANTOM_G];
  const gNight = goalies.map((g) => rng.normal() * tune.night * (1.25 - ((g.a.gco ?? 70) - 50) / 100));
  const all = [...fl, ...dp].flatMap((u) => u.ps).filter((p) => p.id);
  return { fl, dp, pp, pk, ot, goalies, gi: 0, gNight, mod, plan: {}, all };
}

export class HockeySim {
  readonly rng: Rng;
  readonly tune: Tune;
  readonly sides: [SideState, SideState];
  readonly playoff: boolean;
  score: [number, number] = [0, 0];
  per: [number[], number[]] = [[], []];
  sog: [number[], number[]] = [[], []];
  ev: GEvent[] = [];
  sk: [Record<string, HStat>, Record<string, HStat>] = [{}, {}];
  gl: [Record<string, HStat>, Record<string, HStat>] = [{}, {}];
  tm: [TeamBox, TeamBox] = [
    { ppg: 0, ppn: 0, hit: 0, blk: 0, fow: 0, pim: 0, gv: 0, tk: 0 },
    { ppg: 0, ppn: 0, hit: 0, blk: 0, fow: 0, pim: 0, gv: 0, tk: 0 },
  ];
  /** Periods played so far (3 = regulation over). */
  period = 0;
  ot: 0 | 1 | 2 = 0;
  done = false;
  so: { s: 0 | 1; p: string; g: boolean }[] = [];
  /** A penalty being served: which side has the man advantage, seconds left, and whether a goal ends it. */
  private adv: { s: 0 | 1; left: number; tick: number; double: boolean } | null = null;
  private lastGoalieOnWin: [string, string] = ["", ""];

  constructor(opts: GameOpts) {
    this.rng = makeRng(opts.seed);
    this.tune = opts.tune ?? TUNE;
    this.playoff = !!opts.playoff;
    this.sides = [sideState(opts.home, this.rng, this.tune), sideState(opts.away, this.rng, this.tune)];
    for (const s of [0, 1] as const) {
      for (const p of this.sides[s].all) this.sk[s][p.id] = { gp: 1 };
      const g = this.goalie(s);
      this.gl[s][g.id] = { gp: 1, gs: 1 };
    }
  }

  goalie(s: 0 | 1): HPlayer {
    const st = this.sides[s];
    return st.goalies[st.gi] as HPlayer;
  }
  setPlan(s: 0 | 1, plan: BenchPlan | undefined) {
    this.sides[s].plan = plan ?? {};
  }

  private stat(s: 0 | 1, id: string): HStat {
    return (this.sk[s][id] ??= { gp: 1 });
  }
  private gstat(s: 0 | 1): HStat {
    const g = this.goalie(s);
    return (this.gl[s][g.id] ??= { gp: 1 });
  }
  private addToi(s: 0 | 1, u: Unit, sec: number) {
    for (const p of u.ps) if (p.id) this.stat(s, p.id).toi = (this.stat(s, p.id).toi ?? 0) + sec;
  }

  private pickLine(s: 0 | 1, late: boolean): [Unit, Unit] {
    const st = this.sides[s];
    const ride = st.plan.ride ?? "normal";
    const diff = this.score[s] - this.score[s === 0 ? 1 : 0];
    let fs = F_SHARE;
    let ds = D_SHARE;
    if (ride === "roll") {
      fs = [0.29, 0.27, 0.24, 0.2];
      ds = [0.36, 0.34, 0.3];
    } else if (ride === "ride" || (late && diff < 0 && diff >= -2)) {
      fs = [0.4, 0.32, 0.19, 0.09];
      ds = [0.43, 0.36, 0.21];
    } else if (late && diff > 0 && diff <= 2) {
      // Protecting a lead: the line that defends best gets more of the work.
      fs = [0.33, 0.29, 0.25, 0.13];
    }
    const pick = (shares: number[]) => {
      let u = this.rng.next();
      for (let i = 0; i < shares.length; i++) {
        u -= shares[i] as number;
        if (u < 0) return i;
      }
      return shares.length - 1;
    };
    return [st.fl[pick(fs)] as Unit, st.dp[pick(ds)] as Unit];
  }

  private chooseShooter(units: Unit[]): { p: HPlayer; u: Unit } {
    let total = 0;
    for (const u of units) for (const w of u.shotW) total += w;
    let x = this.rng.next() * total;
    for (const u of units)
      for (let i = 0; i < u.ps.length; i++) {
        x -= u.shotW[i] as number;
        if (x < 0) return { p: u.ps[i] as HPlayer, u };
      }
    const u = units[0] as Unit;
    return { p: u.ps[0] as HPlayer, u };
  }

  private chooseAssist(units: Unit[], skip: string[]): HPlayer | null {
    const list: HPlayer[] = [];
    const ws: number[] = [];
    let total = 0;
    for (const u of units)
      for (const p of u.ps) {
        if (!p.id || skip.includes(p.id)) continue;
        const w = Math.pow(Math.max(6, play(p.a.pas ?? 55) - 45), TUNE.aPow) * (p.p === "D" ? 0.8 : 1);
        list.push(p);
        ws.push(w);
        total += w;
      }
    if (!list.length) return null;
    let x = this.rng.next() * total;
    for (let i = 0; i < list.length; i++) {
      x -= ws[i] as number;
      if (x < 0) return list[i] as HPlayer;
    }
    return list[list.length - 1] as HPlayer;
  }

  /** One shot on goal by side s. Returns true when it went in. */
  private shoot(s: 0 | 1, units: Unit[], defUnits: Unit[], t: number, str: Strength, base: number, quality = 1): boolean {
    const T = this.tune;
    const o = s === 0 ? 1 : 0;
    const perIx = Math.min(this.period, 3);
    this.sog[s][perIx] = (this.sog[s][perIx] ?? 0) + 1;
    const { p } = this.chooseShooter(units);
    if (p.id) this.stat(s, p.id).sog = (this.stat(s, p.id).sog ?? 0) + 1;
    const pas = units.reduce((sum, u) => sum + u.pas * u.ps.length, 0) / Math.max(1, units.reduce((n, u) => n + u.ps.length, 0));
    const og = this.goalie(o);
    const empty = str === "en";
    let chance: number;
    if (empty) chance = T.enSh;
    else {
      const gq = goalieOf(og) + (this.sides[o].mod.g ?? 0);
      const sht = play(p.a.sht ?? 55);
      chance = base * (p.p === "D" ? T.dShot : 1) * Math.exp((T.kSht * (sht - T.sht0)) / 10) * (1 + Math.max(0, sht - 87) * T.elite) * (1 + (T.kPas * (pas - T.pas0)) / 30) * Math.exp((-T.kGoalie * (gq - T.g0)) / 10 - (this.sides[o].gNight[this.sides[o].gi] as number)) * quality * (s === 0 ? T.home : 1);
      const gs = this.gstat(o);
      gs.sa = (gs.sa ?? 0) + 1;
    }
    const x = Math.round(20 + this.rng.next() * 60);
    const y = Math.round(p.p === "D" ? 48 + this.rng.next() * 12 : 6 + this.rng.next() * 30);
    if (this.rng.next() >= chance) {
      if (!empty && quality * (p.a.sht ?? 55) > 95 && this.rng.next() < 0.2 && og.id) this.ev.push({ t, k: "s", s: o, p: og.id, a1: p.id, x, y });
      return false;
    }
    // Goal.
    this.score[s]++;
    this.per[s][perIx] = (this.per[s][perIx] ?? 0) + 1;
    if (!empty) {
      const gs = this.gstat(o);
      gs.ga = (gs.ga ?? 0) + 1;
    }
    const pp = str === "pp";
    const a1 = this.rng.next() < (pp ? T.a1pp : empty ? 0.7 : T.a1) ? this.chooseAssist(units, [p.id]) : null;
    const a2 = a1 && this.rng.next() < (pp ? T.a2pp : empty ? 0.4 : T.a2) ? this.chooseAssist(units, [p.id, a1.id]) : null;
    if (p.id) {
      const st = this.stat(s, p.id);
      st.g = (st.g ?? 0) + 1;
      if (pp) {
        st.ppg = (st.ppg ?? 0) + 1;
        st.ppp = (st.ppp ?? 0) + 1;
      }
      if (str === "sh") st.shg = (st.shg ?? 0) + 1;
      if (this.period >= 3) st.otg = (st.otg ?? 0) + 1;
    }
    for (const a of [a1, a2])
      if (a?.id) {
        const st = this.stat(s, a.id);
        st.a = (st.a ?? 0) + 1;
        if (pp) st.ppp = (st.ppp ?? 0) + 1;
      }
    if (!pp) {
      for (const u of units) for (const q of u.ps) if (q.id) this.stat(s, q.id).pm = (this.stat(s, q.id).pm ?? 0) + 1;
      for (const u of defUnits) for (const q of u.ps) if (q.id) this.stat(o, q.id).pm = (this.stat(o, q.id).pm ?? 0) - 1;
    } else this.tm[s].ppg++;
    const e: GEvent = { t, k: "g", s, p: p.id, str, x, y, sc: [this.score[0], this.score[1]] };
    if (a1?.id) e.a1 = a1.id;
    if (a2?.id) e.a2 = a2.id;
    this.ev.push(e);
    // The goalie in net when a side last took the lead is the one who can win it.
    if (this.score[s] === this.score[o] + 1) {
      this.lastGoalieOnWin[s] = this.goalie(s).id;
      this.lastGoalieOnWin[o] = this.goalie(o).id;
      this.gwCandidate[s] = p.id;
    }
    return true;
  }
  private gwCandidate: [string, string] = ["", ""];

  private penalty(s: 0 | 1, u: Unit[], t: number): void {
    const T = this.tune;
    const o = s === 0 ? 1 : 0;
    const ps = u.flatMap((x) => x.ps).filter((p) => p.id);
    if (!ps.length) return;
    let total = 0;
    for (const p of ps) total += 10 + p.td.pn;
    let x = this.rng.next() * total;
    let who = ps[0] as HPlayer;
    for (const p of ps) {
      x -= 10 + p.td.pn;
      if (x < 0) {
        who = p;
        break;
      }
    }
    const roll = this.rng.next();
    const add = (side: 0 | 1, id: string, min: number) => {
      if (id) this.stat(side, id).pim = (this.stat(side, id).pim ?? 0) + min;
      this.tm[side].pim += min;
    };
    if (roll < T.fight + T.rough) {
      // Both sides sit: no power play.
      const fight = roll < T.fight;
      const other = [...this.sides[o].fl, ...this.sides[o].dp].flatMap((y) => y.ps).filter((p) => p.id);
      const foe = other.sort((a, b) => b.td.pn + (b.a.phy ?? 50) - (a.td.pn + (a.a.phy ?? 50)))[Math.floor(this.rng.next() * Math.min(5, other.length))];
      const min = fight ? 5 : 2;
      add(s, who.id, min);
      if (foe) add(o, foe.id, min);
      this.ev.push({ t, k: fight ? "f" : "p", s, p: who.id, ...(foe ? { a1: foe.id } : {}), m: min, why: fight ? "Fighting" : "Roughing (both sides)" });
      return;
    }
    const double = roll < T.fight + T.rough + T.doubleMinor;
    const min = double ? 4 : 2;
    add(s, who.id, min);
    if (this.rng.next() < T.misconduct * 4 && who.id) add(s, who.id, 10);
    this.tm[o].ppn++;
    this.adv = { s: o, left: min * 60, tick: 0, double };
    this.ev.push({ t, k: "p", s, p: who.id, m: min, why: double ? "High-sticking (double minor)" : (PEN_WHY[Math.floor(this.rng.next() * PEN_WHY.length)] as string) });
  }

  /** Play the next regulation period, or a playoff overtime period. */
  playPeriod(): void {
    if (this.done) return;
    const T = this.tune;
    const reg = this.period < 3;
    const base = this.period * 1200;
    for (const s of [0, 1] as const) {
      const st = this.sides[s];
      if (st.plan.swap && st.gi === 0 && (st.goalies[1] as HPlayer).id) this.changeGoalie(s, base);
    }
    for (let tick = 0; tick < 60; tick++) {
      const t = base + tick * 20;
      const left = 1200 - tick * 20;
      const late = this.period === 2 && tick >= 40;
      // Faceoff.
      if (this.rng.next() < T.faceoff) {
        const a = (this.sides[0].fl[0] as Unit).fo;
        const b = (this.sides[1].fl[0] as Unit).fo;
        const homeWins = this.rng.next() < 0.5 + (a - b) * 0.004;
        this.tm[homeWins ? 0 : 1].fow++;
      }
      if (this.adv) {
        this.powerPlayTick(t);
        if (!reg && this.suddenDeath()) return;
        continue;
      }
      const lines: [[Unit, Unit], [Unit, Unit]] = [this.pickLine(0, late), this.pickLine(1, late)];
      // Last change: the home bench can send a chosen line out against their top line.
      const match = this.sides[0].plan.match;
      if (match != null && lines[1][0] === this.sides[1].fl[0] && this.rng.next() < 0.65) lines[0][0] = (this.sides[0].fl[match] ?? lines[0][0]) as Unit;
      // Empty net late in the third.
      if (reg && this.period === 2) {
        const diff = this.score[0] - this.score[1];
        if (diff !== 0 && Math.abs(diff) <= 2) {
          const trail: 0 | 1 = diff < 0 ? 0 : 1;
          const pullAt = this.sides[trail].plan.pull ?? (Math.abs(diff) === 1 ? 110 : 170);
          if (pullAt > 0 && left <= pullAt) {
            this.emptyNetTick(trail, t);
            continue;
          }
        }
      }
      for (const s of [0, 1] as const) {
        this.addToi(s, lines[s][0], 20);
        this.addToi(s, lines[s][1], 20);
      }
      for (const s of [0, 1] as const) {
        const o = s === 0 ? 1 : 0;
        const st = this.sides[s];
        const os = this.sides[o];
        const mine = lines[s];
        const theirs = lines[o];
        const off = (0.66 * mine[0].off + 0.34 * mine[1].off) * (1 + (mine[0].mod * 0.66 + mine[1].mod * 0.34) / 100) + (st.mod.off ?? 0);
        const def = (0.45 * theirs[0].def + 0.55 * theirs[1].def) * (1 + (theirs[0].mod * 0.45 + theirs[1].mod * 0.55) / 100) + (os.mod.def ?? 0);
        const diff = this.score[s] - this.score[o];
        const chase = 1 - clamp(diff, -2, 2) * T.chase * (this.period >= 1 ? 1 : 0.4);
        const pace = (st.plan.pace === "push" ? 1.07 : st.plan.pace === "sit" ? 0.93 : 1) * (os.plan.pace === "push" ? 1.05 : os.plan.pace === "sit" ? 0.95 : 1) * (st.mod.pace ?? 1);
        const pShot = T.shot * Math.exp((T.kOff * (off - T.off0)) / 1 - (T.kDef * (def - T.def0)) / 1) * chase * pace * (s === 0 ? T.home : 1);
        if (this.rng.next() < pShot) {
          const quality = (1 + (off - def) * 0.003) * (os.plan.pace === "sit" ? 0.97 : 1) * (st.plan.pace === "sit" ? 0.98 : 1);
          let goal = this.shoot(s, mine, theirs, t + Math.floor(this.rng.next() * 20), "ev", T.sh, quality);
          if (!goal && this.rng.next() < T.rebound) goal = this.shoot(s, mine, theirs, t + 19, "ev", T.sh, T.reboundSh);
          if (goal && !reg) {
            this.finish(1);
            return;
          }
        }
      }
      // A penalty.
      const penMod0 = (0.6 + (lines[0][0].pen * 3 + lines[0][1].pen * 2) / 5 / 125) * (this.sides[0].mod.pen ?? 1);
      const penMod1 = (0.6 + (lines[1][0].pen * 3 + lines[1][1].pen * 2) / 5 / 125) * (this.sides[1].mod.pen ?? 1);
      const r = this.rng.next();
      const calls = this.playoff ? 0.86 : 1;
      if (r < T.pen * penMod0 * calls) this.penalty(0, lines[0], t);
      else if (r < T.pen * penMod0 * calls + T.pen * penMod1 * calls) this.penalty(1, lines[1], t);
    }
    this.ev.push({ t: base + 1200, k: "e", s: 0 });
    for (const s of [0, 1] as const) {
      this.per[s][this.period] ??= 0;
      this.sog[s][this.period] ??= 0;
    }
    this.period++;
    // A goalie having a bad night comes out after two.
    if (this.period === 2)
      for (const s of [0, 1] as const) {
        const gs = this.gstat(s);
        if ((gs.ga ?? 0) >= 5 && this.sides[s].gi === 0 && (this.sides[s].goalies[1] as HPlayer).id) this.changeGoalie(s, this.period * 1200);
      }
    if (this.period >= 3 && this.score[0] !== this.score[1]) this.finish(this.period > 3 ? 1 : 0);
  }

  private suddenDeath(): boolean {
    if (this.score[0] !== this.score[1]) {
      this.finish(1);
      return true;
    }
    return false;
  }

  private changeGoalie(s: 0 | 1, t: number) {
    const st = this.sides[s];
    st.gi = st.gi === 0 ? 1 : 0;
    const g = this.goalie(s);
    this.gl[s][g.id] ??= { gp: 1 };
    this.ev.push({ t, k: "c", s, p: g.id });
  }

  private powerPlayTick(t: number) {
    const T = this.tune;
    const adv = this.adv as NonNullable<HockeySim["adv"]>;
    const s = adv.s;
    const o = s === 0 ? 1 : 0;
    const st = this.sides[s];
    const os = this.sides[o];
    const ui = adv.tick % 6 < 4 ? 0 : 1;
    const ppu = st.pp[ui] as Unit;
    const pku = os.pk[adv.tick % 6 < 3 ? 0 : 1] as Unit;
    this.addToi(s, ppu, 20);
    this.addToi(o, pku, 20);
    const off = ppu.off + (st.mod.pp ?? 0) + (st.mod.off ?? 0) * 0.5;
    const def = pku.def + (os.mod.pk ?? 0) + (os.mod.def ?? 0) * 0.5;
    let over = false;
    if (this.rng.next() < T.ppShot * Math.exp(T.kOff * 1.25 * (off - T.off0 - 6) - T.kDef * 1.25 * (def - T.def0 - 4))) {
      if (this.shoot(s, [ppu], [pku], t + Math.floor(this.rng.next() * 20), "pp", T.ppSh)) {
        // A goal ends a minor; a double minor loses its first two minutes.
        if (adv.double && adv.left > 120) {
          adv.left = 120;
          adv.double = false;
          adv.tick = 0;
          return;
        }
        over = true;
      }
    } else if (this.rng.next() < T.shShot) {
      this.shoot(o, [pku], [ppu], t + Math.floor(this.rng.next() * 20), "sh", T.shSh);
    }
    adv.left -= 20;
    adv.tick++;
    if (over || adv.left <= 0) this.adv = null;
  }

  private emptyNetTick(trail: 0 | 1, t: number) {
    const T = this.tune;
    const lead = trail === 0 ? 1 : 0;
    const st = this.sides[trail];
    const os = this.sides[lead];
    const six = st.pp[0] as Unit;
    const five = [os.fl[this.rng.next() < 0.5 ? 0 : 2] as Unit, os.dp[0] as Unit];
    this.addToi(trail, six, 20);
    for (const u of five) this.addToi(lead, u, 20);
    const off = six.off + (st.mod.off ?? 0);
    const def = 0.45 * (five[0] as Unit).def + 0.55 * (five[1] as Unit).def + (os.mod.def ?? 0);
    if (this.rng.next() < T.shot * T.pullShot * Math.exp(T.kOff * (off - T.off0) - T.kDef * (def - T.def0))) this.shoot(trail, [six], five, t + Math.floor(this.rng.next() * 20), "ev", T.sh, 1.1);
    else if (this.rng.next() < T.enShot) this.shoot(lead, five, [six], t + Math.floor(this.rng.next() * 20), "en", T.sh);
  }

  /** Regular-season overtime: five minutes of 3-on-3. */
  overtime(): void {
    if (this.done || this.period < 3 || this.score[0] !== this.score[1]) return;
    if (this.playoff) {
      while (!this.done) this.playPeriod();
      return;
    }
    const T = this.tune;
    this.per[0][3] = 0;
    this.per[1][3] = 0;
    this.sog[0][3] = 0;
    this.sog[1][3] = 0;
    for (let tick = 0; tick < 15 && !this.done; tick++) {
      const t = 3600 + tick * 20;
      const units: [Unit, Unit] = [this.sides[0].ot[tick % 3] as Unit, this.sides[1].ot[(tick + 1) % 3] as Unit];
      this.addToi(0, units[0], 20);
      this.addToi(1, units[1], 20);
      for (const s of [0, 1] as const) {
        const o = s === 0 ? 1 : 0;
        const off = units[s].off;
        const def = units[o].def;
        if (this.rng.next() < T.otShot * Math.exp(T.kOff * (off - T.off0 - 6) - T.kDef * (def - T.def0))) {
          if (this.shoot(s, [units[s]], [units[o]], t + Math.floor(this.rng.next() * 20), "ev", T.otSh)) {
            this.period = 4;
            this.finish(1);
            return;
          }
        }
      }
    }
    this.period = 4;
    this.shootout();
  }

  private shootout() {
    const T = this.tune;
    const order = (s: 0 | 1) =>
      [...this.sides[s].all]
        .filter((p) => p.p !== "D" || (p.a.sht ?? 0) > 80)
        .sort((a, b) => (b.a.sht ?? 0) + (b.a.hnd ?? 0) - ((a.a.sht ?? 0) + (a.a.hnd ?? 0)));
    const shooters: [HPlayer[], HPlayer[]] = [order(0), order(1)];
    const made: [number, number] = [0, 0];
    const attempt = (s: 0 | 1, i: number) => {
      const o = s === 0 ? 1 : 0;
      const p = shooters[s][i % Math.max(1, shooters[s].length)] ?? PHANTOM;
      const skill = ((p.a.sht ?? 55) + (p.a.hnd ?? 55)) / 2;
      const gq = goalieOf(this.goalie(o));
      const g = this.rng.next() < T.soBase * Math.exp((0.3 * (skill - 78)) / 10 - (0.3 * (gq - T.g0)) / 10);
      if (g) made[s]++;
      this.so.push({ s, p: p.id, g });
    };
    // Away shoots first here; three rounds, then one at a time.
    for (let i = 0; i < 3; i++) {
      attempt(1, i);
      attempt(0, i);
      const left = 2 - i;
      if (Math.abs(made[0] - made[1]) > left) break;
    }
    let i = 3;
    while (made[0] === made[1] && i < 40) {
      attempt(1, i);
      attempt(0, i);
      i++;
    }
    const w: 0 | 1 = made[0] > made[1] ? 0 : 1;
    this.score[w]++;
    this.ev.push({ t: 3900, k: "g", s: w, str: "so", sc: [this.score[0], this.score[1]] });
    this.lastGoalieOnWin = [this.goalie(0).id, this.goalie(1).id];
    this.gwCandidate[w] = "";
    this.finish(2);
  }

  private finish(ot: 0 | 1 | 2) {
    if (this.done) return;
    this.done = true;
    this.ot = ot;
    const T = this.tune;
    const w: 0 | 1 = this.score[0] > this.score[1] ? 0 : 1;
    const l = w === 0 ? 1 : 0;
    // Goalie time and decisions.
    const total = ot === 2 ? 3900 : Math.max(3600, ...this.ev.filter((e) => e.k === "g" && e.str !== "so").map((e) => e.t));
    for (const s of [0, 1] as const) {
      const ids = Object.keys(this.gl[s]);
      const change = this.ev.find((e) => e.k === "c" && e.s === s);
      ids.forEach((id, i) => {
        const g = this.gl[s][id] as HStat;
        g.toi = change ? (i === 0 ? change.t : Math.max(0, total - change.t)) : total;
      });
      const dec = this.lastGoalieOnWin[s] || this.goalie(s).id;
      const g = (this.gl[s][dec] ??= { gp: 1 });
      if (s === w) g.w = 1;
      else if (ot) g.otl = 1;
      else g.l = 1;
      if (ids.length === 1 && (g.ga ?? 0) === 0 && this.score[s === 0 ? 1 : 0] === 0) g.so = 1;
    }
    if (this.gwCandidate[w]) {
      // The winning goal is the one that put the winner one past the loser's final score.
      const need = this.score[l] + 1;
      let n = 0;
      for (const e of this.ev)
        if (e.k === "g" && e.s === w && e.p) {
          n++;
          if (n === need) {
            this.stat(w, e.p).gwg = 1;
            break;
          }
        }
    }
    // Hits, blocks, takeaways and giveaways: a team total for the night, handed out by ice time and habit.
    for (const s of [0, 1] as const) {
      const o = s === 0 ? 1 : 0;
      const st = this.sides[s];
      const shotsAgainst = this.sog[o].reduce((a, b) => a + b, 0);
      const deal = (mean: number, weight: (p: HPlayer) => number, key: "hit" | "blk" | "tk" | "gv") => {
        const n = Math.max(0, Math.round(mean + this.rng.normal() * Math.sqrt(mean) * 0.9));
        const ws = st.all.map((p) => ((this.sk[s][p.id]?.toi ?? 0) / 900) * weight(p));
        const sum = ws.reduce((a, b) => a + b, 0) || 1;
        for (let i = 0; i < n; i++) {
          let x = this.rng.next() * sum;
          for (let j = 0; j < ws.length; j++) {
            x -= ws[j] as number;
            if (x < 0) {
              const p = st.all[j] as HPlayer;
              const line = this.stat(s, p.id);
              line[key] = (line[key] ?? 0) + 1;
              break;
            }
          }
        }
        this.tm[s][key] += n;
      };
      deal(T.hits * (st.mod.hit ?? 1), (p) => Math.pow(0.2 + p.td.h / 40, 1.6), "hit");
      deal((T.blocks * shotsAgainst) / 28, (p) => (p.p === "D" ? 1.7 : 1) * Math.pow(0.25 + p.td.b / 45, 1.4), "blk");
      deal(T.take, (p) => 0.4 + ((p.a.dfs ?? 55) - 40) / 40, "tk");
      deal(T.give, (p) => 0.5 + ((p.a.hnd ?? 55) - 40) / 60 + (p.p === "D" ? 0.2 : 0), "gv");
    }
  }

  box(): Box {
    const out: Box = { score: [this.score[0], this.score[1]], per: this.per, sog: this.sog, ev: this.ev, sk: this.sk, gl: this.gl, tm: this.tm, stars: this.stars() };
    if (this.ot) out.ot = this.ot;
    if (this.so.length) out.so = this.so;
    return out;
  }

  private stars(): string[] {
    const w: 0 | 1 = this.score[0] > this.score[1] ? 0 : 1;
    const rows: { id: string; v: number }[] = [];
    for (const s of [0, 1] as const) {
      for (const [id, st] of Object.entries(this.sk[s])) rows.push({ id, v: (st.g ?? 0) * 1 + (st.a ?? 0) * 0.65 + (st.gwg ?? 0) * 0.5 + (s === w ? 0.15 : 0) });
      for (const [id, st] of Object.entries(this.gl[s])) {
        const sa = st.sa ?? 0;
        const ga = st.ga ?? 0;
        rows.push({ id, v: sa >= 15 ? (sa - ga) * 0.085 - ga * 0.55 + (st.w ?? 0) * 0.5 + (st.so ?? 0) * 1 : 0 });
      }
    }
    return rows
      .sort((a, b) => b.v - a.v)
      .slice(0, 3)
      .map((r) => r.id);
  }
}

/** Play a whole game with optional bench plans per period (index 0–2, then overtime). */
export function simGame(opts: GameOpts, plans?: { home?: (BenchPlan | undefined)[]; away?: (BenchPlan | undefined)[] }): Box {
  const sim = new HockeySim(opts);
  for (let p = 0; p < 3; p++) {
    sim.setPlan(0, plans?.home?.[p]);
    sim.setPlan(1, plans?.away?.[p]);
    sim.playPeriod();
  }
  if (!sim.done) sim.overtime();
  return sim.box();
}
