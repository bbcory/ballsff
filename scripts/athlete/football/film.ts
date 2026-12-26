// A real down in the real game's drawing, filmed: film.html?r=1&p=3&s=7&to=new/run3 saves 30 pictures a second to
// BB Players/animations/source/football/shots/<to>/. Without `to` it lays pictures out in one sheet (&sheet=name saves it).
// &post=1 only from the whistle on. &catch=1 only from just before the ball gets there.
// &who=qb|ball|<role>, &a= round him, &b= back, &y= height, &from=/&len= seconds after the snap, &g= frames between pictures.
import * as THREE from "three";
import { Stage } from "@/components/rebuild/gameday/stage3d";
import { loadAthletes } from "@/components/rebuild/athlete/athlete";
import { makeRng } from "@/lib/games/rng";
import { autoDepth, lineupFrom } from "@/lib/rebuild/depth";
import { newSave, rosterOf } from "@/lib/rebuild/season";
import { PASS_PLAYS, RUN_PLAYS } from "@/lib/rebuild/play/design";
import { botStep, cpuCarry, PlaySim } from "@/lib/rebuild/play/sim";
const q = new URLSearchParams(location.search), N = (k: string, d: number) => Number(q.get(k) ?? d);
const pack = await (await fetch("/rebuild-data/nfl.v7.json")).json();
await loadAthletes("nfl");
// (The players session's modelled men, where that code is in.)
for (const m of Object.values(import.meta.glob("@/components/rebuild/athlete/hero.ts"))) if (q.get("new")) await Promise.all([((await m()) as any).loadHero(1, true), ((await m()) as any).loadHero(2, true)]);
{ const { want } = await import("@/components/rebuild/athlete/packs"); if (!q.get("nopacks")) for (const p of ["nfl-stances", "nfl-quarterback", "nfl-runs", "nfl-jukes", "nfl-line", "nfl-tackles", "nfl-knockouts", "nfl-kicks"] as const) await want(p); }
const save = (newSave as any)(pack, 6, 0, 3), L = (t: number) => lineupFrom(autoDepth(rosterOf(save, t)), rosterOf(save, t));
const cv = document.getElementById("g") as HTMLCanvasElement, W = N("w", 640), H = N("h", 400);
(globalThis as any).__KEEP = true;
const st = new Stage(cv); st.resize(W, H, 1);
const kit = { oc: "#1d3f8f", oc2: "#f2c230", dc: "#7a1230", ez: "#1d3f8f", ezName: "HOME" } as any;
const post = async (c: HTMLCanvasElement, name: string) => { const b = await new Promise<Blob>((ok) => c.toBlob((x) => ok(x!), "image/png")); await fetch(`/shot?name=${name}`, { method: "POST", body: b }); };
const make = (r: number, p: number, s: number) => new PlaySim({ off: L(N("o", 6)), def: L(20), play: (r ? RUN_PLAYS : PASS_PLAYS)[p % (r ? RUN_PLAYS : PASS_PLAYS).length]!, look: "zone", los: N("los", 30), rng: makeRng(s), ...(q.get("rules") === "1" ? { arcade: { o: 0, d: 0 } } : {}) } as any) as any; // (&rules=1 by the arcade rules)
let clock = 0, sim: any;
const g = 1 / 60;
const draw = (ev: string[], snap = false) => {
  clock += g; st.events(sim, ev);
  const who = q.get("who") ?? "ball", h = sim.byId.get(sim.ball.held);
  const S0 = (st as any).rigs?.get(sim.ents.find((e: any) => e.role === who)?.id), f = S0 && q.get("post") ? { x: S0.spot[0], y: S0.spot[1] } : who === "ball" ? (sim.ball.air ? sim.byId.get(sim.ball.air.to) ?? sim.qb : sim.phase === "live" || sim.phase === "pre" ? sim.qb : q.get("catch") ? sim.byId.get(sim.result?.target) ?? h ?? sim.qb : h ?? sim.carrier?.() ?? sim.qb) : who === "qb" ? sim.qb : sim.ents.find((e: any) => e.role === who) ?? sim.qb;
  const F = over ?? f;
  st.aim({ fx: F.x, fy: F.y, back: N("b", 8), height: N("y", 3), ahead: 2, flip: false, lift: 0, lookUp: N("u", 1.6), speed: q.get("catch") ? 30 : 14, orbit: N("a", 0.9) } as any, g, snap);
  if (q.get("clear")) {
    // Nobody but the man being filmed (and whoever is on him) stands in the way of the lens.
    const S = st as any, C = S.camera.position; for (const e of sim.ents) { const r = S.rigs.get(e.id); if (r) { const p = r.root.position, to = Math.hypot(C.x - (F.x - 26.65), C.z + F.y), d = Math.hypot(C.x - p.x, C.z - p.z), off = Math.hypot(p.x - (F.x - 26.65), p.z + F.y); r.root.visible = e === f || e.id === over?.id || !(d < to * 0.86 && off > 1.6); } } for (const x of S.refs) x.visible = Math.hypot(C.x - x.position.x, C.z - x.position.z) > 9;
  }
  st.frame(sim, kit, { clock, shake: 0, toGo: 10, side: q.get("side") ?? "o", plain: true } as any, g);
};
const rnd = { x: makeRng(1) };
const press = () => { if (!q.get("moves") || sim.phase !== "run" || !(sim.runT > 0.3)) return; const x = rnd.x.next(), y = rnd.x.next(); if (x < 0.028) sim.juke(y < 0.5 ? -1 : 1); else if (x < 0.040) sim.spin(); else if (x < 0.055) sim.truck(); else if (x < 0.058) sim.plunge(); };
// &ko=koFlat the tackle that ends it is that knockout, whatever the game would have called it (the event is put in here).
// (&ko=koTruck: the first tackler within two yards of the man with the ball is run over, and the pictures are of him, from there on.)
let over: { x: number; y: number; id: string } | null = null;
const trucks = (e: string[]) => {
  const car = sim.carrier?.();
  if (q.get("ko") !== "koTruck" || over || sim.phase !== "run" || !car || sim.result) return;
  const f = sim.ents.find((x: any) => x.side !== car.side && !x.stun && x.pose !== "down" && Math.hypot(x.x - car.x, x.y - car.y) < 2.2);
  if (!f) return;
  f.stun = 1.3; over = { x: f.x, y: f.y, id: f.id };
  e.push(`beat:power:${car.id}:${f.id}:2`, `ko:koTruck:${car.id}:${f.id}:-:high`);
};
const knock = (e: string[]) => {
  trucks(e);
  const at = q.get("ko") ? e.findIndex((x) => x === "run" || x === "pass" || x === "sack" || x === "fumble") : -1, res = sim.result;
  if (at < 0 || !res?.by) return;
  const on = sim.byId.get(e[at] === "sack" ? sim.qb.id : res.target), by = sim.byId.get(res.by);
  if (!on || !by) return;
  const near = sim.ents.filter((x: any) => x.side !== on.side && x !== by).sort((m: any, n: any) => Math.hypot(m.x - on.x, m.y - on.y) - Math.hypot(n.x - on.x, n.y - on.y))[0];
  e.splice(at, 0, `ko:${q.get("ko")}:${by.id}:${on.id}:${q.get("ko") === "koPinch" && near ? near.id : "-"}:high`);
};
const step = () => { if (!sim.result) press(); if (!sim.result) (sim.phase === "run" && sim.qb.id !== sim.ball.held && !N("r", 0) ? cpuCarry(sim) : botStep(sim)); sim.step(); const e = sim.events.splice(0) as string[]; knock(e); if (e.length) { const R = (st as any).rigs; queueMicrotask(() => { for (const x of sim.ents) { const r = R.get(x.id); if (r?.doing && r.through < 0.03 && r.__l !== r.nth) { r.__l = r.nth; log.push(`   ${x.role} ${r.doing}`); } } }); } log.push(...e.map((x) => `${sim.t?.toFixed(2)} ${x}`)); draw(e); };
const log: string[] = [];
(globalThis as any).log = log;
// &measure=1 from the whistle on, in the log: how low the skin of the man who was hit comes (yards over the grass), how low his hitter's, and
// where the ball is: how far from each hand and from his chest (yards).
const at = new THREE.Vector3(), to3 = new THREE.Vector3();
const lowest = (r: any) => {
  let y = 9, part = "";
  r.root.traverse((m: any) => {
    if (!m.isSkinnedMesh || !m.visible) return;
    for (let i = 0; i < m.geometry.attributes.position.count; i += 3) { m.getVertexPosition(i, at); at.applyMatrix4(m.matrixWorld); if (at.y < y) { y = at.y; part = m.name || m.type; } }
  });
  return `${y.toFixed(3)} ${part}`;
};
const measure = (n: number) => {
  const res = sim.result, r = (st as any).rigs.get(res?.target ?? sim.ball.held) ?? (st as any).rigs.get(sim.qb.id), b = res?.by && (st as any).rigs.get(res.by);
  if (!r) return;
  r.root.updateMatrixWorld(true);
  const ball = (st as any).ball, B = ball.getWorldPosition(new THREE.Vector3()), off = (k: number) => r.ath.bones[k].getWorldPosition(to3).distanceTo(B).toFixed(2);
  log.push(`M ${(n / 60).toFixed(2)}s ${r.doing || "-"} ${r.through?.toFixed(2)} | low ${lowest(r)} hips ${r.ath.bones[0].getWorldPosition(to3).y.toFixed(2)} | hitter ${b ? `${b.doing} low ${lowest(b)}` : "-"} | ball ${ball.visible ? "seen" : "HIDDEN"} held ${sim.ball.held ?? "-"} arm ${r.ballArm} flip ${r.own?.flip ?? "-"} left hand ${off(9)} right hand ${off(15)} chest ${off(2)} high ${B.y.toFixed(2)} H ${r.ath.H.toFixed(2)}`);
};
const plays = (q.get("plays") ?? `${N("r", 0)}.${N("p", 0)}.${N("s", 7)}`).split(",").map((x) => x.split(".").map(Number));
const to = q.get("to"), from = N("from", -0.3), len = N("len", 5);
let k = 0; const pics: ImageBitmap[] = [];
for (const [r, p, s] of plays) {
  rnd.x = makeRng(s! * 31 + 7); over = null; sim = make(r!, p!, s!); log.push(`play ${r}.${p}.${s}`);
  for (let i = 0; i < 30; i++) draw([], i === 0);
  if (from < 0) for (let i = 0; i < -from * 60; i++) { draw([]); if (to && i % 2) await post(cv, `${to}/${String(k++).padStart(5, "0")}`); }
  sim.snap();
  let end = 0;
  for (let i = 0; i < len * 60 && end < N("after", 1.6) * 60; i++) { step(); if (sim.result) { end++; if (q.get("measure") && end % 4 === 1) measure(end); } if (i / 60 < from || (q.get("post") && !sim.result && !over)) continue; if (q.get("catch") && !(sim.result || (sim.ball.air ? sim.ball.air.dur - sim.ball.air.t < 0.75 : sim.phase === "run"))) continue; if (to ? i % 2 : i % N("g", 8) === 0) { if (to) await post(cv, `${to}/${String(k++).padStart(5, "0")}`); else pics.push(await createImageBitmap(cv)); } }
}
if (!to) { const c = N("c", 6), n = N("n", 24), o = document.createElement("canvas"); o.width = c * W; o.height = Math.ceil(Math.min(n, pics.length) / c) * H; const x = o.getContext("2d")!; pics.slice(0, n).forEach((m, i) => x.drawImage(m, (i % c) * W, Math.floor(i / c) * H)); cv.style.display = "none"; document.body.append(o); if (q.get("sheet")) await post(o, q.get("sheet")!); }
document.title = `done ${k}`;
