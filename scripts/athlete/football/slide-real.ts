/* eslint-disable @typescript-eslint/no-explicit-any */
// The backs of 16 real downs, turning to run by speed alone (stage3d.ts did that until Stage.backs() went by the man and the ball), and how fast their planted feet slide; no browser.
// bun scripts/athlete/football/slide-real.ts ; SHOW=1 prints two of the turns frame by frame.
import { readFileSync } from "node:fs";
import * as THREE from "three";
await import("./slide"); // (sets up the page it needs)
const { Athlete, Drive } = await import("../../../src/components/rebuild/athlete/athlete");
const { padBuild } = await import("../../../src/components/rebuild/gameday/body3d");
const { makeRng } = await import("@/lib/games/rng"); const { autoDepth, lineupFrom } = await import("@/lib/rebuild/depth"); const { newSave, rosterOf } = await import("@/lib/rebuild/season"); const { PASS_PLAYS } = await import("@/lib/rebuild/play/design"); const { botStep, PlaySim } = await import("@/lib/rebuild/play/sim");
const pack = JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8"));
const save = (newSave as any)(pack, 6, 0, 3), L = (t: number) => lineupFrom(autoDepth(rosterOf(save, t)), rosterOf(save, t));
const H = Number(process.env.H ?? 3);
const turn = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a)); const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
const sums: Record<string, [number, number]> = {}; const add = (k: string, d: number, n: number) => { const w = (sums[k] ??= [0, 0]); w[0] += d; w[1] += n; };
const v = new THREE.Vector3(); let shown = 0;
for (let p = 0; p < 16; p++) {
  const sim = new PlaySim({ off: L(p % 32), def: L((p * 5 + 3) % 32), play: PASS_PLAYS[(p * 3) % PASS_PLAYS.length]!, look: p % 2 ? "zone" : "man", los: 20 + ((p * 7) % 60), rng: makeRng(100 + p), arcade: { o: 0, d: 0 } } as any) as any;
  const men = sim.ents.filter((e: any) => /^(CB|S)/.test(e.role)).map((e: any, i: number) => { const b = padBuild(0.35); const ath = new Athlete(H, b, null, false); ath.pad(b); const drive = new Drive(); drive.look = 0; return { e, ath, drive, face: Math.PI, ran: false, since: 0, vx: 0, vy: 0, was: [[], []] as number[][], f: 0, seed: (i * 0.21) % 1, log: [] as string[] }; });
  sim.snap(); let now = 0;
  for (let k = -30; k < 260 && !sim.result && (sim.phase === "live" || sim.phase === "air"); k++) {
    if (k >= 0) { botStep(sim); sim.step(); } now += 1 / 60;
    for (const m of men) { const e = m.e; if (e.pose !== "cover" && k >= 0) { m.was = [[], []]; continue; }
      const mvx = k < 0 ? 0 : e.vx, mvy = k < 0 ? 0 : e.vy, sp = Math.hypot(mvx, mvy);
      if (m.ran ? sp >= 3 : sp <= 6.5) m.since = now; else if (now - m.since > (m.ran ? 0.3 : 0.2)) [m.ran, m.since] = [!m.ran, now];
      const to = sim.ball.air ? { x: sim.ball.air.x1, y: sim.ball.air.y1 } : sim.qb; const head = m.ran ? e.dir : Math.atan2(to.x - e.x, to.y - e.y);
      const most = 5.5 / 60, was = m.face; m.face += clamp(turn(m.face, head) * Math.min(1, 12 / 60), -most, most);
      const s = Math.sin(m.face), c = Math.cos(m.face), vf = (mvx * s + mvy * c) / H, vl = (-mvx * c + mvy * s) / H;
      m.ath.root.position.set(e.x, 0, -e.y); m.ath.root.rotation.y = Math.PI - m.face; m.ath.root.updateMatrixWorld(true);
      const af = clamp((vf - m.vx) * 60, -12, 12), al = clamp((vl - m.vy) * 60, -12, 12); m.vx += (vf - m.vx) / 6; m.vy += (vl - m.vy) / 6;
      m.ath.move({ dt: 1 / 60, vf, vl, af: af * 0.8, al: al * 0.8, low: sp < 4.5, ball: false, snap: m.f === 0, clock: now, seed: m.seed, turn: 0, arcade: "light" });
      m.ath.turning = false; m.ath.finish(m.drive, 1 / 60, m.f === 0); m.ath.quick = 15; m.ath.steady(1 / 60, 7.5, [m.f < 2, m.f < 2]); m.f++; m.ath.root.updateMatrixWorld(true);
      const spun = Math.abs(turn(was, m.face)) * 60; const feet: string[] = [];
      [20, 24].forEach((b, i) => { m.ath.bones[b]!.getWorldPosition(v).divideScalar(H); const o = m.was[i]!; if (k > 0 && o.length && v.y < 0.025 && o[1]! < 0.025) { const d = Math.hypot(v.x - o[0]!, v.z - o[2]!) * 60; add("all", d, 1); add(spun > 5 ? "turning" : "not", d, 1); if (spun > 5) add(`turning at ${Math.round(sp / H * 2) / 2}`, d, 1); feet.push(d.toFixed(1)); } else feet.push("-"); m.was[i] = [v.x, v.y, v.z]; });
      const a = m.ath as any; m.log.push(`${sim.t.toFixed(2)} sp ${(sp / H).toFixed(2)} rel ${Math.atan2(vl, vf).toFixed(2)} spun ${spun.toFixed(1)} twist ${a.twist.toFixed(2)} hop ${a.hop.map((x: number) => x.toFixed(2))} off ${a.off.map((x: any) => (x.length() / H).toFixed(2))} ways ${a.ways.map((w: any) => `${w.id}${w.mirror ? "'" : ""}:${w.k.toFixed(2)}`).join("+")} slide ${feet} y ${m.was.map((x) => x[1]!.toFixed(3))}`);
      if (process.env.SHOW && spun > 5 && m.log.length > 6 && !(m as any).st) (m as any).st = m.log.length;
    } }
  for (const m of men) if ((m as any).st && shown < 2 && p > 2) { shown++; console.log(`-- ${p} ${m.e.role}\n` + m.log.slice((m as any).st - 4, (m as any).st + 34).join("\n")); }
}
console.log(Object.entries(sums).sort().map(([k, [d, n]]) => `${k} ${(d / n).toFixed(2)} (${n})`).join(" | "));
