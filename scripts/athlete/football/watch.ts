// What receivers and defensive backs look like when they are not catching: /watch.html?arcade=1&n=20&from=0&tag=before
// Plays passing downs from the game's camera. First without drawing: for each of them, frame by frame, by what he is doing and when (before the
// snap, off the line, the route, the ball in the air, after the whistle) how fast his planted feet slide, how often he floats (both feet on
// the grass and both sliding while he travels), runs one way and faces another, or stands dead still. Then the same downs again, drawn:
// shots/watch/<tag>-downs-N.png (the game's camera) and <tag>-worst.png (the worst moments, close, a picture every four frames).
// &film=3:WR1:1.2,7:CB2:2.0 films those moments (down : role : seconds from the snap) instead of the worst ones. Answer: window.watch.
import * as THREE from "three";
import { Stage, stageReady } from "@/components/rebuild/gameday/stage3d";
import { loadAthletes } from "@/components/rebuild/athlete/athlete";
import { loadHero } from "@/components/rebuild/athlete/hero";
import { type PackId, want } from "@/components/rebuild/athlete/packs";
import { PACKS } from "@/components/rebuild/athlete/packs/index";
import { makeRng } from "@/lib/games/rng";
import { autoDepth, lineupFrom } from "@/lib/rebuild/depth";
import { newSave, rosterOf } from "@/lib/rebuild/season";
import { PASS_PLAYS, RUN_PLAYS } from "@/lib/rebuild/play/design";
import { botStep, cpuCarry, PlaySim } from "@/lib/rebuild/play/sim";
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
(globalThis as Any).__KEEP = true;
(globalThis as Any).__LOOK = 0;
const q = new URLSearchParams(location.search);
const N = (k: string, d: number) => Number(q.get(k) ?? d);
const tag = q.get("tag") ?? "a";
const pack = await (await fetch("/rebuild-data/nfl.v7.json")).json();
await Promise.all([loadAthletes("nfl"), loadHero(1, true), loadHero(2, true), ...Object.keys(PACKS).filter((p) => p.startsWith("nfl-")).map((p) => want(p as PackId))]);
await stageReady();
const save = (newSave as Any)(pack, 6, 0, 3);
const L = (t: number) => lineupFrom(autoDepth(rosterOf(save, t)), rosterOf(save, t));
const [W, H] = [844, 390];
const st = new Stage(document.getElementById("g") as HTMLCanvasElement) as Any;
st.resize(W, H, 1);
const kit = { oc: "#1d3f8f", oc2: "#f2c230", dc: "#7a1230", ez: "#7a1230", ezName: "Washington", own: { c: "#1d3f8f", name: "Los Angeles" }, mid: { c: "#1d3f8f", ab: "LA" }, abs: ["LA", "WAS"] } as Any;
const eye = st.look ?? st.composer;
const draw = eye.render.bind(eye);
const g = 1 / 60;
const camOf = (s: Any): Any => {
  const b = s.ball;
  if (s.phase === "live" || s.phase === "pre") return { fx: s.qb.x, fy: s.qb.y, back: 13.5, height: 9.4, ahead: 9 };
  if (s.phase === "air") return { fx: b.x + (b.air.x1 - b.x) * 0.5, fy: b.y + (b.air.y1 - b.y) * 0.5 - 3, back: 11, height: 7.4, ahead: 8, pan: 0.7 };
  return { fx: b.x, fy: b.y, back: 9.5, height: 5.2, ahead: 3, pan: 0.8 };
};
const aim = (c: Any, snap: boolean) => st.aim({ flip: false, lift: 0, speed: 6, orbit: 0, ...c }, g, snap);
let clock = 0;
const MEN = new RegExp(q.get("men") ?? "^(WR|TE|CB|S\\d|FS|SS|NB|S$)");
/** One down, the same every time. `t` = seconds from the snap; `see` gets every frame. */
function down(p: number, cut: boolean, see: (sim: Any, t: number, over: Any) => void) {
  const rnd = makeRng(5 + p);
  const sim = new PlaySim({ off: L(p % 32), def: L((p * 5 + 3) % 32), play: (q.get("runs") ? RUN_PLAYS : PASS_PLAYS)[(p * 3) % (q.get("runs") ? RUN_PLAYS : PASS_PLAYS).length]!, look: p % 2 ? "zone" : "man", los: 20 + ((p * 7) % 60), rng: makeRng(100 + p), arcade: { o: 0, d: 0 } } as Any) as Any;
  let t = -0.8;
  const frame = () => {
    clock += g;
    st.events(sim, sim.events.splice(0));
    aim(camOf(sim), cut && t === -0.8);
    const over = { clock, shake: 0, toGo: 10, side: "o", plain: false };
    st.frame(sim, kit, over, g);
    see(sim, t, over);
    t += g;
  };
  for (let i = 0; i < 48; i++) frame();
  sim.snap();
  t = 0;
  for (let end = 0, k = 0; end < 150 && k < 900; k++) {
    if (sim.result) end++;
    else if (sim.phase === "run") {
      cpuCarry(sim);
      if (rnd.next() < 0.012) sim.juke(rnd.next() < 0.5 ? -1 : 1);
    } else botStep(sim);
    sim.step();
    frame();
  }
}

/** How the game carries a man through each release and cut: ahead and to the side (heights a second, the way it was drawn) and how far it has turned
 *  him, every third frame; to hold against what it was drawn for (go/nfl-routes.json). */
const ways: Record<string, number[][]> = {};
/** Where each came up (for &film=). */
const cutsAt: string[] = [];
const drawn = (Object.values(import.meta.glob("../go/nfl-routes.json", { eager: true, import: "default" }))[0] ?? {}) as Record<string, number[][]>;
const why: Record<string, number[]> = {};
const trace: string[] = [];
interface Sum { frames: number; slide: number; planted: number; float: number; askew: number; still: number }
const by: Record<string, Sum> = {};
interface Bad { p: number; role: string; t: number; act: string; when: string; why: string; much: number }
const bad: Bad[] = [];
const v = new THREE.Vector3();
eye.render = () => undefined;
const list = Array.from({ length: N("n", 20) }, (_, i) => N("from", 0) + i);
const results: string[] = [];
// &top=^(br|rl): these moves get his own running legs under them while he is moving (to try it, without changing the game).
if (q.get("top")) {
  const which = new RegExp(q.get("top")!);
  down(0, true, () => undefined);
  const Rig = Object.getPrototypeOf([...st.rigs.values()][0]);
  const show = Rig.show;
  Rig.show = function (id: string, o: Any = {}) { return show.call(this, id, which.test(id) ? { ...o, top: true } : o); };
}
for (const p of list) {
  const toes = new Map<string, number[]>();
  const pose = new Map<string, Float32Array>();
  const runs = new Map<string, { float: number; still: number; askew: number }>();
  let thrown = false;
  let caught = "";
  down(p, true, (sim, t) => {
    if (sim.ball.air) thrown = true;
    if (sim.ball.held && thrown) caught = sim.ball.held;
    const when = t < 0 ? "before the snap" : sim.result ? "after" : sim.ball.air ? "ball in the air" : t < 0.9 ? "off the line" : thrown ? "run" : "route";
    for (const e of sim.ents) {
      if (!MEN.test(e.role) || e.id === caught) continue;
      const r = st.rigs.get(e.id);
      const A = r?.ath;
      if (!A || r.taking) continue;
      const act = r.doing || r.held?.id || (r.going || Math.hypot(e.vx, e.vy) > 0.6 ? `(${e.pose})` : `(${e.pose}, standing)`);
      const key = `${when} | ${/^(WR|TE)/.test(e.role) ? "receiver" : "back"} | ${act}`;
      const s = (by[key] ??= { frames: 0, slide: 0, planted: 0, float: 0, askew: 0, still: 0 });
      r.root.updateMatrixWorld(true);
      const [x, y] = r.spot;
      const was = toes.get(e.id);
      const now = [x, y];
      let low = 0;
      let slid = 0;
      for (const b of [20, 24]) {
        A.bones[b].getWorldPosition(v).divideScalar(A.H);
        const k = now.length;
        now.push(v.x, v.y, v.z);
        if (was && v.y < 0.025 && was[k + 1]! < 0.025) {
          const d = Math.hypot(v.x - was[k]!, v.z - was[k + 2]!) * 60;
          s.slide += d;
          s.planted++;
          low++;
          if (d > 0.6) slid++;
        }
      }
      toes.set(e.id, now);
      s.frames++;
      const run = runs.get(e.id) ?? { float: 0, still: 0, askew: 0 };
      runs.set(e.id, run);
      const [vx, vy] = was ? [(x - was[0]!) * 60, (y - was[1]!) * 60] : [0, 0];
      const sp = Math.hypot(vx, vy);
      if (/^(rl|br)[A-Z]/.test(r.doing) && drawn[r.doing]) {
        const c = (r.way1?.nth === r.nth ? r.way1 : (r.way1 = { nth: r.nth, f: 0, h: r.heading, turn: 0 }));
        const m = r.own?.flip ? -1 : 1;
        if (!c.f) cutsAt.push(`${r.doing} ${p}:${e.role}:${(t + 0.3).toFixed(1)}`);
        c.turn += Math.atan2(Math.sin(c.h - r.heading), Math.cos(c.h - r.heading));
        c.h = r.heading;
        const w = ((ways[r.doing] ??= [])[Math.floor(c.f / 6)] ??= [0, 0, 0, 0]);
        const [sn, cs] = [Math.sin(r.heading), Math.cos(r.heading)];
        if (c.f) [w[0], w[1], w[2], w[3]] = [w[0]! + (vx * sn + vy * cs) / A.H, w[1]! + ((-vx * cs + vy * sn) * m) / A.H, w[2]! + c.turn * m, w[3]! + 1];
        c.f++;
      }
      // Why a back's feet slide: by how fast, which way, and how fast he is being turned.
      if (/^(CB|S|LB|NB)/.test(e.role) && was && /^\(cover|^cv/.test(act)) {
        const a = A as Any;
        const rel = Math.atan2(vx * Math.cos(r.heading) - vy * Math.sin(r.heading), vx * Math.sin(r.heading) + vy * Math.cos(r.heading));
        const spun = r.hWas === undefined ? 0 : Math.atan2(Math.sin(r.heading - r.hWas), Math.cos(r.heading - r.hWas)) * 60;
        let d = 0, n = 0;
        [2, 5].forEach((k) => { if (now[k + 1]! < 0.025 && was[k + 1]! < 0.025) { d += Math.hypot(now[k]! - was[k]!, now[k + 2]! - was[k + 2]!) * 60; n++; } });
        const put = (k: string) => { const w = (why[k] ??= [0, 0, 0]); w[0]! += d; w[1]! += n; w[2]!++; };
        put(`speed ${(Math.floor((sp / A.H) * 2.5) / 2.5).toFixed(1)}`);
        put(`angle ${(Math.round(Math.abs(rel) / 0.4) * 0.4).toFixed(1)}`);
        put(`turning ${Math.min(8, Math.floor(Math.abs(spun) / 1) * 1)}`);
        put(`low ${r.lowNow ?? "?"}`);
        if (p === N("trace", 6) && e.role === q.get("who")) trace.push(`${t.toFixed(2)} ${act} sp ${(sp / A.H).toFixed(2)} rel ${rel.toFixed(2)} spun ${spun.toFixed(1)} twist ${a.twist.toFixed(2)} calm ${a.calm.toFixed(2)} stride ${a.stride.toFixed(2)} going ${a.going.toFixed(2)} ways ${a.ways.map((m: Any) => `${m.id}${m.mirror ? "'" : ""}:${m.k.toFixed(2)}`).join("+")} slide ${n ? (d / n).toFixed(1) : "-"} feet ${now[3]!.toFixed(3)} ${now[6]!.toFixed(3)}`);
      }
      r.hWas = r.heading;
      if (was && (q.get("rec") ?? "").split(",").includes(`${p}:${e.role}`) && t < 1.6) {
        const a = A as Any;
        const d = [2, 5].map((k) => (now[k + 1]! < 0.025 && was[k + 1]! < 0.025 ? (Math.hypot(now[k]! - was[k]!, now[k + 2]! - was[k + 2]!) * 60).toFixed(1) : "-"));
        const o = r.own;
        trace.push(`${p}${e.role} ${t.toFixed(2)} ${act} sp ${(sp / A.H).toFixed(2)} sim ${(Math.hypot(e.vx, e.vy) / A.H).toFixed(2)} head ${r.heading.toFixed(2)} way ${Math.atan2(vx, vy).toFixed(2)} aside ${r.aside?.map((x: number) => x.toFixed(1))} going ${a.going.toFixed(2)} calm ${a.calm.toFixed(2)} stride ${a.stride.toFixed(2)} slide ${d} feet ${now[3]!.toFixed(3)} ${now[6]!.toFixed(3)} own ${o ? JSON.stringify(o, (k, x) => (typeof x === "number" ? +x.toFixed(2) : typeof x === "object" && k ? undefined : x)).slice(0, 160) : ""}`);
      }
      const step = (is: boolean, k: "float" | "still" | "askew", why: string, long: number) => {
        run[k] = is ? run[k] + 1 : 0;
        if (is) s[k]++;
        if (run[k] === long) bad.push({ p, role: e.role, t: t - (long * g) / 2, act, when, why, much: long });
        else if (run[k] > long) { const b = bad.findLast((o) => o.p === p && o.role === e.role && o.why === why); if (b) b.much++; }
      };
      step(low === 2 && slid === 2 && sp > 1, "float", "floats", 8);
      const off = Math.abs(Math.atan2(Math.sin(Math.atan2(vx, vy) - r.heading), Math.cos(Math.atan2(vx, vy) - r.heading)));
      step(sp > 4 && off > 0.8 && e.pose !== "cover" && !r.doing, "askew", "runs one way, faces another", 12);
      const P = new Float32Array(15);
      [1, 4, 9, 13, 0].forEach((b, i) => A.bones[b].getWorldPosition(v).divideScalar(A.H).toArray(P, i * 3));
      const o = pose.get(e.id);
      pose.set(e.id, P);
      let most = 0;
      if (o) for (let i = 0; i < 15; i += 3) most = Math.max(most, Math.hypot(P[i]! - o[i]!, P[i + 1]! - o[i + 1]!, P[i + 2]! - o[i + 2]!));
      step(!!o && most < 0.0004, "still", "stands dead still", 40);
    }
    if (sim.result && !results[p]) results[p] = `${sim.result.kind} ${sim.result.note ?? ""}`;
  });
  await new Promise((ok) => setTimeout(ok));
}
const table = Object.entries(by).filter(([, s]) => s.frames > 40).map(([k, s]) => ({ what: k, sec: +(s.frames / 60).toFixed(1), slide: +(s.slide / Math.max(1, s.planted)).toFixed(2), "float %": Math.round((100 * s.float) / s.frames), "askew %": Math.round((100 * s.askew) / s.frames), "still %": Math.round((100 * s.still) / s.frames) }));

// ── the same again, drawn ───────────────────────────────────────────────────
const post = async (c: HTMLCanvasElement, name: string) => fetch(`/shot?name=watch/${tag}-${name}`, { method: "POST", body: await new Promise<Blob>((ok) => c.toBlob((b) => ok(b!))) });
const films: { p: number; role: string; t: number; say: string }[] = q.get("film") !== null
  ? q.get("film")!.split(",").map((x) => { const [p, role, t] = x.split(":"); return { p: Number(p), role: role!, t: Number(t), say: "" }; })
  : (() => {
      // (The worst of each kind and act, not ten of the same.)
      const kinds = new Map<string, Bad>();
      for (const b of [...bad].sort((a, c) => c.much - a.much)) if (!kinds.has(b.act + b.why)) kinds.set(b.act + b.why, b);
      return [...kinds.values()].slice(0, N("worst", 12)).map((b) => ({ ...b, say: `${b.why} ${(b.much / 60).toFixed(1)} s` }));
    })();
const strip = document.createElement("canvas");
[strip.width, strip.height] = [10 * 190, films.length * 210];
const sx = strip.getContext("2d")!;
const AT = [-0.1, 0.3, 0.6, 1, 1.6, 2.4];
let sheet = document.createElement("canvas");
let cx = sheet.getContext("2d")!;
const only = q.get("film") ? [...new Set(films.map((f) => f.p))] : list;
for (const [i, p] of only.entries()) {
  if (i % 5 === 0) {
    sheet = document.createElement("canvas");
    [sheet.width, sheet.height] = [8 * 300, 5 * 139];
    cx = sheet.getContext("2d")!;
  }
  let shot = 0;
  let over0 = 0;
  const mine = films.map((f, k) => ({ ...f, k, n: 0 })).filter((f) => f.p === p);
  down(p, true, (sim, t, over) => {
    const again = () => { eye.render = draw; st.frame(sim, kit, over, 0); eye.render = () => undefined; };
    if (sim.result && !over0) over0 = t;
    const at = shot < 6 ? (sim.result ? -9 : AT[shot]!) : over0 ? over0 + (shot === 6 ? 0.5 : 1.7) : 99;
    if (t >= at && shot < 8) {
      if (at === -9) shot = 6;
      else {
        again();
        cx.drawImage(st.renderer.domElement, shot * 300, (i % 5) * 139, 300, 139);
        if (!shot) { cx.fillStyle = "#fff"; cx.font = "12px sans-serif"; cx.fillText(`down ${p} ${results[p] ?? ""}`, 4, (i % 5) * 139 + 14); }
        shot++;
      }
    }
    for (const f of mine) {
      if (f.n >= 10 || t < f.t - 0.3 + f.n * (4 / 60)) continue;
      const e = sim.ents.find((x: Any) => x.role === f.role);
      const r = e && st.rigs.get(e.id);
      if (!r) continue;
      aim({ fx: r.spot[0], fy: r.spot[1], back: N("back", 6.2), height: N("high", 3.1), ahead: 0, lookUp: 1.2, speed: 99, orbit: N("orbit", 0.5) }, true);
      again();
      sx.drawImage(st.renderer.domElement, (W - 353) / 2, 0, 353, 390, f.n * 190, f.k * 210, 190, 210);
      sx.fillStyle = "#fff"; sx.font = "11px sans-serif";
      if (!f.n) sx.fillText(`${f.p} ${f.role} ${f.say}`, 4, f.k * 210 + 12);
      sx.fillText(`${t.toFixed(2)} ${r.doing || r.held?.id || e.pose}`, f.n * 190 + 4, f.k * 210 + 205);
      f.n++;
      aim(camOf(sim), true);
    }
  });
  if (i % 5 === 4 || i === only.length - 1) await post(sheet, `downs-${Math.floor(i / 5)}`);
  await new Promise((ok) => setTimeout(ok));
}
await post(strip, "worst");
const speeds = Object.fromEntries(Object.entries(ways).map(([id, l]) => {
  const d = drawn[id]!;
  const real = l.map((w) => (w[3] ? `${(w[0]! / w[3]!).toFixed(1)}` : "-"));
  const made = l.map((_, i) => { const [a, b] = [d[Math.min(d.length - 2, i * 3)]!, d[Math.min(d.length - 1, i * 3 + 1)]!]; return (Math.hypot(b[0]! - a[0]!, b[1]! - a[1]!) * 30).toFixed(1); });
  return [id, { n: Math.round((l[1]?.[3] ?? 0) / 6), real: real.join(" "), made: made.join(" "), turnReal: l.map((w) => (w[3] ? (w[2]! / w[3]!).toFixed(1) : "-")).join(" "), turnMade: l.map((_, i) => (d[Math.min(d.length - 1, i * 3)]![2] ?? 0).toFixed(1)).join(" ") }];
}));
(window as Any).watch = { cutsAt, trace, why: Object.fromEntries(Object.entries(why).sort().map(([k, w]) => [k, `${(w[0]! / Math.max(1, w[1]!)).toFixed(2)} (${(w[2]! / 60).toFixed(0)}s)`])), speeds, downs: list.length, table: table.sort((a, b) => b.sec - a.sec), bad: bad.sort((a, b) => b.much - a.much), films };
document.title = "watch done";
