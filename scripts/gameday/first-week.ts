// Basketball career's first high school games, the same ones every way they can be played: simmed, just the moments, and by hand with modeled thumbs.
//   bun scripts/gameday/first-week.ts <POS> <careers> [way,way]     ways: sim, moments, poor, average, good (career's own thumb), slow, ordinary, sharp (the arcade game's), waits (sharp, and he waits until his man's feet are wrong)
// A tiredness line for each: how many minutes of his shift had gone when his legs did.
import { TRIAL } from "./ahead";
import { Waits } from "./waits";
import { overall } from "@/lib/career/nba/world/ratings";
import { CareerGame } from "@/lib/career/nba/engine/game";
import { Thumb } from "@/lib/career/nba/engine/thumb";
import { hsAsk } from "@/lib/career/nba/world/hs";
import { simGame } from "@/lib/career/nba/world/sim";
import { collegeAsk } from "@/lib/career/nba/world/college";
import { begin, run, stageOf, testKit } from "@/lib/career/nba/world/testkit";
import { readFileSync } from "node:fs";
import { toGame } from "@/lib/career/nba/engine/player";
import { toPlayer } from "@/lib/rebuild/nba/play/sim";
import { FEEL } from "@/lib/rebuild/nba/play/ratings";
import { FIVE } from "@/lib/park/game/gold";
import { KEY } from "@/lib/rebuild/nba/play/keyed";
import { makeRng } from "@/lib/games/rng";
import { WholeThumb } from "@/lib/rebuild/nba/play/bot";
/** Somebody's very first game: looks for half a second before he does anything, runs at his man, mashes moves, throws it to nobody in particular, and lets go of the ball when he lets go. */
class Beginner {
  private next = 0; private rel = -1;
  /** `slow` = he takes this many steps longer over everything (somebody who stands there with the ball and thinks). */
  constructor(readonly s: any, readonly rng: any, readonly slow = 0) {}
  press() {
    const s = this.s, me = s.me(), t = s.career.team; if (!me || s.phase === "final") return;
    if (me.shot && me.shot.rel < 0 && !me.shot.auto) { if (this.rel < 0) this.rel = Math.max(3, me.shot.ideal + Math.round(this.rng.normal() * 9)); if (me.shot.t >= this.rel) (s.shootUp(t), (this.rel = -1)); return; }
    this.rel = -1; const has = s.ball.state === "held" && s.ball.holder === me.i;
    if (s.phase === "ft") { if (has && s.ft && s.ft.wait === 0 && me.act === "idle") s.shootDown(t); return; }
    if (s.phase !== "live" || s.n < this.next) return;
    this.next = s.n + 22 + this.slow + this.rng.int(24 + this.slow); const u = this.rng.next(), a = this.rng.next() * 6.283;
    if (me.side === 1) { s.stick(t, 0, 0); if (u < 0.25) s.steal(t); else if (u < 0.4) s.contest(t); return; }
    if (s.loose()) return s.shootDown(t);
    const [dx, dy] = [25 - me.x, 5.25 - me.y], l = Math.hypot(dx, dy) || 1; if (!has) { s.stick(t, (dx / l) * 0.6 + Math.cos(a) * 0.4, (dy / l) * 0.6 + Math.sin(a) * 0.4); if (u < 0.4) s.call(t, 0); return; }
    s.stick(t, dx / l, dy / l);
    if (l < 7 || (l < 24 && u < 0.16)) s.shootDown(t); else if (u < 0.36) { const m = this.rng.pick(s.side(0).filter((x: any) => x !== me)); s.pass(t, m.i); } else if (u < 0.75) { s.dribble(t); this.next = s.n + 8 + this.slow; }
  }
}
const [pos = "SG", N = "20", only = ""] = process.argv.slice(2), k = testKit();
/** LEVEL=pro: not his first week but a real pro game, with him moved to OVR overall (90 when left out) on a real team. */
const PRO = process.env["LEVEL"] === "pro", data = JSON.parse(readFileSync("public/rebuild-data/nba.v1.json", "utf8")), P5 = ["PG", "SG", "SF", "PF", "C"];
const ros = (t: number) => data.players.filter((x: any) => x.t === t && x.r !== "tw" && !x.out).sort((a: any, b: any) => b.mpg - a.mpg).slice(0, 10).sort((a: any, b: any) => P5.indexOf(a.p) - P5.indexOf(b.p)).map(toPlayer);
function proGame(p: any, seed: number, mode: string): any {
  const [u, v] = [(seed * 7) % 30, (seed * 7 + 11) % 30], us = ros(u); us[P5.indexOf(p.pos)] = toGame(p);
  const side = (t: number, roster: any) => ({ name: data.teams[t].ab, ab: data.teams[t].ab, c: data.teams[t].c, c2: data.teams[t].c2, ovr: 78, roster });
  return { sport: "nba", mode, level: "pro", seed, player: p, us: side(u, us), them: side(v, ros(v)), home: seed % 2 === 0, role: { starter: true, share: 0.72 }, trust: 60, chem: 60 };
}
// (TAP=1: he turns his takeover on the moment it is full.)
// (KEYS='{"cost":0.3}': other numbers for how the defense keys on him, on trial.)
// (FEELS='{"board":0}': other numbers for his ratings' jobs.)
Object.assign(FEEL as any, JSON.parse(process.env["FEELS"] ?? "{}"));
Object.assign(KEY, JSON.parse(process.env["KEYS"] ?? "{}"));
Object.assign(FIVE, JSON.parse(process.env["FIVE"] ?? "{}"));
const WAYS = (only || "sim,moments,beginner,poor,average,good,slow,ordinary,sharp").split(",");
const T: Record<string, Record<string, number>> = {}; const add = (w: string, m: string, v: number) => ((T[w] ??= {})[m] = (T[w]![m] ?? 0) + v);
let ovr = 0, sta = 0;
for (let seed = 1; seed <= Number(N); seed++) {
  let s = begin(k, { seed: seed * 31, pos: pos as any, build: seed % 6 });
  if (!process.env["OLD"]) (s.player as any).open = true;
  if (PRO) { const b = k.engine.tables[pos]!.starters[seed % 6]!.build; s.player.age = 27; s.player.ceil = { ...s.player.ceil, ...b.ceil }; s.player.now = { ...k.engine.tables[pos]!.start(b, 27) } as any; for (let q = 0; q < 40 && Math.round(overall(s.player)) !== Number(process.env["OVR"] ?? 90); q++) { const by = overall(s.player) < Number(process.env["OVR"] ?? 90) ? 1 : -1; for (const a of Object.keys(s.player.now)) s.player.now[a as "sta"] = Math.min(99, Math.max(30, s.player.now[a as "sta"]! + by)); } } if (process.env["STA"]) s.player.now["sta"] = Number(process.env["STA"]); ovr += overall(s.player); sta += s.player.now["sta"]!;
  // (LEVEL=college: his career simmed up to his first college game.)
  if (process.env["LEVEL"] === "college") s = run(k, s, (x) => stageOf(k, x) === "college", { stay: 2 });
  // (SET='{"drb":90}': these ratings of his and no others.)
  Object.assign(s.player.now, JSON.parse(process.env["SET"] ?? "{}"));
  for (const w of WAYS) {
    const how = w === "sim" ? "sim" : w === "moments" ? "moments" : "full"; const ask = PRO ? proGame(s.player, seed * 31, how) : process.env["LEVEL"] === "college" ? collegeAsk(s.world as any, s.player, 0, how as any, true) : hsAsk(s.world as any, s.player, 0, w === "sim" ? "sim" : w === "moments" ? "moments" : "full", true);
    let r: any;
    if (w === "sim") r = simGame(ask);
    else {
      const g = new CareerGame(ask, { ease: 0.3, cpu: 0, arcade: true, sharp: true, shifts: true, flow: true, plays: true, stunts: true, ...(process.env["GUARD"] ? { guard: true, read: true } : {}) } as any), rng = makeRng(seed + 5);
      const own = { poor: 0.25, average: 0.6, moments: 0.6, good: 0.9 }[w];
      while (g.carry()) {
        const h = g.hoop as any, t: any = w === "beginner" ? new Beginner(h, rng) : w === "stands" ? new Beginner(h, rng, 150) : w === "stands3" ? new Beginner(h, rng, 90) : own !== undefined ? new Thumb(h, rng, own) : w === "waits" ? new Waits(h, h.career.team, new WholeThumb(h, h.career.team, rng, "sharp", "ordinary"), rng) : new WholeThumb(h, h.career.team, rng, (w === "slow" ? "slower" : w) as any, "ordinary");
        let from = h.gclock, q = h.q, seen = 0, on = 0, shot = ""; add(w, "shifts", 1); if (process.env["NOKEY"]) h.attention = () => 0; if (process.env["BEFORE"]) h.career.usual = undefined; /* (BEFORE=1: the defense keys on points alone, as it was.) */ const own0 = [...h.score];
        for (let i = 0; i < 60 * 60 * 9; i++) {
          const c0 = h.gclock; t.press(); if (process.env["TAP"]) { if (h.sigReady && h.phase === "live" && h.takeOver()) add(w, "taken", 1); if (h.n < h.sigUntil) add(w, "litSteps", 1); add(w, "allSteps", 1); } const over = g.tick(); const me = h.me(); if (process.env["WHY"] && me && h.phase === "live") { add(w, "steps", 1); if (h.ball.state === "held" && h.ball.holder === me.i) add(w, me.act === "idle" ? "ball" : "shooting", 1); } if (h.q === q) on += Math.max(0, c0 - h.gclock); q = h.q;
          for (; seen < h.events.length; seen++) { const e = h.events[seen]; if (e.k === "tired") add(w, "tiredShifts", 1), add(w, "tiredAt", on / 3600); if (me && e.k === "steal" && e.e === me.i) add(w, e.how === "pass" ? "passed away" : "stripped", 1); if (me && e.k === "charge" && e.e === me.i) add(w, "charged", 1); if (e.k === "clock") add(w, "clock", 1); if (me && process.env["WHY"]) { if (e.k === "release" && e.e === me.i && e.kind !== "ft") { shot = e.kind === "dunk" ? "dunk" : `${e.kind === "jumper" ? (e.dist < 9 ? "short shot" : e.three ? "three" : "mid-range") : "lay-up"}, ${e.grade}`; add(w, `shot:${shot}`, 1); } if (e.k === "make" && e.e === me.i && shot) add(w, `made:${shot}`, e.pts); } }
          if (over) break;
        }
        add(w, "shiftMin", on / 3600); { const c = h.career.team; add(w, "on+", h.score[c] - own0[c] - (h.score[1 - c] - own0[1 - c])); add(w, "raw", 0); } void from; g.settle();
      }
      r = g.result(); add(w, "gt", g.grader.total); add(w, "gp", g.grader.plays); for (const [k, v] of Object.entries(g.grader.did)) add(w, `did:${k}`, v as number); { const by: Record<string, number> = {}; for (const n of g.grader.notes) by[n.t] = (by[n.t] ?? 0) + n.v; for (const [k, v] of Object.entries(by)) add(w, `note:${k}`, v); }
    }
    add(w, "n", 1); for (const m of ["min", "pts", "fga", "fgm", "ast", "tov", "reb", "orb", "stl"]) add(w, m, r.stats[m] ?? 0); add(w, "grade", r.grade); add(w, "won", r.won ? 1 : 0); add(w, "us", r.score[0]); add(w, "them", r.score[1]);
  }
}
console.log(`${TRIAL.trim()}${process.env["KEYS"] ? ` keys ${process.env["KEYS"]}` : ""}: ${pos}, overall ${(ovr / +N).toFixed(0)}, stamina ${(sta / +N).toFixed(0)}, ${N} careers`);
for (const [w, x] of Object.entries(T)) { const a = (m: string, d = 1) => ((x[m] ?? 0) / x["n"]!).toFixed(d); console.log(`${w.padEnd(9)} ${a("min", 0)} min  ${a("pts")} pts on ${a("fga")} (${Math.round((100 * x["fgm"]!) / (x["fga"] || 1))}%)  ${a("ast")} ast  ${a("reb")} reb (${a("orb")} off)  ${a("tov")} tov [stripped ${a("stripped")}, passed away ${a("passed away")}, charged ${a("charged")}, team's clock and out of bounds ${a("clock")}]  grade ${a("grade", 0)}  ${process.env["TAP"] ? `takeovers ${a("taken")}, on ${Math.round((100 * (x["litSteps"] ?? 0)) / (x["allSteps"] || 1))}% of his time` : ""}  +/- with him on ${a("on+")}  won ${Math.round(100 * x["won"]! / x["n"]!)}%  ${a("us", 0)}-${a("them", 0)}${x["shifts"] ? `  · ${a("shifts")} shifts of ${(x["shiftMin"]! / x["shifts"]!).toFixed(1)} min, legs gone in ${x["tiredShifts"] ?? 0} of ${x["shifts"]}, after ${((x["tiredAt"] ?? 0) / (x["tiredShifts"] || 1)).toFixed(1)} min` : ""}`); }
if (process.env["WHY"]) { const ks = [...new Set(Object.values(T).flatMap((x) => Object.keys(x)))].filter((k) => k.startsWith("note:")); console.log("what the grade is made of, points a game:"); for (const k of ks.sort()) console.log(`  ${k.slice(5).padEnd(26)} ` + Object.entries(T).map(([w, x]) => `${w} ${((x[k] ?? 0) / x["n"]!).toFixed(1)}`).join("   ")); console.log("seconds a game the ball is his to do something with, of all he is out there: " + Object.entries(T).map(([w, x]) => `${w} ${((x["ball"] ?? 0) / 60 / x["n"]!).toFixed(0)} of ${((x["steps"] ?? 0) / 60 / x["n"]!).toFixed(0)}`).join("   ")); console.log("his shots: how many a game, and points each"); for (const k of [...new Set(Object.values(T).flatMap((x) => Object.keys(x)))].filter((k) => k.startsWith("shot:")).sort()) console.log(`  ${k.slice(5).padEnd(22)} ` + Object.entries(T).map(([w, x]) => `${w} ${((x[k] ?? 0) / x["n"]!).toFixed(1)} at ${((x[`made:${k.slice(5)}`] ?? 0) / (x[k] || 1)).toFixed(2)}`).join("   ")); console.log("  all of it, for each possession  " + Object.entries(T).map(([w, x]) => `${w} ${((x["gt"] ?? 0) / (x["gp"] || 1)).toFixed(3)}`).join("   ")); }
