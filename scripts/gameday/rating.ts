/**
 * Arcade career: the same man, the same games, one rating changed. What is different, and is it something a person would notice?
 *   bun scripts/gameday/rating.ts <rating> [low] [high] [games] [position]      env MIN=12 (minutes he stays out there)
 */
import { readFileSync } from "node:fs";
import { makeRng } from "../../src/lib/games/rng";
import { STRETCH_CLOCK } from "../../src/lib/rebuild/nba/play/arcade";
import { WholeThumb } from "../../src/lib/rebuild/nba/play/bot";
import { fineOf } from "../../src/lib/rebuild/nba/play/career";
import { FEEL } from "../../src/lib/rebuild/nba/play/ratings";
import { HoopSim, toPlayer, type PPlayer } from "../../src/lib/rebuild/nba/play/sim";
const [what = "sta", lo = "68", hi = "88", N = "8", pos = "SG"] = process.argv.slice(2);
// (OLD=1: without the jobs ratings.ts gives them.)
if (process.env["OLD"]) Object.assign(FEEL, { lay: 0, cls: 0, pst: 0, dnk: 0, str: 0, shot: [0, 0, 0], jams: [-99, -99], over: [70, 0], idf: 0, pdf: 0, acc: [0, 0, 0], vrt: 0, swb: 0, pac: [0, 0], vsn: 0, sees: 0, gone: 0, board: 0 });
const MIN = Number(process.env["MIN"] ?? 12);
const pack = JSON.parse(readFileSync("public/rebuild-data/nba.v1.json", "utf8")); const O = ["PG", "SG", "SF", "PF", "C"];
const ros = (t: number): PPlayer[] => { const p = pack.players.filter((x: any) => x.t === t && x.r !== "tw" && !x.out).sort((a: any, b: any) => b.mpg - a.mpg); return [...p.slice(0, 5).sort((a: any, b: any) => O.indexOf(a.p) - O.indexOf(b.p) || a.ht - b.ht), ...p.slice(5, 10)].map(toPlayer); };
export function run(v: number) {
  const S: Record<string, number> = {}; const late: Record<string, number> = {}; const add = (k: string, x = 1) => (S[k] = (S[k] ?? 0) + x); const addL = (k: string, x = 1) => (late[k] = (late[k] ?? 0) + x);
  for (let g = 0; g < Number(N); g++) {
    const us = ros((g * 5) % 30); const at = O.indexOf(pos); const him = us[at]!;
    const f = { ...fineOf(him), [what]: v } as any; const a = what in him.a ? { ...him.a, [what]: v } : him.a; if (what === "hnd") f.hnd = v;
    us[at] = { ...him, id: "me", a, cx: { f, feel: true } } as PPlayer;
    const sim = new HoopSim({ seed: 40 + g, off: [], teams: [us, ros((g * 5 + 11) % 30)] as any, mode: "game", quarter: 12, human: [true, false], ease: 0.3, start: { q: 2, left: MIN * 60, score: [20, 20], fouls: [0, 0], off: 0, pf: [[], []], energy: [[], []] } as any, arcade: { flow: true, plays: true, stunts: true, clock: STRETCH_CLOCK }, career: { team: 0, id: "me", chem: 60, trust: 60, level: "pro" } });
    const th = new WholeThumb(sim, 0, makeRng(g + 1), "sharp", "ordinary"); let seen = 0, v0 = 0, top = 0; let go: { x: number; y: number; t: number } | null = null;
    while (sim.phase !== "final" && sim.gclock > 0) {
      th.press(); sim.step(); const me = sim.me(); if (!me) break;
      { // How far he gets in the first half second from standing still, and with the ball.
        if (v0 < 1.5 && Math.hypot(me.vx, me.vy) >= 1.5) go = { x: me.x, y: me.y, t: 0 }; v0 = Math.hypot(me.vx, me.vy); if (go && ++go.t === 30) { add("starts"); add("first half second", Math.hypot(me.x - go.x, me.y - go.y)); go = null; }
        if (sim.ball.state === "held" && sim.ball.holder === me.i && v0 > 11 && v0 < 24) add("ball steps"), add("with the ball", v0); if (me.jump > 0) top = Math.max(top, me.z); else if (top) add("jumps"), add("height", top), (top = 0); }
      const end = sim.gclock < 4 * 3600; const v2 = Math.hypot(me.vx, me.vy);
      if (end) { addL("steps"); late["top"] = Math.max(late["top"] ?? 0, v2 < 24 ? v2 : 0); if (v2 > 12) addL("run", v2), addL("runs"); }
      for (; seen < sim.events.length; seen++) { const e = sim.events[seen]! as any;
        const mine = e.e === me.i; const by = e.by === me.i;
        if (e.k === "release" && mine && e.kind !== "ft") { add("fga"); add(`${e.kind} tried`); if (e.kind === "jumper" && end) addL("jumpers"); if (e.three) add("threes tried"); add("look", e.chance); add("perfect", e.grade === "perfect" ? 1 : 0); }
        if (e.k === "make" && mine) { add("fgm"); add("pts", e.pts); add(`${e.kind} made`); if (e.kind === "jumper" && end) addL("jumpers made"); }
        if (e.k === "release" && !mine && e.kind !== "ft") { const s = sim.ents[e.e]!; if (s.team === 0 && s.from === me.i && s.caught < 150) add("off his pass"), add("their look", e.chance); if (s.team === 1 && Math.hypot(s.x - me.x, s.y - me.y) < 6) add("near him"), add("their chance near him", e.chance); }
        if (e.k === "reb" && mine) add(e.off ? "off boards" : "def boards"); if (e.k === "steal" && by) add("steals"); if (e.k === "steal" && mine) add("lost it"); if (e.k === "block" && by) add("blocks"); if (e.k === "block" && mine) add("blocked"); if (e.k === "down" && by) add("put down"); }
    }
    const me = sim.me() ?? sim.ents[0]!; add("assists", me.st.ast); addL("legs", sim.energy[0][at] ?? 0);
  }
  return { S, late };
}
if (import.meta.main) {
  if (process.env["SHORT"]) {
    // One line: what this rating is for.
    const A = run(Number(lo)).S, B = run(Number(hi)).S; const av = (k: string, n: string, d: number) => `${((A[k] ?? 0) / (A[n] || 1)).toFixed(d)} → ${((B[k] ?? 0) / (B[n] || 1)).toFixed(d)}`; const per = (k: string) => `${((A[k] ?? 0) / +N).toFixed(1)} → ${((B[k] ?? 0) / +N).toFixed(1)}`;
    const JOB: Record<string, () => string> = { spd: () => `running with the ball ${av("with the ball", "ball steps", 1)} ft/s`, acc: () => `gets away in the first half second ${av("first half second", "starts", 1)} ft`, vrt: () => `jumps ${av("height", "jumps", 2)} ft`, swb: () => `with the ball ${av("with the ball", "ball steps", 1)} ft/s`, pac: () => `a teammate's shot off his pass ${av("their look", "off his pass", 2)}`, vsn: () => `a teammate's shot off his pass ${av("their look", "off his pass", 2)}, passes to a shot ${per("off his pass")}`, idf: () => `their chance near him ${av("their chance near him", "near him", 2)}`, pdf: () => `their chance near him ${av("their chance near him", "near him", 2)}`, orb: () => `offensive boards ${per("off boards")}`, drb: () => `defensive boards ${per("def boards")}`, stl: () => `steals ${per("steals")}`, blk: () => `blocks ${per("blocks")}`, hnd: () => `men beaten ${per("put down")}, ball lost ${per("lost it")}` };
    console.log(`${what} (${pos}) ${JOB[what] ? JOB[what]!() + " · " : ""}his own looks ${av("look", "fga", 3)} · lay-ups ${per("layup tried")}, dunks ${per("dunk tried")} · points ${per("pts")}`); process.exit(0);
  }
  const n = Number(N), A = run(Number(lo)), B = run(Number(hi)); const r = (x = 0) => (x / n).toFixed(1); const pc = (x: any, k: string) => `${((100 * (x[`${k} made`] ?? 0)) / Math.max(1, x[`${k} tried`] ?? 0)).toFixed(0)}% of ${r(x[`${k} tried`])}`;
  console.log(`${what} ${lo} → ${hi} · ${n} shifts of ${MIN} game minutes, ${pos}`);
  for (const k of [...new Set([...Object.keys(A.S), ...Object.keys(B.S)])].sort()) if (!/tried|made|look|perfect|steps|starts|jumps|first half|with the|height|off his|near him/.test(k)) console.log(`  ${k.padEnd(12)} ${r(A.S[k])} → ${r(B.S[k])}`);
  for (const k of ["jumper", "layup", "dunk"]) console.log(`  ${k.padEnd(12)} ${pc(A.S, k)} → ${pc(B.S, k)}`);
  const av = (k: string, n: string, d = 2) => console.log(`  ${k.padEnd(24)} ${((A.S[k] ?? 0) / (A.S[n] || 1)).toFixed(d)} → ${((B.S[k] ?? 0) / (B.S[n] || 1)).toFixed(d)}`);
  av("first half second", "starts", 1); av("with the ball", "ball steps", 1); av("height", "jumps"); av("their look", "off his pass"); av("their chance near him", "near him"); av("look", "fga");
  const L = (x: any) => `legs ${(x.legs / n).toFixed(2)}, running ${(x.run / x.runs).toFixed(1)} ft/s, jump shots ${((100 * (x["jumpers made"] ?? 0)) / Math.max(1, x["jumpers"] ?? 0)).toFixed(0)}% of ${x["jumpers"] ?? 0}`;
  console.log(`  last 4 minutes: ${L(A.late)} → ${L(B.late)}`);
}
