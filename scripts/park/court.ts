// Today's game on a Park place, or on the arena, by itself: /court.html?place=cage&arcade=1&at=2,5,8&name=cage
//   place = cage | shore | gym (none = the arcade arena, for comparing); lite=1 the lighter build for weak phones
//   night=1 the Shore after dark
//   w, h, dpr the screen (844x390 at 2 = a phone on its side; 390x844 = upright); kit=0..7 which boss team's court it is
//   game=1 a whole game end to end (else one basket, five on five); men=3 three a side; seed
//   at = seconds into play to take pictures (also dunk, three, win); ax..lz put the camera somewhere; q=0..3 stepped down
//   bench=300 draws that many frames and waits for the graphics chip each time: the numbers land in window.lab.stats
// When it is done the page's title says "done".
import { Court3D } from "@/components/rebuild/nba/gameday/court3d";
import * as courtMod from "@/components/rebuild/nba/gameday/court3d";
import { loadAthletes } from "@/components/rebuild/athlete/athlete";
import { loadHero } from "@/components/rebuild/athlete/hero";
import { HoopSim } from "@/lib/rebuild/nba/play/sim";
import type { PPlayer } from "@/lib/rebuild/nba/play/sim";
import { setParkCourt, setParkNight } from "@/lib/park/court";
import type * as THREE from "three";
const q = new URLSearchParams(location.search);
const num = (k: string, d: number) => Number(q.get(k) ?? d);
if (q.get("dpr"))
  Object.defineProperty(window, "devicePixelRatio", { value: num("dpr", 1), configurable: true });
// (was=3: a phone remembered as slow, the way the game itself remembers it, so the court takes its steps down before
// its first picture. slow-phone.ts asks for this.)
for (const k of ["bb-hoop-quality", "bb-hoop-quality-new", "bb-hoop-quality-arcade2"])
  if (q.get("was")) localStorage.setItem(k, JSON.stringify({ q: num("was", 3), at: Date.now() }));
  else localStorage.removeItem(k);
// (arcade=0: the classic look on the arena, for comparing; the Park itself is arcade only.)
localStorage.setItem("bb-arcade", q.get("arcade") === "0" ? "0" : "1");
// (night=1: the Shore after dark.)
if (q.get("night")) setParkNight(true), setParkCourt("shore", !!q.get("lite"));
// (The place itself: the Cage's one on one wears the boss's name, "Him". Arcade off has no place.)
else if (q.get("place") && q.get("arcade") !== "0") setParkCourt(q.get("place") as "cage", !!q.get("lite"), { name: "Him", ab: "HIM", c: "#c22f2f", c2: "#f4e3c1" });
// (The arcade players: Park is arcade only.)
await Promise.all([loadAthletes("nba"), courtMod.arcadeReady(), loadHero(1), loadHero(2)]);
const names = [
  "Holloway",
  "Pruitt",
  "Lang",
  "Osei",
  "Tran",
  "Beck",
  "Dorsey",
  "Whit",
  "Amari",
  "Cole",
];
const man = (i: number): PPlayer =>
  ({
    id: "c" + i,
    n: "M " + names[i],
    j: String(4 + i * 3),
    p: "SG",
    ht: 76 + (i % 5) * 2,
    wt: 205 + (i % 5) * 12,
    a: new Proxy({}, { get: () => 75, has: () => true }),
    td: { us: 50, t3: 50, rim: 50, fd: 50 },
  }) as unknown as PPlayer;
const POS = ["PG", "SG", "SF", "PF", "C"] as const;
const roster = (tag: string): PPlayer[] =>
  POS.map((p, k) => {
    const v = 86 - ((k * 3) % 7);
    return {
      id: tag + p,
      n: `M ${names[k + (tag === "a" ? 5 : 0)]}`,
      j: String(3 + k * 7),
      p,
      ht: 75 + k * 2,
      wt: 188 + k * 18,
      a: {
        ins: v,
        mid: v,
        tp: v,
        ft: v,
        hnd: v - k * 3,
        pas: v,
        orb: v,
        drb: v,
        idf: 70,
        pdf: 70,
        stl: 70,
        blk: 70,
        ath: v,
        iq: v,
      },
      td: { us: 50, t3: 40, rim: 80, fd: 50 },
    } as PPlayer;
  });
const men = num("men", 5);
const sim = q.get("game")
  ? new HoopSim({
      seed: num("seed", 3),
      off: [],
      teams: [roster("h"), roster("a")],
      mode: "game",
      quarter: 4,
      human: [false, false],
    })
  : new HoopSim({
      seed: num("seed", 5),
      off: [0, 1, 2, 3, 4].slice(0, men).map(man),
      def: [5, 6, 7, 8, 9].slice(0, men).map(man),
      mode: "half",
      human: [false, false],
    });
// The squad mode's own teams (src/lib/park/game/teams.ts on claude/park-game): names, letters and colors copied here until
// that branch is joined. A park team has no town, so the small line on its banner is "Home court".
const TEAMS = (
  [
    ["Sunday Shift", "SUN", "#c9772b", "#f4e3c1"],
    ["Rim Rattlers", "RIM", "#b3261e", "#1b1b1b"],
    ["Deep End", "DEP", "#1f6fb5", "#e8f4ff"],
    ["Quick Hands", "QCK", "#2e8b57", "#0f1f17"],
    ["The Lighthouse", "LHT", "#e3b23c", "#22313f"],
    ["Screen Door", "SCR", "#6a4fb3", "#efe9ff"],
    ["Night Watch", "NGT", "#2b2f4a", "#9fb4ff"],
    ["The Regulars", "REG", "#101010", "#d4af37"],
  ] as const
).map(([name, ab, c, c2]) => ({ c, c2, ab, city: "Home Court", name }));
const kit = num("kit", 0);
const kits = [TEAMS[kit], TEAMS[(kit + 1) % TEAMS.length]] as [never, never];
const cv = document.getElementById("c") as HTMLCanvasElement;
const W = num("w", 844),
  H = num("h", 390);
cv.style.width = W + "px";
cv.style.height = H + "px";
const court = new Court3D(cv, kits[0], q.get("gym") ? undefined : kits[1]);
court.resize(W, H);
type Inside = { renderer: THREE.WebGLRenderer; scene: THREE.Scene; stepDown(): void };
const inside = court as unknown as Inside;
for (let i = 0; i < num("q", 0); i++) inside.stepDown();
const info = inside.renderer.info;
info.autoReset = false;
let t = 0,
  seen = 0;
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
      for (const u of Object.values((m as THREE.ShaderMaterial).uniforms ?? {}))
        take((u as THREE.IUniform).value);
    }
  });
  return {
    pictures: seenT.size,
    MB: +([...seenT.values()].reduce((a, b) => a + b, 0) / 1048576).toFixed(1),
  };
};
const stats: Record<string, unknown> = {};
const name = q.get("name") ?? q.get("place") ?? "arena";
if (q.get("ax"))
  court.view(
    [num("ax", 0), num("ay", 10), num("az", 30)],
    [num("lx", 0), num("ly", 8), num("lz", 0)],
  );
for (const [k, stop] of (q.get("at") ?? "3").split(",").filter(Boolean).entries()) {
  if (Number.isFinite(Number(stop)))
    while (t < Number(stop)) step(Math.round(t * 60) % 6 === 0 || t + 1 / 60 >= Number(stop));
  else if (stop === "win") {
    court.win();
    for (let i = 0; i < 150; i++) step(i === 149);
  } else if (stop === "air") {
    // (The first time a man is well off the floor: a shot, a lay-up, a dunk.)
    for (let i = 0; i < 60 * 200 && !sim.ents.some((e) => e.jump > 1.6); i++) step(false);
    for (let j = 0; j < num("after", 4); j++) step(j === num("after", 4) - 1);
  } else {
    for (let i = 0; i < 60 * 400; i++) {
      const hit = step(false).some(
        (e) =>
          e.k === "make" &&
          (stop === "dunk" ? e.kind === "dunk" : e.pts === 3) &&
          sim.ents[e.e]?.team === 0,
      );
      if (!hit) continue;
      for (let j = 0; j < num("after", 14); j++) step(j === num("after", 14) - 1);
      break;
    }
  }
  // (near=1: close on the two men where they are now. film=1: two more frames of play and its picture, for whoever is filming.)
  if (q.get("near")) {
    const rigs = (court as unknown as { rigs: { root: THREE.Object3D }[] }).rigs;
    const mid = rigs[0]!.root.position.clone().add(rigs[1]!.root.position).multiplyScalar(0.5);
    court.view([mid.x + 3, q.get("at") === "air" ? 11 : 9.5, mid.z + (q.get("at") === "air" ? 27 : 19)], [mid.x, q.get("at") === "air" ? 5.8 : 3.6, mid.z]);
    step(true);
  }
  Object.assign(window, { film: () => (step(false), step(true), cv.toDataURL("image/jpeg", 0.92)) });
  stats[name + k] = { calls: info.render.calls, triangles: info.render.triangles };
  if (!q.get("noshot")) await shot(name + k);
}
if (q.get("bench")) {
  // Play goes on while it is timed. Each frame waits until the graphics chip has really finished it.
  const gl = inside.renderer.getContext();
  const px = new Uint8Array(4);
  const ms: number[] = [];
  let calls = 0,
    tris = 0;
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
  stats.bench = {
    frames: n,
    ms: +(ms.reduce((a, b) => a + b, 0) / n).toFixed(2),
    median: +ms[n >> 1]!.toFixed(2),
    worst5pc: +ms[Math.floor(n * 0.95)]!.toFixed(2),
    calls: Math.round(calls / n),
    triangles: Math.round(tris / n),
    ...paint(),
    geometries: info.memory.geometries,
    textures: info.memory.textures,
    programs: info.programs?.length,
  };
}
/** Nobody on the floor and no ball: the place by itself, from wherever `view` put the camera (for the menu's pictures). */
const empty = async (name: string, p: [number, number, number], l: [number, number, number]) => {
  const c = court as unknown as {
    rigs: { root: THREE.Object3D; blob: THREE.Object3D }[];
    ball: THREE.Object3D;
    ballBlob: THREE.Object3D;
    mark: THREE.Object3D;
    job: THREE.Object3D;
    cam: THREE.PerspectiveCamera;
    picture: { render(r: unknown, s: unknown, c: unknown): void } | null;
    mirror(): void;
  };
  court.view(p, l);
  step(false);
  for (const o of [...c.rigs.flatMap((r) => [r.root, r.blob]), c.ball, c.ballBlob, c.mark, c.job])
    o.visible = false;
  inside.renderer.shadowMap.needsUpdate = true;
  c.mirror();
  if (c.picture) c.picture.render(inside.renderer, inside.scene, c.cam);
  else inside.renderer.render(inside.scene, c.cam);
  await shot(name);
  court.view();
};
if (q.get("empty"))
  await empty(
    q.get("empty")!,
    [num("ax", 0), num("ay", 4.6), num("az", 44)],
    [num("lx", 0), num("ly", 6.5), num("lz", 0)],
  );
/**
 * Opens and leaves the place again and again, as somebody changing courts does (cycle=10): each time a new canvas, a
 * new court, the first picture, thirty more, then let go. For each go: how long to the first picture (the build, and
 * the first frame with its shaders), what the graphics chip still held after letting go, and how many listeners and
 * how much memory were left over. window.lab.hold has the numbers.
 */
const hold = async (n: number) => {
  const count = { on: 0, off: 0 };
  const [on, off] = [
    EventTarget.prototype.addEventListener,
    EventTarget.prototype.removeEventListener,
  ];
  EventTarget.prototype.addEventListener = function (...a: Parameters<typeof on>) {
    count.on++;
    return on.apply(this, a);
  };
  EventTarget.prototype.removeEventListener = function (...a: Parameters<typeof off>) {
    count.off++;
    return off.apply(this, a);
  };
  const heap = () =>
    +(
      ((performance as unknown as { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize ??
        0) / 1048576
    ).toFixed(1);
  const rows: Record<string, number>[] = [];
  const px = new Uint8Array(4);
  for (let i = 0; i < n; i++) {
    const c2 = document.createElement("canvas");
    c2.style.cssText = `width:${W}px;height:${H}px`;
    document.body.appendChild(c2);
    const t0 = performance.now();
    const one = new Court3D(c2, kits[0], q.get("gym") ? undefined : kits[1]);
    one.resize(W, H);
    const t1 = performance.now();
    const r = (one as unknown as Inside).renderer;
    one.frame(sim, kits, 1 / 60, 0, true);
    const gl = r.getContext();
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    const t2 = performance.now();
    for (let k = 0; k < 30; k++) one.frame(sim, kits, 1 / 60, 0, true);
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    const t3 = performance.now();
    const had = { ...r.info.memory };
    // (Which pictures are still held afterward: every one the scene uses is asked to say when it is let go.)
    const alive = new Map<THREE.Texture, string>();
    const sc = (one as unknown as Inside).scene;
    const note = (v: unknown, where: string) => {
      const tx = v as THREE.Texture;
      if (!tx?.isTexture || alive.has(tx)) return;
      const im = tx.image as { width?: number; height?: number } | undefined;
      alive.set(tx, `${where} ${im?.width ?? "?"}x${im?.height ?? "?"}`);
      tx.addEventListener("dispose", () => alive.delete(tx));
    };
    note(sc.environment, "scene.environment");
    note(sc.background, "scene.background");
    sc.traverse((o) => {
      const ms = (o as THREE.Mesh).material;
      for (const m of Array.isArray(ms) ? ms : ms ? [ms] : []) {
        for (const [k, v] of Object.entries(m)) note(v, `${o.type}.${m.type}.${k}`);
        for (const [k, u] of Object.entries((m as THREE.ShaderMaterial).uniforms ?? {}))
          note((u as THREE.IUniform).value, `${o.type}.${m.type}.u.${k}`);
      }
    });
    one.dispose();
    if (i === n - 1) (window as unknown as { kept: string[] }).kept = [...alive.values()];
    c2.remove();
    await new Promise((ok) => setTimeout(ok, 250));
    rows.push({
      build: Math.round(t1 - t0),
      first: Math.round(t2 - t1),
      frame: +((t3 - t2) / 30).toFixed(1),
      geometries: had.geometries,
      textures: had.textures,
      geometriesLeft: r.info.memory.geometries,
      texturesLeft: r.info.memory.textures,
      listeners: count.on - count.off,
      heapMB: heap(),
      programs: r.info.programs?.length ?? 0,
    });
  }
  [EventTarget.prototype.addEventListener, EventTarget.prototype.removeEventListener] = [on, off];
  return rows;
};
/**
 * How many colors the floor has, in the lower middle of the picture (colors told apart coarsely, 16 steps a channel).
 * A floor that was never painted is one color; a real one has its wood or blacktop, its lines and its players.
 */
const colors = () => {
  step(true);
  const gl = inside.renderer.getContext();
  const [w, h] = [gl.drawingBufferWidth, gl.drawingBufferHeight];
  const [x, y, cw, ch] = [
    Math.floor(w * 0.2),
    Math.floor(h * 0.08),
    Math.floor(w * 0.6),
    Math.floor(h * 0.42),
  ];
  const px = new Uint8Array(cw * ch * 4);
  step(true);
  gl.readPixels(x, y, cw, ch, gl.RGBA, gl.UNSIGNED_BYTE, px);
  const seenC = new Map<number, number>();
  for (let i = 0; i < px.length; i += 4) {
    const k = ((px[i]! >> 4) << 8) | ((px[i + 1]! >> 4) << 4) | (px[i + 2]! >> 4);
    seenC.set(k, (seenC.get(k) ?? 0) + 1);
  }
  // (Only colors that cover at least a five-hundredth of it: a stray point is not paint.)
  return [...seenC.values()].filter((n) => n > (cw * ch) / 500).length;
};
const held = q.get("cycle") ? await hold(num("cycle", 10)) : null;
Object.assign(window, {
  lab: { empty, court, sim, step, shot, stats, kits, info, paint, hold, held, colors },
});
document.getElementById("o")!.textContent = JSON.stringify(stats, null, 1);
document.title = "done";
