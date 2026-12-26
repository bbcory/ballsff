import { arcadeReady, Court3D } from "@/components/rebuild/nba/gameday/court3d";
import { BI, loadAthletes } from "@/components/rebuild/athlete/athlete";
import { loadHero } from "@/components/rebuild/athlete/hero";
import { want } from "@/components/rebuild/athlete/packs";
import { PACKS } from "@/components/rebuild/athlete/packs/index";
import { makeRng } from "@/lib/games/rng";
import { WholeThumb } from "@/lib/rebuild/nba/play/bot";
import { HoopSim, toPlayer } from "@/lib/rebuild/nba/play/sim";
import * as THREE from "three";
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const q = new URLSearchParams(location.search), num = (k: string, d: number) => Number(q.get(k) ?? d);
localStorage.setItem("bb-arcade", "1");
await Promise.all([loadAthletes("nba"), arcadeReady(), loadHero(1), loadHero(2), ...(Object.keys(PACKS) as (keyof typeof PACKS)[]).filter((p) => p.startsWith("nba-")).map((p) => want(p))]);
const POS = ["PG", "SG", "SF", "PF", "C"], data = await (await fetch("/rebuild-data/nba.v1.json")).json();
const ros = (t: number) => data.players.filter((x: Any) => x.t === t && x.r !== "tw" && !x.out).sort((a: Any, b: Any) => b.mpg - a.mpg).slice(0, 10).sort((a: Any, b: Any) => POS.indexOf(a.p) - POS.indexOf(b.p)).map(toPlayer);
const kit = (t: number) => ({ c: data.teams[t].c, c2: data.teams[t].c2, ab: data.teams[t].ab, city: "Home", name: data.teams[t].ab });
// One moment of a non-stop game, from close by: moment.html?seed=2&at=1799&men=1,5&before=20&after=70&to=<name>. Plays the game as honest.html does
// (&mode=game&flow=1) up to there and films those men, a picture every &gap=9 steps; under each, what the first and the second are playing.
const cv = document.createElement("canvas"); document.body.append(cv);
let at = num("at", 1799), men = (q.get("men") ?? "1,5").split(",").map(Number); const B4 = num("before", 20), AF = num("after", 70), GAP = num("gap", 9), seed0 = num("seed", 2);
const kits = [kit(12), kit(7)] as Any, court = new Court3D(cv, kits[0], kits[1]) as Any; court.resize(844, 390);
const thumb = (q.get("thumb") ?? "ordinary") as Any, us = ros(12) as Any[]; if (q.get("hnd")) for (const p of us) p.a = { ...p.a, hnd: num("hnd", 0) }; // &thumb=sharp&hnd=92: a better player
const play = (seed: number) => { const sim = new HoopSim({ seed, off: [], teams: [us, ros(7)], mode: "game", quarter: 6, human: [true, false], ease: 0.3, arcade: { flow: true, plays: true, stunts: true } } as Any) as Any; return { sim, t: new WholeThumb(sim, 0, makeRng(seed + 1), thumb, thumb) }; };
// (&find=1: looks by itself, from &seed on, for the first man one of the home five puts on the floor, and films that. In this very browser: another engine plays another game.)
let seed = seed0;
if (q.get("find")) for (let hit: Any = null; !hit && seed < seed0 + 12; ) { const { sim, t } = play(seed); let n = 0; while (sim.phase !== "final" && sim.n < 40000 && !hit) { t.press(); sim.step(); for (; n < sim.events.length; n++) { const e = sim.events[n]; if (e.k === "down" && e.how === "ankles" && e.by < 5 && e.n > num("from", 0)) hit = e; } if (sim.n % 2000 === 0) { document.title = `looking ${seed} ${sim.n}`; await new Promise((ok) => setTimeout(ok)); } } if (hit) [at, men] = [hit.n, [hit.by, hit.e]]; else seed++; }
const { sim, t } = play(seed);
const eye = new THREE.PerspectiveCamera(40, 1, 0.5, 400), pics: { c: HTMLCanvasElement; a: string; b: string }[] = [], said: string[] = [], low: string[] = [];
let seen = 0;
while (sim.n < at + AF && sim.phase !== "final") {
  t.press(); sim.step(); const fresh = sim.events.slice(seen); seen = sim.events.length; court.events(sim, fresh);
  const k = sim.n - at, draw = k >= -B4 && (k + B4) % GAP === 0;
  if (Math.abs(k) < 40) for (const e of fresh) if (/^(move|down|beat|switch)$/.test(e.k)) said.push(`${e.n - at}: ${JSON.stringify(e)}`);
  court.frame(sim, kits, 1 / 60, -1, draw);
  if (draw) {
    const [a, b] = men.map((i) => court.rigs[i]) as [Any, Any], m = b.root.position.clone(), up = m.z > 0 ? -1 : 1;
    eye.position.set(m.x + num("dx", 5), num("up", 9), m.z + num("back", 17) * up); eye.lookAt(m.x, 3, m.z); eye.updateMatrixWorld(); court.renderer.render(court.scene, eye);
    const c = Object.assign(document.createElement("canvas"), { width: 220, height: 220 }), H = cv.height; c.getContext("2d")!.drawImage(cv, (cv.width - H) / 2, 0, H, H, 0, 0, 220, 220);
    pics.push({ c, a: `${k} ${a.ath?.playing ?? "-"}`, b: `${b.ath?.playing ?? "-"} stun ${sim.ents[men[1]!].stun}` });
    // (How high the lowest of him is, and which part: a man on the floor touches it.)
    const l = (b.ath.bones as Any[]).map((x, i) => [x.getWorldPosition(new THREE.Vector3()).y, i] as [number, number]).sort((p, q) => p[0] - q[0]), nm = Object.keys(BI);
    low.push(`${k}: ${l.slice(0, 3).map(([y, i]) => `${nm[i]} ${y.toFixed(2)}`).join(", ")}, root ${b.root.position.y.toFixed(2)}, z ${sim.ents[men[1]!].z.toFixed(2)}`);
  }
  if (sim.n % 600 === 0) { document.title = `${sim.n}`; await new Promise((ok) => setTimeout(ok)); }
}
const sheet = Object.assign(document.createElement("canvas"), { width: Math.min(6, pics.length) * 220, height: Math.ceil(pics.length / 6) * 220 }), g = sheet.getContext("2d")!; g.font = "12px sans-serif";
pics.forEach((p, i) => { const [x, y] = [(i % 6) * 220, Math.floor(i / 6) * 220]; g.drawImage(p.c, x, y); g.fillStyle = "#fff"; g.fillText(p.a, x + 4, y + 13); g.fillText(p.b, x + 4, y + 214); });
if (q.get("to")) await fetch(`/shot?name=critic/${q.get("to")}`, { method: "POST", body: await new Promise<Blob>((ok) => sheet.toBlob((b) => ok(b!), "image/png")) });
(window as Any).moment = { seed, at, men, said, low, pics: pics.length }; document.title = "done";
