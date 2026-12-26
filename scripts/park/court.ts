// Today's game on a Park place, or on the arena, by itself: /court.html?place=cage&arcade=1&at=2,5,8&name=cage
//   place = cage | shore | gym (none = the arcade arena, for comparing); lite=1 the lighter build for weak phones
//   w, h, dpr the screen (844x390 at 2 = a phone on its side; 390x844 = upright); kit=0..3 whose court it is
//   game=1 a whole game end to end (else one basket, five on five); men=3 three a side; seed
//   at = seconds into play to take pictures (also dunk, three, win); ax..lz put the camera somewhere; q=0..3 stepped down
//   bench=300 draws that many frames and waits for the graphics chip each time: the numbers land in window.lab.stats
// When it is done the page's title says "done".
import { Court3D } from "@/components/rebuild/nba/gameday/court3d";
import * as courtMod from "@/components/rebuild/nba/gameday/court3d";
import { loadAthletes } from "@/components/rebuild/athlete/athlete";
import { HoopSim } from "@/lib/rebuild/nba/play/sim";
import type { PPlayer } from "@/lib/rebuild/nba/play/sim";
import type * as THREE from "three";
const q = new URLSearchParams(location.search);
const num = (k: string, d: number) => Number(q.get(k) ?? d);
if (q.get("dpr")) Object.defineProperty(window, "devicePixelRatio", { value: num("dpr", 1), configurable: true });
for (const k of ["bb-hoop-quality", "bb-hoop-quality-new", "bb-hoop-quality-arcade"]) localStorage.removeItem(k);
localStorage.setItem("bb-arcade", "1");
await Promise.all([loadAthletes("nba"), courtMod.arcadeReady()]);
const names = ["Holloway", "Pruitt", "Lang", "Osei", "Tran", "Beck", "Dorsey", "Whit", "Amari", "Cole"];
const man = (i: number): PPlayer => ({ id: "c" + i, n: "M " + names[i], j: String(4 + i * 3), p: "SG", ht: 76 + (i % 5) * 2, wt: 205 + (i % 5) * 12, a: new Proxy({}, { get: () => 75, has: () => true }), td: { us: 50, t3: 50, rim: 50, fd: 50 } }) as unknown as PPlayer;
const POS = ["PG", "SG", "SF", "PF", "C"] as const;
const roster = (tag: string): PPlayer[] =>
  POS.map((p, k) => {
    const v = 86 - ((k * 3) % 7);
    return { id: tag + p, n: `M ${names[k + (tag === "a" ? 5 : 0)]}`, j: String(3 + k * 7), p, ht: 75 + k * 2, wt: 188 + k * 18, a: { ins: v, mid: v, tp: v, ft: v, hnd: v - k * 3, pas: v, orb: v, drb: v, idf: 70, pdf: 70, stl: 70, blk: 70, ath: v, iq: v }, td: { us: 50, t3: 40, rim: 80, fd: 50 } } as PPlayer;
  });
const men = num("men", 5);
const sim = q.get("game")
  ? new HoopSim({ seed: num("seed", 3), off: [], teams: [roster("h"), roster("a")], mode: "game", quarter: 4, human: [false, false] })
  : new HoopSim({ seed: num("seed", 5), off: [0, 1, 2, 3, 4].slice(0, men).map(man), def: [5, 6, 7, 8, 9].slice(0, men).map(man), mode: "half", human: [false, false] });
const TEAMS = [
  { c: "#c2182f", c2: "#f4f4f2", ab: "RDH", city: "Red Hook", name: "Wreckers" },
  { c: "#1d4f91", c2: "#f7b500", ab: "HAR", city: "Harbor", name: "Tide" },
  { c: "#0c0c0e", c2: "#f7b500", ab: "KST", city: "Kingston", name: "Kings Row" },
  { c: "#0b6b3a", c2: "#f2d04a", ab: "OAK", city: "Oakford", name: "Timber" },
  { c: "#6a2bd6", c2: "#ffffff", ab: "NVA", city: "Northside", name: "Nova" },
];
const kit = num("kit", 0);
const kits = [TEAMS[kit], TEAMS[(kit + 1) % TEAMS.length]] as [never, never];
const cv = document.getElementById("c") as HTMLCanvasElement;
const W = num("w", 844), H = num("h", 390);
cv.style.width = W + "px";
cv.style.height = H + "px";
const court = new Court3D(cv, kits[0], q.get("gym") ? undefined : kits[1]);
court.resize(W, H);
type Inside = { renderer: THREE.WebGLRenderer; scene: THREE.Scene; stepDown(): void };
const inside = court as unknown as Inside;
for (let i = 0; i < num("q", 0); i++) inside.stepDown();
const info = inside.renderer.info;
info.autoReset = false;
let t = 0, seen = 0;
const step = (draw: boolean) => {
  sim.step();
  t += 1 / 60;
  const fresh = sim.events.slice(seen);
  seen = sim.events.length;
  court.events(sim, fresh);
  info.reset();
  court.frame(sim, kits, 1 / 60, q.get("ball") ? (sim.handler()?.i ?? 0) : 0, draw);
  return fresh;
};
const shot = async (name: string) => {
  const b = await new Promise<Blob | null>((ok) => cv.toBlob(ok));
  await fetch(`/shot?name=${name}`, { method: "POST", body: b });
};
/** Every picture the scene holds, once each: how many bytes the graphics chip keeps for them (with their smaller copies). */
const paint = () => {
  const seenT = new Map<string, number>();
  const take = (v: unknown) => {
    const x = v as THREE.Texture | null;
    if (!x || !(x as { isTexture?: boolean }).isTexture) return;
    const im = x.image as { width?: number; height?: number } | undefined;
    if (!im?.width || !im.height) return;
    seenT.set(x.uuid, im.width * im.height * 4 * (x.generateMipmaps ? 4 / 3 : 1));
  };
  inside.scene.traverse((o) => {
    const ms = (o as THREE.Mesh).material;
    for (const m of Array.isArray(ms) ? ms : ms ? [ms] : []) {
      for (const v of Object.values(m)) take(v);
      for (const u of Object.values((m as THREE.ShaderMaterial).uniforms ?? {})) take((u as THREE.IUniform).value);
    }
  });
  return { pictures: seenT.size, MB: +([...seenT.values()].reduce((a, b) => a + b, 0) / 1048576).toFixed(1) };
};
const stats: Record<string, unknown> = {};
const name = q.get("name") ?? q.get("place") ?? "arena";
if (q.get("ax")) court.view([num("ax", 0), num("ay", 10), num("az", 30)], [num("lx", 0), num("ly", 8), num("lz", 0)]);
for (const [k, stop] of (q.get("at") ?? "3").split(",").filter(Boolean).entries()) {
  if (Number.isFinite(Number(stop))) while (t < Number(stop)) step(Math.round(t * 60) % 6 === 0 || t + 1 / 60 >= Number(stop));
  else if (stop === "win") {
    court.win();
    for (let i = 0; i < 150; i++) step(i === 149);
  } else {
    for (let i = 0; i < 60 * 400; i++) {
      const hit = step(false).some((e) => e.k === "make" && (stop === "dunk" ? e.kind === "dunk" : e.pts === 3) && sim.ents[e.e]?.team === 0);
      if (!hit) continue;
      for (let j = 0; j < num("after", 14); j++) step(j === num("after", 14) - 1);
      break;
    }
  }
  stats[name + k] = { calls: info.render.calls, triangles: info.render.triangles };
  if (!q.get("noshot")) await shot(name + k);
}
if (q.get("bench")) {
  // Play goes on while it is timed. Each frame waits until the graphics chip has really finished it.
  const gl = inside.renderer.getContext();
  const px = new Uint8Array(4);
  const ms: number[] = [];
  let calls = 0, tris = 0;
  for (let i = 0; i < num("bench", 300); i++) {
    const a = performance.now();
    step(true);
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    ms.push(performance.now() - a);
    calls += info.render.calls;
    tris += info.render.triangles;
    if (i % 30 === 29) await new Promise((r) => setTimeout(r, 0));
  }
  ms.sort((a, b) => a - b);
  const n = ms.length;
  stats.bench = { frames: n, ms: +(ms.reduce((a, b) => a + b, 0) / n).toFixed(2), median: +ms[n >> 1]!.toFixed(2), worst5pc: +ms[Math.floor(n * 0.95)]!.toFixed(2), calls: Math.round(calls / n), triangles: Math.round(tris / n), ...paint(), geometries: info.memory.geometries, textures: info.memory.textures, programs: info.programs?.length };
}
Object.assign(window, { lab: { court, sim, step, shot, stats, kits, info, paint } });
document.getElementById("o")!.textContent = JSON.stringify(stats, null, 1);
document.title = "done";
