/**
 * Rebuild NBA — a game you're watching or coaching. It runs the same engine as every other game
 * from the same seed, so watching gives exactly the result simming would have. Every coaching
 * move is saved with the possession it came on, so a game that was closed picks up where it was
 * and can never be replayed for a better result.
 */
import { listed } from "@/lib/rebuild/called";
import { arcadeOn } from "@/lib/rebuild/arcade";
import { putStand } from "./play/stretch";
import { NGameSim, type CoachAct, type PlayEvent } from "./engine";
import { applyResult, setupGame } from "./league";
import type { NbaSave } from "./save";
import { simDay, userGameToday } from "./season";
import type { NGame, NPlayer } from "./types";

export type LiveMode = "watch" | "coach";

export const lastOf = (n: string) => listed(n, plainSurname);
const plainSurname = (n: string) => {
  const parts = n.split(" ");
  const tail = parts[parts.length - 1]!;
  return /^(Jr\.?|Sr\.?|II|III|IV)$/.test(tail) && parts.length > 2 ? `${parts[parts.length - 2]} ${tail}` : tail;
};

export interface StopNote {
  k: "run" | "ourrun" | "foul" | "quarter" | "clutch" | "timeout" | "tired" | "final";
  t: string;
  x?: string;
}

export class Live {
  readonly sim: NGameSim;
  readonly me: 0 | 1;
  readonly acts: [number, CoachAct][];
  /** Moves already said out loud (so a stop isn't repeated). */
  private said = new Set<string>();
  private rivalTo = -99;
  constructor(
    readonly save: NbaSave,
    readonly g: NGame,
    readonly mode: LiveMode,
    acts: [number, CoachAct][] = [],
    at = 0,
  ) {
    const s = setupGame(save, g);
    this.sim = new NGameSim(s.home, s.away, s.seed, { log: true, neutral: g.k === "cupf", ...(save.blk2 ? { blk2: true } : {}), ...(save.ft2 ? { ft2: true } : {}) });
    this.me = g.h === save.team ? 0 : 1;
    this.acts = [];
    // Replay what was already played.
    let i = 0;
    let guard = 0;
    while (!this.sim.done && guard++ < 2000) {
      while (i < acts.length && acts[i]![0] <= this.sim.n) this.act(acts[i++]![1]);
      if (this.sim.n >= at && i >= acts.length) break;
      this.step();
    }
    this.stops();
  }

  get opp(): 0 | 1 {
    return (1 - this.me) as 0 | 1;
  }
  players(side: 0 | 1): NPlayer[] {
    return this.sim.sides[side].inp.pl;
  }

  /** One possession, after the other bench has had its say. */
  step(): PlayEvent[] {
    const from = this.sim.log!.length;
    if (this.mode === "coach") this.rival();
    this.sim.step();
    return this.sim.log!.slice(from);
  }

  act(a: CoachAct): boolean {
    const ok = this.sim.act(this.me, a);
    if (ok) this.acts.push([this.sim.n, a]);
    return ok;
  }

  /** The other coach reacts to a game you're coaching: he stops your runs and doubles the man who's hurting him. */
  private rival() {
    const s = this.sim;
    const us = s.sides[this.me];
    const them = s.sides[this.opp];
    if (us.run >= 9 && them.to > 1 && s.n - this.rivalTo > 14 && s.left > 60) {
      if (s.act(this.opp, { k: "timeout" })) this.rivalTo = s.n;
    }
    if (s.n % 8 !== 0 || s.n < 40) return;
    let top = -1;
    let best = 0;
    us.st.forEach((r, i) => {
      const min = r[1]! / 60;
      if (min >= 8 && r[2]! / min > 0.86 && r[2]! >= 18 && r[2]! > best) {
        best = r[2]!;
        top = i;
      }
    });
    if (top >= 0 && them.dbl !== top) s.act(this.opp, { k: "dbl", p: top });
    else if (top < 0 && them.dbl !== null && them.inp.dbl === undefined) s.act(this.opp, { k: "dbl", p: null });
  }

  /** Legs left, 0–100, from how long he's been out there without a rest. */
  energy(side: 0 | 1, i: number): number {
    const s = this.sim.sides[side];
    const base = 100 - (s.inp.pl[i]!.fat ?? 0) * 0.12;
    return Math.round(Math.max(12, base - Math.max(0, s.stint[i]! - 60) * 0.075 - (s.st[i]![1]! / 60) * 0.35));
  }

  /** Anything since the last look that a coach would want to stop for. */
  stops(): StopNote[] {
    const s = this.sim;
    const us = s.sides[this.me];
    const them = s.sides[this.opp];
    const out: StopNote[] = [];
    const once = (key: string, n: StopNote) => {
      if (this.said.has(key)) return;
      this.said.add(key);
      out.push(n);
    };
    if (s.done) {
      once("final", { k: "final", t: "Final" });
      return out;
    }
    if (s.per > 0) once(`q${s.per}`, { k: "quarter", t: s.per === 2 ? "Halftime" : s.per === 4 ? "Overtime" : s.per > 4 ? "Another overtime" : `End of the ${["first", "", "third"][s.per - 1] ?? ""} quarter`, x: this.quarterRead() });
    if (them.run >= 9) once(`run${Math.floor(s.n / 26)}`, { k: "run", t: `They're on a ${them.run}-0 run`, x: us.to > 0 ? "A timeout kills their momentum and gets your five a breather." : "You're out of timeouts." });
    us.st.forEach((r, i) => {
      if (!us.on.includes(i)) return;
      const pf = r[15]!;
      const p = us.inp.pl[i]!;
      if (p.ovr >= 78 && ((s.per <= 1 && pf >= 3) || (s.per === 2 && pf >= 4) || (s.per >= 3 && pf >= 5))) once(`pf${i}:${pf}`, { k: "foul", t: `${lastOf(p.n)} has ${pf} fouls`, x: us.back ? "Nobody sits him before the next rest." : us.hold ? "You set this five, so nobody sits him but you." : "Your bench will sit him unless you say otherwise." });
      if (us.hold && us.stint[i]! > 660) once(`t${i}:${Math.floor(s.n / 40)}`, { k: "tired", t: `${lastOf(p.n)} needs a rest`, x: "He's been out there more than eleven minutes straight. Tired players miss shots." });
    });
    if (this.clutch()) once("clutch", { k: "clutch", t: "Winning time", x: "Under three minutes and it's close. You can call the play on every trip from here." });
    return out;
  }

  clutch(): boolean {
    const s = this.sim;
    return !s.done && s.per >= 3 && s.left <= 180 && Math.abs(s.sides[0].score - s.sides[1].score) <= 8;
  }

  quarterRead(): string {
    const s = this.sim;
    const us = s.sides[this.me];
    const them = s.sides[this.opp];
    const k = us.q.length - 2;
    const [a, b] = [us.q[k] ?? 0, them.q[k] ?? 0];
    const top = us.st.map((r, i) => ({ i, v: r[2]! })).sort((x, y) => y.v - x.v)[0];
    return `${a > b ? `You won it ${a}-${b}.` : a < b ? `They won it ${b}-${a}.` : `Even at ${a}.`}${top && top.v ? ` ${lastOf(us.inp.pl[top.i]!.n)} has ${top.v}.` : ""}`;
  }

  /** What an assistant would whisper right now, most useful first. */
  whispers(): { t: string; act?: CoachAct; label?: string }[] {
    const s = this.sim;
    const us = s.sides[this.me];
    const them = s.sides[this.opp];
    const out: { t: string; act?: CoachAct; label?: string }[] = [];
    const hot = us.on.map((i) => ({ i, r: us.st[i]! })).filter((x) => x.r[3]! >= 4 && x.r[3]! / x.r[4]! >= 0.6).sort((a, b) => b.r[3]! / b.r[4]! - a.r[3]! / a.r[4]!)[0];
    if (hot && us.feed !== hot.i) out.push({ t: `${lastOf(us.inp.pl[hot.i]!.n)} is ${hot.r[3]} for ${hot.r[4]}. Keep going to him.`, act: { k: "feed", p: hot.i }, label: "Feed him" });
    const killer = them.on.map((i) => ({ i, r: them.st[i]! })).sort((a, b) => b.r[2]! - a.r[2]!)[0];
    if (killer && killer.r[2]! >= 16 && killer.r[2]! / Math.max(6, killer.r[1]! / 60) >= 0.75 && us.dbl !== killer.i) out.push({ t: `${lastOf(them.inp.pl[killer.i]!.n)} has ${killer.r[2]}. Send a second man at him.`, act: { k: "dbl", p: killer.i }, label: "Double him" });
    // (New look: their man is hot and somebody on your floor is built to take him.)
    const fit = arcadeOn() && killer && killer.r[2]! >= 12 ? s.takers(this.me, killer.i)[0] : undefined;
    if (killer && fit && fit.v > 0.025 && !(us.guard?.on === killer.i && us.guard.d === fit.d)) out.unshift({ t: `${lastOf(them.inp.pl[killer.i]!.n)} has ${killer.r[2]}. Put ${lastOf(us.inp.pl[fit.d]!.n)} on him.`, act: { k: "guard", to: { d: fit.d, on: killer.i } }, label: `${lastOf(us.inp.pl[fit.d]!.n)} takes him` });
    if (them.run >= 7 && us.to > 0) out.push({ t: `They've scored ${them.run} straight.`, act: { k: "timeout" }, label: "Timeout" });
    const tired = us.on.filter((i) => this.energy(this.me, i) < 52).sort((a, b) => this.energy(this.me, a) - this.energy(this.me, b))[0];
    if (tired !== undefined && us.hold) {
      const sub = this.bench().find((b) => b.e >= 75);
      if (sub) out.push({ t: `${lastOf(us.inp.pl[tired]!.n)} is running on fumes.`, act: { k: "sub", out: tired, in: sub.i }, label: `${lastOf(us.inp.pl[sub.i]!.n)} in` });
    }
    return out.slice(0, 2);
  }

  /** Your bench, best first, with legs and fouls. */
  bench(): { i: number; p: NPlayer; e: number; pf: number }[] {
    const us = this.sim.sides[this.me];
    return us.inp.order.filter((i) => !us.on.includes(i) && us.st[i]![15]! < 6).map((i) => ({ i, p: us.inp.pl[i]!, e: this.energy(this.me, i), pf: us.st[i]![15]! }));
  }

  /** Plays you could call for the next trip: the best look for each of your better options. */
  calls(): { p: number; z: 0 | 1 | 2; t: string; x: string; v: number }[] {
    const us = this.sim.sides[this.me];
    const them = this.sim.sides[this.opp];
    const out = us.on.map((i, slot) => {
      const e = us.ep[i]!;
      const p = us.inp.pl[i]!;
      const g = them.ep[them.on[slot] ?? them.on[0]!]!;
      const guard = them.inp.pl[them.on[slot] ?? them.on[0]!]!;
      const need3 = us.score - them.score <= -3 && this.sim.left < 30;
      const ev = [(e.mRim - (them.rimProt - 70) * 0.0026 - (g.pdf - 70) * 0.0009) * 2 * 1.06, (e.mMid - (g.pdf - 70) * 0.0018) * 2, (e.m3 - (g.pdf - 70) * 0.0018) * 3 * (need3 ? 1.6 : 1)];
      const z = ev.indexOf(Math.max(...ev)) as 0 | 1 | 2;
      const big = p.p === "C" || p.p === "PF";
      const how = z === 0 ? (big ? "post up inside" : "attack the rim") : z === 1 ? "pull up from mid-range" : e.create > 0.05 ? "step-back three" : "catch and shoot three";
      return { p: i, z, t: `${lastOf(p.n)}: ${how}`, x: `${lastOf(guard.n)} is on him${g.pdf >= 82 ? " and he can guard" : g.pdf <= 62 ? " and he can't stay in front" : ""}. ${this.energy(this.me, i) < 50 ? "He's tired. " : ""}${us.st[i]![3]}-${us.st[i]![4]} tonight.`, v: ev[z]! * (0.75 + e.use / 260) };
    });
    return out.sort((a, b) => b.v - a.v).slice(0, 3);
  }
}

/** The line of text for one play. */
export function playText(live: Live, e: PlayEvent): string | null {
  const pl = live.players(e.s);
  const other = live.players((1 - e.s) as 0 | 1);
  const n = (i: number | undefined, l = pl) => (i === undefined || !l[i] ? "" : lastOf(l[i]!.n));
  switch (e.k) {
    case "make":
      return `${n(e.p)} ${e.z === 2 ? "hits a three" : e.z === 0 ? "scores inside" : "knocks down the jumper"}${e.p2 !== undefined ? ` (${n(e.p2)} assist)` : ""}`;
    case "miss":
      return e.p2 !== undefined ? `${n(e.p2, other)} blocks ${n(e.p)}` : `${n(e.p)} misses ${e.z === 2 ? "the three" : e.z === 0 ? "at the rim" : "the jumper"}`;
    case "ft":
      return `${n(e.p)} ${e.v ? "makes" : "misses"} the free throw`;
    case "tov":
      return e.p2 !== undefined ? `${n(e.p2, other)} steals it from ${n(e.p)}` : `${n(e.p)} turns it over`;
    case "foul":
      return `Foul on ${n(e.p)}`;
    case "reb":
      return e.v ? `${n(e.p)} grabs the offensive rebound` : null;
    case "sub":
      return `${n(e.p)} in for ${n(e.p2)}`;
    case "to":
      return `Timeout, ${live.save.teams[e.s === 0 ? live.g.h : live.g.a]!.n}`;
    case "tip":
      return "Tip-off";
    default:
      return null;
  }
}

/** A few lines on how a finished game was won or lost (kept with the box score). */
export function report(live: Live): string[] {
  const s = live.sim;
  const us = s.sides[live.me];
  const them = s.sides[live.opp];
  const out: string[] = [];
  const won = us.score > them.score;
  // The biggest run, from the play list.
  let run = 0;
  let side = -1;
  let best = { n: 0, s: 0, q: 1 };
  let [ph, pa] = [0, 0];
  let changes = 0;
  let lead = 0;
  for (const e of s.log!) {
    const d = e.hs - ph + (e.as - pa);
    if (d > 0) {
      const w = e.hs > ph ? 0 : 1;
      run = w === side ? run + d : d;
      side = w;
      if (run > best.n) best = { n: run, s: w, q: e.q };
      const now = Math.sign(e.hs - e.as);
      if (now !== 0 && lead !== 0 && now !== lead) changes++;
      if (now !== 0) lead = now;
    }
    ph = e.hs;
    pa = e.as;
  }
  const where = best.q > 4 ? "overtime" : `the ${["first", "second", "third", "fourth"][best.q - 1]} quarter`;
  if (best.n >= 9) out.push(best.s === live.me ? `Your ${best.n}-0 run in ${where} ${won ? "opened it up" : "wasn't enough"}.` : `Their ${best.n}-0 run in ${where} ${won ? "didn't break you" : "decided it"}.`);
  else if (changes >= 8) out.push(`Back and forth all night: ${changes} lead changes.`);
  const sum = (x: typeof us, k: number) => x.st.reduce((v, r) => v + r[k]!, 0);
  const tpm = sum(us, 5) - sum(them, 5);
  const reb = sum(us, 9) + sum(us, 10) - sum(them, 9) - sum(them, 10);
  const tov = sum(them, 14) - sum(us, 14);
  const edges = [
    { v: tpm * 3, t: tpm > 0 ? `You made ${tpm} more threes.` : `They made ${-tpm} more threes.` },
    { v: reb * 1.1, t: reb > 0 ? `You won the boards by ${reb}.` : `They won the boards by ${-reb}.` },
    { v: tov * 1.6, t: tov > 0 ? `They turned it over ${tov} more times.` : `You turned it over ${-tov} more times.` },
  ].filter((e) => (won ? e.v > 5 : e.v < -5));
  edges.sort((a, b) => Math.abs(b.v) - Math.abs(a.v));
  if (edges[0]) out.push(edges[0].t);
  const pm = us.st.map((r, i) => ({ i, v: r[16]!, m: r[1]! / 60 })).filter((x) => x.m >= 14).sort((a, b) => b.v - a.v);
  if (pm[0] && pm[0].v >= 6) out.push(`${lastOf(us.inp.pl[pm[0].i]!.n)} was the difference: ${pm[0].v > 0 ? "+" : ""}${pm[0].v} with him on the floor.`);
  return out;
}

export function startLive(save: NbaSave, mode: LiveMode): boolean {
  const g = userGameToday(save);
  if (!g) return false;
  if (!save.live || save.live.gid !== g.id) save.live = { gid: g.id, mode, acts: [] };
  return true;
}
export function openLive(save: NbaSave): Live | null {
  const l = save.live;
  const g = l && save.games.find((x) => x.id === l.gid && x.hs === undefined);
  if (!l || !g) return null;
  if (!l.stand) return new Live(save, g, l.mode, l.acts, l.at ?? 0);
  // (A game he was playing himself: what he played stands.)
  const live = new Live(save, g, l.mode, l.acts);
  putStand(live.sim, l.stand.game);
  return live;
}

/** The game is over (or was left): the bench finishes it, the result is booked and the rest of the day is played. */
export function finishLive(save: NbaSave): number | null {
  const live = openLive(save);
  delete save.live;
  if (!live) return null;
  let guard = 0;
  while (!live.sim.done && guard++ < 2000) live.step();
  const res = applyResult(save, live.g, live.sim.result(), { notes: report(live) });
  simDay(save, { mine: { g: live.g, hurt: res.hurt } });
  return live.g.id;
}

