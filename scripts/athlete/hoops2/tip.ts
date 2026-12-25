// The scene before a basketball game (nba/gameday/pregame), as strips: /hoops2/tip.html?arcade=1&every=0.25&to=tip&cols=3&w=844&h=390
// &a=0&b=6 = only from a to b seconds; &off=1 = the road team wins the tip; &team=2 = other colors; &follow=1 = the game's first pictures after it.
// &top=1 = from straight above. &wt=290 = everybody that heavy. window.tip.gap = how far each man still is from his spot in the game as it ends.
// Also in window.tip: how near any two men come, how far the ball is from the hand that meets it, and every hand, foot or head that jerks.
import * as THREE from "three";
import { arcadeReady, Court3D } from "@/components/rebuild/nba/gameday/court3d";
import { BI, loadAthletes } from "@/components/rebuild/athlete/athlete";
import { loadHero } from "@/components/rebuild/athlete/hero";
import { want } from "@/components/rebuild/athlete/packs";
import { PACKS } from "@/components/rebuild/athlete/packs/index";
import { Opening } from "@/components/rebuild/gameday/pregame/opening";
import { basketballShow, type ShowCam } from "@/components/rebuild/nba/gameday/pregame/basketball-show";
import { HoopSim } from "@/lib/rebuild/nba/play/sim";
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const q = new URLSearchParams(location.search), num = (k: string, d: number) => Number(q.get(k) ?? d);
await Promise.all([loadAthletes("nba"), arcadeReady(), loadHero(1), loadHero(2)]);
await Promise.all((Object.keys(PACKS) as (keyof typeof PACKS)[]).filter((p) => p.startsWith("nba-")).map((p) => want(p)));
const man = (i: number) => ({ id: "c" + i, n: "M Player", j: String(4 + i * 3), p: ["PG", "SG", "SF", "PF", "C"][i % 5], ht: 74 + (i % 5) * 3 + (i > 9 ? 0 : 0), wt: num("wt", 0) || 190 + (i % 5) * 18, a: new Proxy(Object.fromEntries("rim cls mid thr ft pas hnd orb drb stl blk pdf idf iq spd str vrt dur stm".split(" ").map((k) => [k, 78 + ((i * 7) % 11)])) as Any, { get: (o, k) => o[k] ?? 78 }), td: { u: 20, r: 0.3, m: 0.3, t: 0.3, f: 0.2, h: 0.2 } });
const K = [[["#8a1538", "MOR", "Morristown", "Morris"], ["#1d4f91", "HAR", "Harbor", "Harbor"]], [["#0f7a4a", "GRV", "Grove", "Grove"], ["#e0761a", "SUN", "Sunfield", "Suns"]], [["#f2c230", "GLD", "Golden", "Gold"], ["#4a2a86", "VIO", "Violet", "Violet"]]][num("team", 0)]!;
const kits = K.map(([c, ab, city, name]) => ({ c, c2: "#f4f4f2", ab, city, name })) as Any;
const off = num("off", 0), part = off || q.get("part") ? { q: 2, left: 300, score: [31, 28], fouls: [0, 0], pf: [[], []], energy: [[], []], off } : undefined;
const roster = (n: number) => [...Array(10).keys()].map((i) => man(n + i));
const sim = new HoopSim({ seed: 5, off: [], teams: [roster(0), roster(10)], mode: "game", quarter: 4, human: [true, false], arcade: {}, ...(part ? { start: part } : {}) } as Any);
const W = num("w", 844), H = num("h", 390), cv = document.getElementById("c") as HTMLCanvasElement;
const court = new Court3D(cv, kits[0], kits[1]) as Any; court.resize(W, H);
const was = JSON.stringify([sim.n, sim.ents.map((e) => [e.x, e.y, e.dir]), sim.ball]);
const o = new Opening<HoopSim, ShowCam>(true); o.begin(1 / 60, true, () => basketballShow(sim, part ? 720 : undefined));
if (q.get("top")) { court.view([0, 27, num("tz", 47) + 0.02], [0, 0, num("tz", 47)]); court.cam.fov = num("fov", 88); }
const every = num("every", 0.25), from = num("a", 0), to = num("b", 9), pics: [string, HTMLCanvasElement][] = [], near: Any = {}, jerks: string[] = [], ballAt: string[] = [], hits: string[] = [];
const JOIN = [["left hand", BI.handp], ["right hand", BI.handn], ["left foot", BI.footp], ["right foot", BI.footn], ["head", BI.head]] as const, past: THREE.Vector3[][][] = [];
const grab = (t: number) => { const c = document.createElement("canvas"); c.width = W; c.height = H; c.getContext("2d")!.drawImage(cv, 0, 0, W, H); pics.push([t.toFixed(2), c]); };
let f = 0, shot = -1, since = 0;
for (let p = o.next(1 / 60); p; p = o.next(1 / 60)) {
  if (p.cut) { shot++; since = 0; past.length = 0; }
  const cam = p.shot.cam(p.t)!; court.before(p.shot, kits, 1 / 60, cam, p.cut); for (const c of p.cues) court.cue(c.id, c.move, c);
  const t = f++ / 60; since++;
  const R = court.rigs as Any[], P = R.map((r) => r.root.position as THREE.Vector3);
  P.forEach((a, i) => P.forEach((b, j) => { if (j <= i) return; const d = Math.hypot(a.x - b.x, a.z - b.z); if (d < (near[shot]?.[0] ?? 99)) near[shot] = [+d.toFixed(2), i, j, +t.toFixed(2)]; }));
  R.forEach((r, i) => JOIN.forEach(([n, b], k) => { const h = ((past[i] ??= [])[k] ??= []); h.push(r.ath.bones[b].getWorldPosition(new THREE.Vector3()).sub(r.root.position)); if (h.length > 4) h.shift(); if (h.length < 4 || since < 6) return; const g = h[3]!.clone().sub(h[2]!).sub(h[2]!.clone().sub(h[1]!)).length() * 3600; if (g > 2200) jerks.push(`${t.toFixed(2)} man ${i} ${n} ${Math.round(g)} on ${r.ath.playing}`); }));
  if (cam.ball && p.shot.view.ents) R.forEach((r, i) => { if (i === 4 && p!.t > 0.5 && p!.t < 1.4) { const m = [0, 1].map((k) => r.ath.palm(k, new THREE.Vector3())).sort((a, b) => b.y - a.y)[0]!; hits.push(`${p!.t.toFixed(3)} ${r.ath.playing} u${r.ath.inMove.toFixed(2)} T${r.ath.one?.T} t${r.ath.one?.t.toFixed(2)} man ${i} hand ${m.x.toFixed(2)} ${m.y.toFixed(2)} ${(m.z - 47).toFixed(2)} | ball ${court.ball.position.x.toFixed(2)} ${court.ball.position.y.toFixed(2)} ${(court.ball.position.z - 47).toFixed(2)}`); } });
  if (cam.ball) { const b = court.ball.position as THREE.Vector3; const d = R.map((r, i) => [Math.min(...[0, 1].map((k) => r.ath.palm(k, new THREE.Vector3()).distanceTo(b))), i] as const).sort((x, y) => x[0] - y[0])[0]!; if (f % 3 === 0) ballAt.push(`${t.toFixed(2)} ${p.shot.view.ball.state} y${b.y.toFixed(1)} nearest palm ${d[0].toFixed(2)} ft (man ${d[1]}, ${R[d[1]].ath.playing})`); }
  if (t >= from - 1e-6 && t <= to && Math.floor((t - from) / every + 1e-6) !== Math.floor((t - from - 1 / 60) / every + 1e-6)) grab(t);
}
court.sceneOver();
if (q.get("follow")) for (let k = 0; k < num("follow", 0) * 60; k++) { sim.step(); court.events(sim, sim.events.splice(0)); court.frame(sim, kits, 1 / 60, 0); if (k % Math.round(every * 60) === 0) grab(f / 60 + k / 60); }
const last = basketballShow(sim, part ? 720 : undefined)[2]!; last.step(last.T); const gap = last.view.ents.map((e, i) => +Math.hypot(e.x - sim.ents[i]!.x, e.y - sim.ents[i]!.y).toFixed(1));
const cols = num("cols", 3), z = num("z", 1), c = document.createElement("canvas"), x = c.getContext("2d")!; c.width = cols * W * z; c.height = Math.ceil(pics.length / cols) * (H * z + 18); x.fillStyle = "#fff"; x.font = "14px monospace";
pics.forEach(([t, p], i) => { const X = (i % cols) * W * z, Y = Math.floor(i / cols) * (H * z + 18); x.fillText(`${t} s`, X + 4, Y + 13); x.drawImage(p, X, Y + 18, W * z, H * z); });
await fetch(`/shot?name=hoops2/${q.get("to") ?? "tip"}`, { method: "POST", body: await new Promise<Blob>((ok) => c.toBlob((b) => ok(b!))) });
const out = { seconds: +(f / 60).toFixed(2), landed: o.landed, untouched: was === JSON.stringify([sim.n, sim.ents.map((e) => [e.x, e.y, e.dir]), sim.ball]) || !!q.get("follow"), near, gap, jerks, hits, ballAt };
(window as Any).tip = out; document.getElementById("o")!.textContent = JSON.stringify(out, null, 1); document.title = "done";
