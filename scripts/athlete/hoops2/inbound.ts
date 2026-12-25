// Arcade basketball in whole possessions, computer against computer: films who takes the ball out of the net (&show=out), or a wind-up by its name
// (&show=t_dleft,t_cleft), and measures how far the ball is from his nearer palm. inbound.html?show=out&s=90&g=2&to=in1&seed=3 (`flow` needs play.lib.config.ts)
import { arcadeReady, Court3D } from "@/components/rebuild/nba/gameday/court3d";
import { loadAthletes } from "@/components/rebuild/athlete/athlete";
import { loadHero } from "@/components/rebuild/athlete/hero";
import { want } from "@/components/rebuild/athlete/packs";
import { PACKS } from "@/components/rebuild/athlete/packs/index";
import { HoopSim, toPlayer } from "@/lib/rebuild/nba/play/sim";
import * as THREE from "three";
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const q = new URLSearchParams(location.search), num = (k: string, d: number) => Number(q.get(k) ?? d);
localStorage.setItem("bb-arcade", "1");
await Promise.all([loadAthletes("nba"), arcadeReady(), loadHero(1), loadHero(2), ...(Object.keys(PACKS) as (keyof typeof PACKS)[]).filter((p) => p.startsWith("nba-")).map((p) => want(p))]);
const POS = ["PG", "SG", "SF", "PF", "C"];
const data = await (await fetch("/rebuild-data/nba.v1.json")).json();
const ros = (t: number) => { const p = data.players.filter((x: Any) => x.t === t && x.r !== "tw" && !x.out).sort((a: Any, b: Any) => b.mpg - a.mpg).slice(0, 10); return p.sort((a: Any, b: Any) => POS.indexOf(a.p) - POS.indexOf(b.p)).map(toPlayer); };
const kit = (t: number) => ({ c: data.teams[t].c, c2: data.teams[t].c2, ab: data.teams[t].ab, city: "Home", name: "Side" });
const cv = document.createElement("canvas"); document.body.append(cv);
const kits = [kit(12), kit(7)] as Any, court = new Court3D(cv, kits[0], kits[1]) as Any; court.resize(844, 390);
const sim = new HoopSim({ seed: num("seed", 3), off: [], teams: [ros(12), ros(7)], mode: "game", quarter: 4, human: [q.has("thumb"), q.has("thumb")], arcade: { flow: true, plays: true, stunts: true } } as Any) as Any;
// (&thumb=1: two people at it instead of the computer, pressing everything there is.)
const thumbs = q.has("thumb") ? await Promise.all([0, 1].map(async (t) => new ((await import("@/lib/rebuild/nba/play/bot")) as Any).WholeThumb(sim, t, (await import("@/lib/games/rng")).makeRng(t + 9), "sharp", "sharp"))) : [];
const show = (q.get("show") ?? "out").split(","), G = num("g", 2), N = num("n", 12), every = num("every", 4);
const rows: { t: string; pics: HTMLCanvasElement[]; left: number }[] = [], had: Record<string, number> = {}, count: Record<string, number> = {}, gap: Record<string, number> = {}, jump: string[] = [];
let film: Any = null, seen = 0, wasOn: string[] = [], wasBall = new THREE.Vector3(), wasHas = -1, outs = 0;
const eye = new THREE.PerspectiveCamera(42, 844 / 390, 0.5, 400), takes: string[] = [];
let hadIt = false, watch = 0, line = "";
for (let f = 0; f < num("s", 90) * 60 && sim.phase !== "final"; f++) {
  for (const t of thumbs) t.press();
  sim.step(); const fresh = sim.events.slice(seen); seen = sim.events.length; court.events(sim, fresh); court.frame(sim, kits, 1 / 60, -1, !!film || f % 60 === 0);
  const out = sim.arc?.out;
  if (out?.taken && !hadIt) { watch = 14; line = `step ${sim.n}:`; } hadIt = !!out?.taken;
  const who = sim.ball.state === "held" ? sim.ball.holder : -1;
  const start = (i: number, t: string) => { if (!film && (had[t] ?? 0) < G) { had[t] = (had[t] ?? 0) + 1; film = { i, f: 0 }; rows.push({ t: `${t}  step ${sim.n}  ${court.rigs[i].ath.playing ?? "-"}`, pics: [], left: N }); } };
  if (out && out.t === 6 && !out.taken) { outs++; if (show.includes("out")) start(out.by, "out"); }
  court.rigs.forEach((r: Any, i: number) => { const on = r.ath.playing ?? ""; if (on !== wasOn[i]) { if (on) count[on] = (count[on] ?? 0) + 1; if (show.includes(on)) start(i, on); } wasOn[i] = on; });
  const B = court.ball.position as THREE.Vector3;
  if (who >= 0) {
    const r = court.rigs[who], on = r.ath.playing ?? "";
    if (/^(t_|n_)/.test(on)) { const g = Math.min(...[0, 1].map((k) => r.ath.palm(k, new THREE.Vector3(), new THREE.Vector3()).distanceTo(B))); gap[on] = Math.max(gap[on] ?? 0, +g.toFixed(2)); }
    if (who === wasHas && B.distanceTo(wasBall) > 1.6) jump.push(`${sim.n} ${on} ${B.distanceTo(wasBall).toFixed(1)}`);
  }
  if (out && !out.taken && out.t > 14 && out.t % 6 === 0) { const e = sim.ents[out.by], b = sim.ball; takes.push(`  t${out.t} game: ${Math.hypot(e.x - b.x, e.y - b.y).toFixed(1)} ft off, ball at ${b.z.toFixed(1)}; drawn ${B.y.toFixed(1)}`); }
  if (watch > 0) { line += ` ${B.distanceTo(wasBall).toFixed(1)}`; if (--watch === 0) takes.push(line); }
  const tr = num("trace", -1); if (tr > 0 && Math.abs(sim.n - tr) < 5 && who >= 0) { const r = court.rigs[who]; takes.push(`${sim.n} ${r.ath.playing ?? "-"} ball ${B.x.toFixed(2)},${B.y.toFixed(2)},${B.z.toFixed(2)} K ${r.ballK.toFixed(2)} gap ${r.ballGap.length().toFixed(2)} was ${r.ballWas.y.toFixed(2)} palms ${[0, 1].map((k) => r.ath.palm(k, new THREE.Vector3()).distanceTo(B).toFixed(2))} w ${r.ballW.map((x: number) => x.toFixed(2))}`); }
  wasHas = who; wasBall = B.clone();
  if (film) {
    if (film.f++ % every === 0) {

      // (A camera of its own, up the floor from him and to one side: the game's is on its way to the other end.)
      const r = court.rigs[film.i], p = r.root.position as THREE.Vector3, up = p.z > 0 ? -1 : 1, z = num("zoom", 11);
      eye.position.set(p.x + z * num("side", 0.6), 4.6, p.z + up * z); eye.lookAt(p.x, 3.4, p.z); eye.updateMatrixWorld();
      court.renderer.render(court.scene, eye);
      const c = Object.assign(document.createElement("canvas"), { width: 200, height: 200 }), H = cv.height; c.getContext("2d")!.drawImage(cv, (cv.width - H) / 2, 0, H, H, 0, 0, 200, 200);
      const row = rows.at(-1)!; row.pics.push(c); const x = c.getContext("2d")!; x.fillStyle = "#fff"; x.font = "11px sans-serif"; x.fillText(`${r.ath.playing ?? "-"}`, 4, 12); if (--row.left <= 0) film = null;
    }
  }
  if (f % 240 === 0) { document.title = `${Math.round(f / 60)} s`; await new Promise((r) => setTimeout(r)); }
}
const sheet = Object.assign(document.createElement("canvas"), { width: N * 200, height: Math.max(1, rows.length) * 214 }), g = sheet.getContext("2d")!;
g.fillStyle = "#000"; g.fillRect(0, 0, sheet.width, sheet.height); g.font = "12px sans-serif";
rows.forEach((r, k) => { g.fillStyle = "#fff"; g.fillText(r.t, 4, k * 214 + 11); r.pics.forEach((p, i) => g.drawImage(p, i * 200, k * 214 + 14)); });
if (q.get("to")) await fetch(`/shot?name=hoops2/${q.get("to")}`, { method: "POST", body: await new Promise<Blob>((r) => sheet.toBlob((b) => r(b!), "image/png")) });
(window as Any).inbound = { outs, takes, gap, jump: jump.slice(0, 20), jumps: jump.length, count: Object.fromEntries(Object.entries(count).filter(([k]) => /^(t_|n_|k_|v_|p_outlet|e_stare|e_no)/.test(k))) };
document.title = "done";
