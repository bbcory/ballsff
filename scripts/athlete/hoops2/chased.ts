// A man alone on his way to the rim and another behind him who jumps `left` steps before the ball goes: every way it can end, filmed from the side, with how far
// his hand was from the ball as they met. Needs rules that have it: PLAY=<that copy> … --config scripts/athlete/hoops2/play.lib.config.ts
// chased.html?left=16&seeds=60&show=swat,reject,pin,short,by,foul&g=1&to=ch4 (behind=5, x=2: where they start; every=2)
import { arcadeReady, Court3D } from "@/components/rebuild/nba/gameday/court3d";
import { loadAthletes } from "@/components/rebuild/athlete/athlete";
import { loadHero } from "@/components/rebuild/athlete/hero";
import { want } from "@/components/rebuild/athlete/packs";
import { PACKS } from "@/components/rebuild/athlete/packs/index";
import { CT } from "@/lib/rebuild/nba/play/court";
import { HoopSim, toPlayer } from "@/lib/rebuild/nba/play/sim";
import * as THREE from "three";
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const q = new URLSearchParams(location.search), num = (k: string, d: number) => Number(q.get(k) ?? d);
localStorage.setItem("bb-arcade", "1");
await Promise.all([loadAthletes("nba"), arcadeReady(), loadHero(1), loadHero(2), ...(Object.keys(PACKS) as (keyof typeof PACKS)[]).filter((p) => p.startsWith("nba-")).map((p) => want(p))]);
const POS = ["PG", "SG", "SF", "PF", "C"], data = await (await fetch("/rebuild-data/nba.v1.json")).json();
const ros = (t: number) => data.players.filter((x: Any) => x.t === t && x.r !== "tw" && !x.out).sort((a: Any, b: Any) => b.mpg - a.mpg).slice(0, 10).sort((a: Any, b: Any) => POS.indexOf(a.p) - POS.indexOf(b.p)).map(toPlayer)
  // (Everybody as good as everybody else, or they all dunk it.)
  .map((p: Any) => (q.has("real") ? p : { ...p, a: Object.fromEntries(Object.keys(p.a).map((k) => [k, t === 12 ? (k === "ath" ? num("ath", 45) : 74) : k === "blk" ? num("blk", 92) : 92])), ht: t === 12 ? p.ht : Math.min(p.ht, num("tall", 99)), td: p.td }));
const kit = (t: number) => ({ c: data.teams[t].c, c2: data.teams[t].c2, ab: data.teams[t].ab, city: "Home", name: "Side" });
const cv = document.createElement("canvas"); document.body.append(cv);
const kits = [kit(12), kit(7)] as Any, show = (q.get("show") ?? "swat,reject,pin,short,by,foul").split(","), G = num("g", 1), every = num("every", 3), lefts = (q.get("left") ?? "16").split(",").map(Number);
const eye = new THREE.PerspectiveCamera(40, 1, 0.5, 400), rows: { t: string; pics: HTMLCanvasElement[] }[] = [], had: Record<string, number> = {}, how: Record<string, number> = {}, meet: Record<string, string[]> = {}, jump: string[] = [], played: Record<string, number> = {};
const closest: Record<string, string[]> = {};
const court = new Court3D(cv, kits[0], kits[1]) as Any; court.resize(400, 400);
for (const left of lefts) for (let seed = 1; seed <= num("seeds", 40); seed++) {
  const s = new HoopSim({ seed, off: [], teams: [ros(12), ros(7)], mode: "game", quarter: 2, human: [true, true], arcade: { flow: true, plays: true, stunts: true } } as Any) as Any;
  const h = s.ents[s.ball.holder], d = s.ents[h.man];
  for (const e of s.side(1)) [e.x, e.y] = [4, 60 + e.i]; for (const e of s.side(0)) if (e !== h) [e.x, e.y] = [46, 60 + e.i];
  const x = CT.rimX + num("x", 2) * (seed % 2 ? 1 : -1), b = num("behind", 5);
  [h.x, h.y, h.vx, h.vy] = [x, 15, 0, -15]; [d.x, d.y, d.vx, d.vy] = [x, 15 + b, 0, -17]; s.ctrl[1] = d.i;
  const floor = q.get("mode") === "dive"; if (floor) { for (let i = 0; i < 40; i++) s.step(); s.events.length = 0; }
  // (A ball loose on the floor in front of him, and he throws himself at it: near enough, or not.)
  const { dive } = floor ? ((await import("@/lib/rebuild/nba/play/stunts")) as Any) : { dive: null };
  const drop = () => { const far = seed % 2 ? 7 : 8; for (const e of s.ents) if (e !== d) [e.x, e.y] = [e.i % 2 ? 4 : 46, 60 + e.i]; [d.x, d.y, d.vx, d.vy] = [CT.rimX, 32, 0, -13]; Object.assign(s.ball, { state: "loose", holder: -1, x: CT.rimX + 0.4, y: 31 - far, z: 0.5, vx: seed % 2 ? 0 : 16, vy: 0, vz: 0, fl: null }); s.reb = true; };
  if (!floor) { s.stick(0, 0, -1); s.stick(1, 0, -1); s.shootDown(0); if (!h.shot) continue; }
  let near = 99, men = 99, done = floor, seen = 0, end = floor ? 74 : -1, up = floor ? 1 : -1, met = -1, was: Any = {}; const pics: HTMLCanvasElement[] = [], ids = new Set<string>(); let res = "";
  for (let k = 0; k < 150; k++) {
    if (!done && h.shot && h.shot.ideal - h.shot.t <= left) (done = true), s.contest(1);
    if (h.shot && h.shot.t === h.shot.ideal && h.shot.kind !== "dunk") s.shootUp(0);
    if (floor && k === 6 + seed) drop(); if (floor && k === 11 + seed) { s.reb = true; dive(s, d); }
    s.step(); const fresh = s.events.slice(seen); seen = s.events.length; court.events(s, fresh); court.frame(s, kits, 1 / 60, -1, up > 0 && pics.length < num("n", 14));
    for (const e of fresh) {
      if (e.k === "dive") res = e.ok ? "dive" : "divemiss"; if (e.k === "up" && e.e === d.i) { up = s.n; res = e.early ? "by" : "short"; if (e.how !== "chase") res = `front ${res}`; }
      if (e.k === "block" && e.by === d.i) res = e.how ?? "swat"; if (e.k === "foul" && e.by === d.i) res = "foul"; if (e.k === "release" && e.e === h.i) met = s.n;
      if ((e.k === "make" || e.k === "miss" || e.k === "foul" || e.k === "block") && end < 0) end = k + 44;
    }
    const R = court.rigs[d.i], V = court.rigs[h.i], B = court.ball.position as THREE.Vector3;
    const gap = Math.min(...[0, 1].map((i) => R.ath.palm(i, new THREE.Vector3()).distanceTo(B)));
    // (The nearest his hand came to it in the four steps from then on; and the nearest the two men were from there until he was down.)
    if (met > 0 && s.n >= met && s.n <= met + 3) near = Math.min(near, gap); if (met > 0 && s.n >= met && s.n <= met + 20) men = Math.min(men, Math.hypot(R.root.position.x - V.root.position.x, R.root.position.z - V.root.position.z)); if (met > 0 && s.n === met + 20) (closest[res] ??= []).push(`${near.toFixed(1)}/${men.toFixed(1)}`);
    if (s.n === met || s.n === met + 5) {
      // (Ahead of him and to his right, and up, from his nearer palm to the ball; then how far the two men are apart.)
      const i = R.ath.palm(0, new THREE.Vector3()).distanceTo(B) < R.ath.palm(1, new THREE.Vector3()).distanceTo(B) ? 0 : 1, v = B.clone().sub(R.ath.palm(i, new THREE.Vector3())).applyAxisAngle(new THREE.Vector3(0, 1, 0), -R.root.rotation.y);
      (meet[`${res}+${s.n - met}`] ??= []).push(`${gap.toFixed(1)}: ahead ${v.z.toFixed(1)} right ${v.x.toFixed(1)} up ${v.y.toFixed(1)}, ball ${B.y.toFixed(1)}, men ${Math.hypot(R.root.position.x - V.root.position.x, R.root.position.z - V.root.position.z).toFixed(1)}, turned ${(((R.root.rotation.y - V.root.rotation.y) * 180) / Math.PI).toFixed(0)}`);
    }
    for (const [r, t] of [[R, "d"], [V, "h"]] as const) { const p = r.ath.palm(0, new THREE.Vector3()), w = was[t]; if (w && up > 0 && p.distanceTo(w) > 2.2) jump.push(`${seed}:${s.n - up} ${t} ${r.ath.playing} ${p.distanceTo(w).toFixed(1)}`); was[t] = p; if (up > 0 && r.ath.playing) ids.add(r.ath.playing); }
    if (up > 0 && (!floor || k > 4 + seed) && (k % every === 0) && pics.length < num("n", 14)) {
      const p = R.root.position as THREE.Vector3, side = num("side", 1) * (p.x > 0 ? 1 : -1); const V = floor ? R : court.rigs[h.i]; eye.position.set(p.x + (floor ? 9 : 15) * side, 7, p.z + num("ahead", 5) * (p.z > 0 ? -1 : 1)); eye.lookAt((p.x + V.root.position.x) / 2, floor ? 2.5 : 5.4, (p.z + V.root.position.z) / 2); eye.updateMatrixWorld();
      court.renderer.render(court.scene, eye); const c = Object.assign(document.createElement("canvas"), { width: 180, height: 180 }), g = c.getContext("2d")!; g.drawImage(cv, 0, 0, 180, 180); g.fillStyle = "#fff"; g.font = "11px sans-serif"; g.fillText(`${s.n - up}${s.n >= met && met > 0 ? "*" : ""} ${R.ath.playing ?? "-"} ${V.ath.playing ?? "-"}`, 3, 11); pics.push(c);
    }
    if (end > 0 && k >= end) break;
  }
  how[res] = (how[res] ?? 0) + 1; for (const i of ids) played[i] = (played[i] ?? 0) + 1;
  const main = [...ids].filter((i) => /^([kg]_|n_dive)/.test(i)).at(-1) ?? "", key = q.has("each") ? main : res;
  if ((q.has("each") ? /^([kg]_|n_dive)/.test(main) : show.includes(res)) && (had[key] ?? 0) < G) { had[key] = (had[key] ?? 0) + 1; rows.push({ t: `${res}  seed ${seed}  left ${left}  ${[...ids].join(" ")}`, pics }); }
  document.title = `seed ${seed}`; if (seed % 4 === 0) await new Promise((r) => setTimeout(r));
}
const W = Math.max(1, ...rows.map((r) => r.pics.length)), sheet = Object.assign(document.createElement("canvas"), { width: W * 180, height: Math.max(1, rows.length) * 194 }), g = sheet.getContext("2d")!;
g.fillStyle = "#000"; g.fillRect(0, 0, sheet.width, sheet.height); g.font = "12px sans-serif"; g.fillStyle = "#fff";
rows.forEach((r, k) => { g.fillText(r.t, 4, k * 194 + 11); r.pics.forEach((p, i) => g.drawImage(p, i * 180, k * 194 + 14)); });
if (q.get("to")) await fetch(`/shot?name=hoops2/${q.get("to")}`, { method: "POST", body: await new Promise<Blob>((r) => sheet.toBlob((b) => r(b!), "image/png")) });
(window as Any).chased = { how, meet: Object.fromEntries(Object.entries(meet).map(([k, v]) => [k, v.slice(0, 5)])), closest, jumps: jump.length, jump: jump.slice(0, 16), played }; document.title = "done";
