// Plays a lot of downs quickly and reports: which moves came up, the same one twice running for one man, joints that jump
// (further in one frame than a body can go), men left floating or sunk, and what drawing 22 players costs. check.html?n=60
// &called=60: they stand about while a play is picked, and it is called that many steps before the snap (left out: it is called from the start).
// &rules=1: by the arcade game's own rules, as the real screens play it (&arcade=1 is only the look).
import * as THREE from "three";
import { Stage } from "@/components/rebuild/gameday/stage3d";
import { loadAthletes } from "@/components/rebuild/athlete/athlete";
import { makeRng } from "@/lib/games/rng";
import { autoDepth, lineupFrom } from "@/lib/rebuild/depth";
import { newSave, rosterOf } from "@/lib/rebuild/season";
import { PASS_PLAYS, RUN_PLAYS } from "@/lib/rebuild/play/design";
import { botStep, cpuCarry, PlaySim } from "@/lib/rebuild/play/sim";
let picking = false;
const q = new URLSearchParams(location.search), N = (k: string, d: number) => Number(q.get(k) ?? d);
const pack = await (await fetch("/rebuild-data/nfl.v7.json")).json();
await loadAthletes("nfl");
// (The players session's modelled men, where that code is in.)
for (const m of Object.values(import.meta.glob("@/components/rebuild/athlete/hero.ts"))) if (q.get("new")) await Promise.all([((await m()) as any).loadHero(1, true), ((await m()) as any).loadHero(2, true)]);
{ const { want } = await import("@/components/rebuild/athlete/packs"); if (!q.get("nopacks")) for (const p of ["nfl-stances", "nfl-quarterback", "nfl-runs", "nfl-jukes", "nfl-line", "nfl-tackles", "nfl-knockouts", "nfl-kicks", "nfl-stars"] as const) await want(p); }
const save = (newSave as any)(pack, 6, 0, 3), L = (t: number) => lineupFrom(autoDepth(rosterOf(save, t)), rosterOf(save, t));
const st = new Stage(document.getElementById("g") as HTMLCanvasElement) as any; st.resize(96, 64, 1);
const kit = { oc: "#1d3f8f", oc2: "#f2c230", dc: "#7a1230", ez: "#1d3f8f", ezName: "HOME" } as any;
const seen: Record<string, number> = {}, pops: Record<string, number> = {}, worst: string[] = [], ends: Record<string, number> = {}; const ballWorst: string[] = [], joints: Record<string, number> = {}, slides: Record<string, number> = {}; let twice = 0, cost = 0, frames = 0, clock = 0;
// A foot on the grass that moves anyway (heights a second), and men with a foot through or both feet off it.
const slid = { sum: 0, n: 0, bad: 0 }; let sunk = 0, bodies = 0;
const g = 1 / 60, v = new THREE.Vector3(), JOINTS = [0, 2, 4, 7, 9, 13, 15, 18, 19, 22, 23];
const toes = new Map<string, number[]>();
const n = N("n", 60), rnd = makeRng(N("seed", 5));

for (let p = 0; p < n; p++) {
  const run = q.get("pass") ? false : p % 3 !== 2, list = run ? RUN_PLAYS : PASS_PLAYS;
  const los = 20 + ((p * 7) % 60), sim = new PlaySim({ off: L(p % 32), def: L((p * 5 + 3) % 32), play: list[p % list.length]!, look: p % 2 ? "zone" : "man", los, rng: makeRng(100 + p), ...(q.get("rules") === "1" ? { arcade: { o: 0, d: 0 } } : {}) } as any) as any;
  const was = new Map<string, Float32Array>(); let bw: THREE.Vector3 | null = null; const lastOf = new Map<string, string>();
  const frame = (check: boolean) => {
    const ev = sim.events.splice(0); clock += g; st.events(sim, ev); st.aim({ fx: sim.ball.x, fy: sim.ball.y, back: 9, height: 4, ahead: 2, flip: false, lift: 0, speed: 20, orbit: 0 }, g, false);
    const t = performance.now(); const draw = st.renderer.render; const comp = st.composer; st.composer = null; st.renderer.render = () => {}; st.frame(sim, kit, { clock, shake: 0, toGo: 10, side: "o", plain: picking }, g); st.renderer.render = draw; st.composer = comp; cost += performance.now() - t; frames++;
    // The ball may not jump either (yards in a frame).
    if (bw && check) { const d = bw.distanceTo(st.ball.position); if (d > 0.75) { const k = `ball ${sim.ball.air ? "in the air" : sim.ball.held ? "held" : "loose"}`; pops[k] = (pops[k] ?? 0) + 1; { const r = st.rigs.get(sim.ball.held); ballWorst.push(`${k} ${d.toFixed(2)} play ${p} t ${sim.t.toFixed(2)} ${ev.join(",")}${r ? ` ${sim.phase} doing ${r.doing || "-"} ${r.through?.toFixed(2)} gather ${r.gather?.toFixed(2)} ball ${[st.ball.position, r.hand, r.hands, r.root.position].map((v: any) => v.toArray().map((x: number) => x.toFixed(1)).join(" ")).join(" | ")}${st.hop ? " hop" : ""}${st.freed ? " freed" : ""}` : ""}`); }; } } bw = st.ball.position.clone();
    for (const e of sim.ents) {
      const r = st.rigs.get(e.id); if (!r) continue; const A = r.ath; r.root.updateMatrixWorld(true); // (They are made a few a picture.)
      const id = r.doing ?? "";
      if (id && lastOf.get(e.id) !== id + r.nth) { lastOf.set(e.id, id + r.nth); seen[id] = (seen[id] ?? 0) + 1; }
      if (!id) lastOf.delete(e.id);
      const now = new Float32Array(33); JOINTS.forEach((b, i) => { A.bones[b].getWorldPosition(v).divideScalar(A.H).toArray(now, i * 3); });
      const w = was.get(e.id);
      for (const b of [20, 24]) { A.bones[b].getWorldPosition(v).divideScalar(A.H); const key = e.id + b, o = toes.get(key); if (o && check && v.y < 0.02 && o[1]! < 0.02) { const d = Math.hypot(v.x - o[0]!, v.z - o[2]!) * 60; slid.sum += d; slid.n++; if (d > 0.5) { slid.bad++; const vv = Math.hypot(r.vx ?? 0, r.vy ?? 0); const k = q.get("w") && !id && !r.held ? `${sim.phase} ${e.pose} v${vv < 0.15 ? 0 : vv < 0.5 ? 0.3 : vv < 1.2 ? 1 : 2} ${r.back ? "back" : ""}` : id || r.held?.id || e.pose; slides[k] = (slides[k] ?? 0) + 1; } } if (v.y < -0.02) sunk++; bodies++; toes.set(key, [v.x, v.y, v.z]); }
      if (w && check) { let m = 0, at = 0; for (let i = 0; i < 11; i++) { const d = Math.hypot(now[i * 3]! - w[i * 3]!, now[i * 3 + 1]! - w[i * 3 + 1]!, now[i * 3 + 2]! - w[i * 3 + 2]!); if (d > m) [m, at] = [d, i]; } if (m > 0.16) { const k = id || r.act?.kind || (r.grab ? "catch" : e.pose); pops[k] = (pops[k] ?? 0) + 1; const j = `${k} ${JOINTS[at]} ${r.held?.id ?? "-"}`; joints[j] = (joints[j] ?? 0) + 1; if (worst.length < N("w", 40)) worst.push(`${k} ${m.toFixed(2)} joint ${JOINTS[at]} through ${(r.through ?? 1).toFixed(2)}${q.get("w") ? ` want ${r.want?.kind ?? "-"} v ${Math.hypot(e.vx, e.vy).toFixed(1)}` : ""} play ${p} t ${sim.t.toFixed(2)} ${e.role}`); } }
      if (q.get("trace") === `${p}.${e.role}`) ((globalThis as any).tr ??= []).push([sim.t.toFixed(2), id, (r.through ?? 1).toFixed(2), A.inMove.toFixed(2), r.ballArm, r.own?.flip, ...[0, 4, 4 + 3].map((x) => A.bones[x].getWorldPosition(v).divideScalar(A.H).toArray().map((y: number) => +y.toFixed(2)).join(" ")), r.drive.arms.map((y: number) => y.toFixed(2)).join(" "), r.drive.body.toFixed(2), "Q", ...[0, 1, 2, 3].map((x) => A.bones[x].quaternion.toArray().map((y: number) => y.toFixed(2)).join(" "))].join(" | "));
      // (&why=0.2: everything that shapes him, the frame before, the frame of and the frame after a jump that big. In globalThis.why.)
      if (q.get("why")) {
        const W = ((globalThis as any).why ??= []) as string[], f = (a: ArrayLike<number>, d = 2) => Array.from(a, (y) => +y.toFixed(d)).join(","), P = A.pose as Float32Array;
        const now1 = [`p${p} ${sim.t.toFixed(2)} ${e.role}`, id || "-", (r.through ?? 1).toFixed(2), `k${A.inMove.toFixed(2)}`, `cut${A.cut ? A.cut.t.toFixed(2) : "-"}`, `held ${r.held?.id ?? "-"}`, `bases ${A.bases.map((b: any) => `${b.id}:${b.k.toFixed(2)}${b.out ? "o" : ""}`).join("+")}`, `go${A.going.toFixed(2)} calm${A.calm?.toFixed(2)} sunk${A.sunk.toFixed(3)} twist${A.twist.toFixed(2)} lean${f(A.lean)} bow${A.bow?.toFixed(2)} up${A.handsUp.toFixed(2)} tip${f(A.tip)} grip${f(A.grip)}`, `drive ${r.drive.body.toFixed(2)} ${f(r.drive.arms)} ${r.drive.legs.toFixed(2)} ${r.drive.look.toFixed(2)}`, `root ${f([A.root.position.x / A.H, A.root.position.z / A.H, A.root.rotation.y, A.root.quaternion.y])}`, `hips ${f(P.slice(0, 4))} arm ${f(P.slice(24, 32))} n ${f(P.slice(48, 56))} thigh ${f(P.slice(68, 72))} at ${f(P.slice(P.length - 3))}`, `bones ${f(A.bones[6].quaternion.toArray())} ${f(A.bones[7].quaternion.toArray())} hand ${f(now.slice(9, 15))}`].join(" | ");
        const X = ((st as any).why ??= new Map()) as Map<string, { last: string; more: boolean }>, x = X.get(e.id);
        let m = 0; if (w && check) for (let i = 0; i < 33; i += 3) m = Math.max(m, Math.hypot(now[i]! - w[i]!, now[i + 1]! - w[i + 1]!, now[i + 2]! - w[i + 2]!));
        if (x?.more) W.push("  after  " + now1);
        if (m > N("why", 0.2) && x && !x.more) W.push(`JUMP ${m.toFixed(2)}`, "  before " + x.last, "  jump   " + now1);
        X.set(e.id, { last: now1, more: m > N("why", 0.2) });
      }
      was.set(e.id, now);
    }
  };
  for (let i = 0; i < N("pre", 90); i++) { picking = i < N("pre", 90) - N("called", 90); frame(i > 5); }
  picking = false;
  sim.snap(); let end = 0, k = 0;
  while (end < N("after", 240) && k++ < 900) {
    if (!sim.result) { run || sim.phase !== "run" ? botStep(sim) : cpuCarry(sim); if (sim.phase === "run" && sim.runT > 0.3) { const x = rnd.next(); const m = N("moves", 1); if (x < 0.012 * m) sim.juke(rnd.next() < 0.5 ? -1 : 1); else if (x < 0.016 * m) sim.spin(); else if (x < 0.024 * m) sim.truck(); else if (x < 0.0265 * m) sim.plunge(); } } else end++;
    sim.step(); frame(true);
  }
  const res = sim.result; if (res) { const how = `${res.kind}${res.by ? "" : " (nobody)"}`; ends[how] = (ends[how] ?? 0) + 1; }
  document.title = `play ${p + 1} of ${n}`; await new Promise((ok) => setTimeout(ok));
}
document.getElementById("t")!.textContent = JSON.stringify({ seen: Object.fromEntries(Object.entries(seen).sort()), ends, pops, joints: Object.fromEntries(Object.entries(joints).sort((a, b) => b[1] - a[1]).slice(0, 25)), slides: Object.fromEntries(Object.entries(slides).sort((a, b) => b[1] - a[1]).slice(0, 20)), ballWorst: ballWorst.sort((a, b) => +b.includes("held") - +a.includes("held")).slice(0, 25), worst, slide: +(slid.sum / slid.n).toFixed(3), slidingFast: +((slid.bad / slid.n) * 100).toFixed(1), footUnder: +((sunk / bodies) * 100).toFixed(2), jumpsPer1000: +((Object.entries(pops).filter(([k]) => !k.startsWith("ball")).reduce((a, [, x]) => a + x, 0) / (frames * 22)) * 1000).toFixed(2), twice, msPerFrame: +(cost / frames).toFixed(2), frames }, null, 1);
document.title = "done";
