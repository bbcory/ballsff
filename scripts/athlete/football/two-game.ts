// Football chat 2's moves in real downs. two-game.html?arcade=1&n=20&seed=5 plays 20 passing downs without drawing them and
// counts what jumps (the way check.ts does: a joint further than 0.16 heights in a frame) and what slides, by move;
// &more=0 = the same downs without the catalog's packs, &run=1 runs. &from=10 starts at the eleventh down.
// &show=brOut,brPost&save=x: finds each move in those downs and takes its picture, from the game's camera and close up.
import * as THREE from "three";
import { Stage, stageReady } from "@/components/rebuild/gameday/stage3d";
import { loadAthletes } from "@/components/rebuild/athlete/athlete";
import { has, likeOf, type PackId, want } from "@/components/rebuild/athlete/packs";
import { loadHero } from "@/components/rebuild/athlete/hero";
import { makeRng } from "@/lib/games/rng";
import { autoDepth, lineupFrom } from "@/lib/rebuild/depth";
import { newSave, rosterOf } from "@/lib/rebuild/season";
import { PASS_PLAYS, RUN_PLAYS } from "@/lib/rebuild/play/design";
import { botStep, cpuCarry, PlaySim } from "@/lib/rebuild/play/sim";
const q = new URLSearchParams(location.search), N = (k: string, d: number) => Number(q.get(k) ?? d);
(globalThis as any).__KEEP = true;
const pack = await (await fetch("/rebuild-data/nfl.v7.json")).json();
await Promise.all([loadAthletes("nfl"), loadHero(1, true), loadHero(2, true)]);
const more = q.get("more") !== "0";
const hasMove = (id: string) => likeOf(id, "nfl") !== id && has(id, "nfl");
if (more) await Promise.all(["routes", "catches", "coverage", "cheer", "pregame", "line"].map((p) => want(`nfl-${p}` as PackId))); else (globalThis as any).fetch = () => Promise.reject(new Error("no packs in this run"));
await stageReady();
const save = (newSave as any)(pack, 6, 0, 3), L = (t: number) => lineupFrom(autoDepth(rosterOf(save, t)), rosterOf(save, t));
const show = q.get("show")?.split(",") ?? [], pics = show.length > 0;
const [W, H] = pics ? [844, 390] : [96, 64];
const st = new Stage(document.getElementById("g") as HTMLCanvasElement) as any; st.resize(W, H, 1);
const kit = { oc: "#1d3f8f", oc2: "#f2c230", dc: "#7a1230", ez: "#7a1230", ezName: "Washington", own: { c: "#1d3f8f", name: "Los Angeles" }, mid: { c: "#1d3f8f", ab: "LA" }, abs: ["LA", "WAS"] } as any;
const eye = st.look ?? st.composer, draw = eye.render.bind(eye); eye.render = () => undefined;
const JOINTS = [0, 2, 4, 7, 9, 13, 15, 18, 19, 22, 23], v = new THREE.Vector3(), g = 1 / 60;
const seen: Record<string, number> = {}, pops: Record<string, number> = {}, slides: Record<string, [number, number]> = {}, worst: string[] = [];
// How the game carries a man through each move: (left, ahead) as he faces, heights a second, the way the move was drawn.
const ways: Record<string, number[][]> = {}, going = new Map<string, { id: string; f: number }>();
let frames = 0, clock = 0, cost = 0, twice = 0;
const out = document.getElementById("o") as HTMLCanvasElement, cx = out.getContext("2d")!; const found = new Set<string>(); const CW = 422, CH = 195;
if (pics) { out.width = CW * 6; out.height = CH * show.length; cx.font = "14px sans-serif"; }
const camOf = (s: any) => { const b = s.ball; if (s.phase === "live") return { fx: s.qb.x, fy: s.qb.y, back: 13.5, height: 9.4, ahead: 9 }; if (s.phase === "air") return { fx: b.x + (b.air.x1 - b.x) * 0.5, fy: b.y + (b.air.y1 - b.y) * 0.5 - 3, back: 11, height: 7.4, ahead: 8, pan: 0.7 }; if (s.result?.td) return { fx: b.x, fy: b.y, back: 10.5, height: 2.4, ahead: 0, lift: 20, lookUp: 2.4, orbit: Math.PI + 0.5 }; return { fx: b.x, fy: b.y, back: 9.5, height: 5.2, ahead: 3, pan: 0.8 }; };
const aim = (c: any, snap: boolean) => st.aim({ flip: false, lift: 0, speed: 6, orbit: 0, ...c }, g, snap);
const from = N("from", 0), n = N("n", 20), rnd = makeRng(N("seed", 5) + from);
const plays = q.get("run") ? RUN_PLAYS : PASS_PLAYS;
for (let p = from; p < from + n; p++) {
  if (pics && found.size === show.length) break;
  const sim = new PlaySim({ off: L(p % 32), def: L((p * 5 + 3) % 32), play: plays[(p * 3) % plays.length]!, look: p % 2 ? "zone" : "man", los: N("los", 0) || 20 + ((p * 7) % 60), rng: makeRng(100 + p) } as any) as any;
  const was = new Map<string, Float32Array>(), toes = new Map<string, number[]>(), last = new Map<string, string>(), before = new Map<string, string>();
  const frame = async (check: boolean) => {
    const ev = sim.events.splice(0); clock += g; st.events(sim, ev); aim(camOf(sim), frames === 0);
    const over = { clock, shake: 0, toGo: 10, side: "o", plain: !pics };
    const t = performance.now(); st.frame(sim, kit, over, g); cost += performance.now() - t; frames++;
    for (const e of sim.ents) {
      const r = st.rigs.get(e.id), A = r.ath, own: string = r.doing ?? "";
      // (Pictures of a hold two men stay in, too: a second and a half of it.)
      const hold: string = pics && !own && show.includes(r.held?.id) ? r.held.id : "", id = own || hold;
      const thr: number = hold ? (r[`t${id}`] = (r[`t${id}`] ?? 0) + 1 / 90) : r.through;
      if (id && last.get(e.id) !== id + r.nth) { last.set(e.id, id + r.nth); seen[id] = (seen[id] ?? 0) + 1; if (before.get(e.id) === id && hasMove(id)) twice++; before.set(e.id, id); }
      if (pics) {
        // Three moments of it: from the game's camera, then close.
        const k = show.indexOf(id);
        if (k >= 0 && !found.has(id)) {
          const at = [0.22, 0.42, 0.64], i = at.findIndex((x, j) => thr >= x && !r[`pic${j}${id}`]);
          if (i >= 0) {
            r[`pic${i}${id}`] = true;
            const put = (x: number) => cx.drawImage(st.renderer.domElement, x * CW, k * CH, CW, CH);
            const [x, y] = r.spot;
            eye.render = draw;
            st.frame(sim, kit, over, 0); put(i * 2);
            aim({ fx: x, fy: y, back: 7.5, height: 2.6, ahead: 0, lookUp: 1.15, speed: 99, orbit: N("orbit", Math.PI - 0.9) }, true); st.frame(sim, kit, over, 0); put(i * 2 + 1);
            eye.render = () => undefined; aim(camOf(sim), true);
            cx.fillStyle = "#fff"; cx.fillText(`${id} ${thr.toFixed(2)} ${e.role} ${e.p.ht}in ${e.p.wt}lb`, i * 2 * CW + 6, k * CH + 16);
            if (i === 2) found.add(id);
          }
        }
        continue;
      }
      r.root.updateMatrixWorld(true);
      const tag = id + r.nth, go = going.get(e.id);
      if (id && /^(rl|br|ct|sw|db|cv)/.test(id)) {
        const c: any = go?.id === tag ? go : { id: tag, f: 0, h: r.heading, turn: 0 }; going.set(e.id, c);
        const pos = [r.spot[0] / A.H, r.spot[1] / A.H] as const, p0 = (r as any).was2 as readonly [number, number] | undefined, s = Math.sin(r.heading), co = Math.cos(r.heading), m = r.own.flip ? -1 : 1;
        if (p0 && c.f > 0) { const [dx, dy] = [(pos[0] - p0[0]) * 60, (pos[1] - p0[1]) * 60]; const w = ((ways[id] ??= [])[Math.floor(c.f / 2)] ??= [0, 0, 0, 0]); c.turn += Math.atan2(Math.sin(c.h - r.heading), Math.cos(c.h - r.heading)); c.h = r.heading; w[3]! += c.turn * m; w[0]! += (-dx * co + dy * s) * m; w[1]! += dx * s + dy * co; w[2]!++; }
        c.f++; (r as any).was2 = pos;
      }
      const key = id || r.held?.id || e.pose;
      for (const b of [20, 24]) { A.bones[b].getWorldPosition(v).divideScalar(A.H); const o = toes.get(e.id + b); if (o && check && v.y < 0.02 && o[1]! < 0.02) { const s = (slides[key] ??= [0, 0]); s[0] += Math.hypot(v.x - o[0]!, v.z - o[2]!) * 60; s[1]++; } toes.set(e.id + b, [v.x, v.y, v.z]); }
      const now = new Float32Array(33); JOINTS.forEach((b, i) => { A.bones[b].getWorldPosition(v).divideScalar(A.H).toArray(now, i * 3); });
      const w = was.get(e.id); was.set(e.id, now);
      if (!w || !check) continue;
      let m = 0, at = 0; for (let i = 0; i < 11; i++) { const d = Math.hypot(now[i * 3]! - w[i * 3]!, now[i * 3 + 1]! - w[i * 3 + 1]!, now[i * 3 + 2]! - w[i * 3 + 2]!); if (d > m) [m, at] = [d, i]; }
      if (m > 0.16) { pops[key] = (pops[key] ?? 0) + 1; if (hasMove(id) && worst.length < 40) worst.push(`${id} ${m.toFixed(2)} joint ${JOINTS[at]} through ${r.through.toFixed(2)} play ${p} t ${sim.t.toFixed(2)} ${e.role}`); }
    }
  };
  for (let i = 0; i < N("pre", 24); i++) await frame(i > 5);
  sim.snap(); let end = 0, k = 0;
  while (end < N("after", 90) && k++ < 800) {
    if (!sim.result) { sim.phase === "run" && !q.get("run") ? cpuCarry(sim) : botStep(sim); if (sim.phase === "run" && sim.runT > 0.3) { const x = rnd.next(); if (x < 0.012) sim.juke(rnd.next() < 0.5 ? -1 : 1); else if (x < 0.02) sim.truck(); } } else end++;
    sim.step(); await frame(true);
  }
  await new Promise((ok) => setTimeout(ok));
}
if (pics) await fetch(`/shot?name=${q.get("save") ?? "game"}`, { method: "POST", body: await new Promise<Blob>((ok) => out.toBlob((x) => ok(x!))) });
const total = Object.values(pops).reduce((a, x) => a + x, 0), all = Object.values(slides).reduce((a, x) => [a[0] + x[0], a[1] + x[1]], [0, 0]);
const mine = (o: Record<string, any>) => Object.fromEntries(Object.entries(o).filter(([k]) => hasMove(k) || /^(rl|br|rc|ct|sw|db|cl|fr)[A-Z]/.test(k)).sort());
(window as any).result = { downs: n, frames, jumpsPer1000: +((total / (frames * 22)) * 1000).toFixed(2), slide: +(all[0]! / all[1]!).toFixed(3), msPerFrame: +(cost / frames).toFixed(2), twice, minePops: mine(pops), mineSeen: mine(seen), mineSlide: Object.fromEntries(Object.entries(mine(slides)).map(([k, [a, b]]: any) => [k, +(a / b).toFixed(2)])), pops: Object.fromEntries(Object.entries(pops).sort((a, b) => b[1] - a[1]).slice(0, 16)), worst, turns: Object.fromEntries(Object.entries(ways).map(([k, l]) => [k, l.slice(0, 11).map((w) => +(w[3]! / w[2]!).toFixed(2))])), ways: Object.fromEntries(Object.entries(ways).map(([k, l]) => [k, [l[0]?.[2] ?? 0, ...l.filter((_, i) => i % 3 === 0).map((w) => `${(w[0]! / w[2]!).toFixed(1)},${(w[1]! / w[2]!).toFixed(1)},${(w[3]! / w[2]!).toFixed(1)}`)].join(" ")])), missing: show.filter((x) => !found.has(x)) };
document.getElementById("t")!.textContent = "sheet ready " + JSON.stringify((window as any).result, null, 1);
document.title = "done";
