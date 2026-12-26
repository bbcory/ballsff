// What a phone shows: whole downs at 844x390 through the game's own sideways camera (camWide in play-field.tsx, copied).
// phone.html?plays=1.0.7,0.5.8&g=12&n=16&c=2&save=name (r.p.seed; r=1 a run). &arcade=1|0 the switch, &moves=1 presses buttons,
// &from= / &len= / &after= seconds, &crop=1 only the middle, &to=<dir> saves 30 pictures a second, &pre=1 the line before the snap.
import { Stage } from "@/components/rebuild/gameday/stage3d";
import { loadAthletes } from "@/components/rebuild/athlete/athlete";
import { heroReady, loadHero } from "@/components/rebuild/athlete/hero";
import { makeRng } from "@/lib/games/rng";
import { FIELD_W, PASS_PLAYS, RUN_PLAYS } from "@/lib/rebuild/play/design";
import { autoDepth, lineupFrom } from "@/lib/rebuild/depth";
import { newSave, rosterOf } from "@/lib/rebuild/season";
import { botStep, cpuCarry, PlaySim } from "@/lib/rebuild/play/sim";
const q = new URLSearchParams(location.search), N = (k: string, d: number) => Number(q.get(k) ?? d);
(globalThis as any).__KEEP = true;
const pack = await (await fetch("/rebuild-data/nfl.v7.json")).json();
await Promise.all([loadAthletes("nfl"), loadHero(1, true).catch(() => 0), loadHero(2, true).catch(() => 0)]); void heroReady;
{ const { want } = await import("@/components/rebuild/athlete/packs"); if (!q.get("nopacks")) for (const p of ["nfl-stances", "nfl-quarterback", "nfl-runs", "nfl-jukes", "nfl-line", "nfl-tackles", "nfl-knockouts", "nfl-kicks"] as const) await want(p); }
const save = (newSave as any)(pack, 6, 0, 3), L = (t: number) => lineupFrom(autoDepth(rosterOf(save, t)), rosterOf(save, t));
const W = N("w", 844), H = N("h", 390), cv = document.getElementById("g") as HTMLCanvasElement, st = new Stage(cv) as any; st.resize(W, H, N("d", 1));
const kit = { oc: "#1d3f8f", oc2: "#f2c230", dc: "#7a1230", ez: "#1d3f8f", ezName: "Los Angeles", own: { c: "#1d3f8f", name: "Los Angeles" }, mid: { c: "#1d3f8f", ab: "LA" }, abs: ["LA", "WAS"] } as any;
const land = (s: any) => (s.ball.air ? Math.max(0, Math.min(1, (s.ball.air.t / s.ball.air.dur - 0.35) / 0.55)) : 0);
const cam = (s: any) => { const b = s.ball, l = land(s), f = { flip: false, lift: 0 };
  if (s.phase === "pre" || s.phase === "motion") return { fx: FIELD_W / 2, fy: -5, back: 13.5, height: 8.6, ahead: 13, speed: 2.6, ...f };
  if (s.result?.td && s.phase === "done") return { fx: b.x, fy: b.y, back: 10.5, height: 2.4, ahead: 0, speed: 4, lookUp: 2.4, orbit: Math.PI + Math.sin(clock / 1.4) * 0.9, flip: false, lift: 20 };
  if (s.phase === "live") return { fx: s.qb.x, fy: s.qb.y, back: 13.5, height: 9.4, ahead: 9, speed: 4, ...f };
  if (s.phase === "air") return { fx: b.x + ((b.air?.x1 ?? b.x) - b.x) * 0.5, fy: b.y + ((b.air?.y1 ?? b.y) - b.y) * 0.5 - 3, back: 12.5 - 3.5 * l, height: 8.6 - 2.8 * l, ahead: 9 - 2 * l, pan: 0.55 + 0.3 * l, speed: 6, ...f };
  if (s.phase === "ret" || s.result?.kind === "int") return { fx: b.x, fy: b.y - 8, back: 14, height: 10, ahead: 9, speed: 4, ...f };
  if (s.phase === "run") return { fx: b.x, fy: b.y, back: 10, height: 6.4, ahead: 7, pan: s.o.play.kind === "pass" ? 0.8 : 0.55, speed: 6, ...f };
  return { fx: b.x, fy: b.y, back: 9.5, height: 4.8, ahead: 1, pan: 0.8, speed: 3, ...f }; };
let clock = 0, sim: any; const g = 1 / 60;
const draw = (ev: string[], snap = false) => { clock += g; st.events(sim, ev); st.aim(cam(sim), g, snap); st.frame(sim, kit, { clock, shake: 0, toGo: 10, side: "o", plain: !!q.get("plain") }, g); };
const post = async (c: HTMLCanvasElement, name: string) => fetch(`/shot?name=${name}`, { method: "POST", body: await new Promise<Blob>((ok) => c.toBlob((x) => ok(x!), "image/png")) });
const pics: ImageBitmap[] = [], to = q.get("to"), log: string[] = []; (globalThis as any).log = log; let k = 0;
const shot = async (i: number) => { if (to) { if (i % 2) await post(cv, `${to}/${String(k++).padStart(5, "0")}`); } else if (i % N("g", 12) === 0) { const c = q.get("crop"), D = cv.width / W, B = (q.get("box") ?? "0.22,0.16,0.56,0.8").split(",").map(Number); pics.push(c ? await createImageBitmap(cv, W * D * B[0]!, H * D * B[1]!, W * D * B[2]!, H * D * B[3]!) : await createImageBitmap(cv)); } };
for (const [r, p, s] of (q.get("plays") ?? "1.0.7").split(",").map((x) => x.split(".").map(Number))) {
  const list = r ? RUN_PLAYS : PASS_PLAYS; sim = new PlaySim({ off: L(N("o", 6)), def: L(20), play: list[p! % list.length]!, look: "zone", los: N("los", 30), rng: makeRng(s!) } as any);
  log.push(`play ${r}.${p}.${s}`); for (let i = 0; i < 50; i++) draw([], i === 0);
  if (q.get("pre")) for (let i = 0; i < N("pre", 1) * 60; i++) { draw([]); await shot(i); }
  if (N("len", 9) <= 0) continue; sim.snap(); const rnd = makeRng(s! * 31 + 7); let end = 0;
  for (let i = 0; i < N("len", 9) * 60 && end < N("after", 2) * 60; i++) {
    if (!sim.result && q.get("moves") && sim.phase === "run" && sim.runT > 0.3) { const a = rnd.next(), b = rnd.next(); if (a < 0.028) sim.juke(b < 0.5 ? -1 : 1); else if (a < 0.04) sim.spin(); else if (a < 0.055) sim.truck(); else if (a < 0.058) sim.plunge(); }
    if (!sim.result) (sim.phase === "run" && sim.qb.id !== sim.ball.held && !r ? cpuCarry(sim) : botStep(sim)); else end++;
    sim.step(); const e = sim.events.splice(0); log.push(...e.map((x: string) => `${sim.t.toFixed(2)} ${x}`)); draw(e); if (i / 60 >= N("from", 0)) await shot(i);
  }
}
if (!to) { const c = N("c", 2), n = N("n", 16), o = document.createElement("canvas"), w = pics[0]!.width, h = pics[0]!.height, z = N("z", 1); o.width = c * w * z; o.height = Math.ceil(Math.min(n, pics.length) / c) * h * z; const x = o.getContext("2d")!; pics.slice(0, n).forEach((m, i) => x.drawImage(m, (i % c) * w * z, Math.floor(i / c) * h * z, w * z, h * z)); await post(o, q.get("save") ?? "phone"); }
document.title = `done ${k}`;
