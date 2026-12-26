// Park basketball's passes: which ones are really on the screen over whole games, and a strip of the first of each of `&want=p_behind;p_nolook`.
// park-look.html?seeds=1,2,3&want=p_behind;p_nolook&g=1&to=park&cam=12,6,9 -> window.park, and ../source/shots/hoops2/<to>.png
import { arcadeReady, Court3D } from "@/components/rebuild/nba/gameday/court3d";
import { loadAthletes } from "@/components/rebuild/athlete/athlete";
import { loadHero } from "@/components/rebuild/athlete/hero";
import { want } from "@/components/rebuild/athlete/packs";
import { PACKS } from "@/components/rebuild/athlete/packs/index";
import { makeRng } from "@/lib/games/rng";
import { ParkGame } from "@/lib/park/game/game";
import { PARK_TEAMS, testSquad } from "@/lib/park/game/teams";
import { ParkThumb } from "@/lib/park/game/thumbs";
import * as THREE from "three";
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const q = new URLSearchParams(location.search), num = (k: string, d: number) => Number(q.get(k) ?? d);
localStorage.setItem("bb-arcade", "1");
await Promise.all([loadAthletes("nba"), arcadeReady(), loadHero(1), loadHero(2), ...(Object.keys(PACKS) as (keyof typeof PACKS)[]).filter((p) => p.startsWith("nba-")).map((p) => want(p))]);
const cv = document.createElement("canvas"); document.body.append(cv);
const wanted = (q.get("want") ?? "").split(";").filter(Boolean), rows: { id: string; t: string; pics: HTMLCanvasElement[] }[] = [], by: Record<string, number> = {}, takes: Record<string, number> = {}, eye = new THREE.PerspectiveCamera(42, 1, 0.5, 400), cam = (q.get("cam") ?? "12,6,9").split(",").map(Number);
const strips: { at: string; by: number; n: number; touch: number; got: number; shown: boolean }[] = [];
// (Of the throws at the floor, how many really touch it.)
let floor = [0, 0], low = true;
let passes = 0, moments = { fast: 0, lane: 0, press: 0 };
for (const seed of (q.get("seeds") ?? "1").split(",").map(Number)) {
  const g = new ParkGame({ seed, squad: testSquad(), seats: [0], foe: PARK_TEAMS[(seed - 1) % PARK_TEAMS.length]!.id }), th = new ParkThumb(g, makeRng(seed * 31 + 1), "good" as never, false), sim = g.sim as Any;
  const kits = [{ c: "#8a1538", c2: "#f4f4f2", ab: "MOR", city: "Morrow", name: "Rams" }, { c: "#1d4f91", c2: "#f4f4f2", ab: "BAY", city: "Bay", name: "Pilots" }] as Any, court = new Court3D(cv, kits[0], kits[1]) as Any; court.resize(640, 320);
  const on: unknown[] = []; let twice = 0; const lastOf: Record<number, string> = {};
  let seen = 0; const past: { n: number; c: HTMLCanvasElement }[] = [], later: { n: number; id: string; at: number }[] = [];
  while (!g.over && sim.n < 40 * 3600) {
    th.press(); g.step(); const fresh = sim.events.slice(seen); seen = sim.events.length; court.events(sim, fresh);
    const open = wanted.some((w) => rows.filter((r) => r.id === w).length + later.filter((l) => l.id === w).length < num("g", 1)) || later.length > 0, draw = open && sim.n % 3 === 0;
    court.frame(sim, kits, 1 / 60, -1, draw);
    for (const e of fresh) if (e.k === "pass") {
      const r = court.rigs[e.e], id = (r.ath.playing ?? "none") as string; passes++; if (/^p_bounce/.test(id)) { floor = [floor[0] + 1, floor[1]]; low = false; } else low = true; by[id] = (by[id] ?? 0) + 1; if (r.moment?.fast) moments.fast++; if (r.moment?.lane >= 2) moments.lane++; if (r.moment?.press < 4) moments.press++;
      if (wanted.includes(id) && rows.filter((x) => x.id === id).length + later.filter((x) => x.id === id).length < num("g", 1)) later.push({ n: sim.n + 27, id, at: sim.n });
    }
    // (&want=strip: the ball taken out of a dribble. How near the hand that did it came, and how near it is when the ball comes up to it.)
    for (const e of fresh) if (e.k === "steal" && e.how === "strip") {
      strips.push({ at: `${seed}:${sim.n}`, by: e.by, n: sim.n, touch: 9, got: 9, shown: !!court.away });
      if (wanted.includes("strip") && rows.filter((x) => x.id === "strip").length + later.filter((x) => x.id === "strip").length < num("g", 1)) later.push({ n: sim.n + 27, id: "strip", at: sim.n });
    }
    for (const s of strips) { const t = sim.n - s.n; if (t < 0 || t > 26 || !s.at.startsWith(`${seed}:`)) continue; const p = Math.min(...[0, 1].map((h) => court.rigs[s.by].palmAt(h, new THREE.Vector3()).distanceTo(court.ball.position))); if (t <= 7) s.touch = Math.min(s.touch, p); if (t >= 14) s.got = Math.min(s.got, p); }
    // (Every catch that is begun; and how often one man does the same one twice running.)
    for (let i = 0; i < sim.ents.length; i++) {
      const one = court.rigs[i].ath.one, id = (court.rigs[i].ath.playing ?? "") as string; if (one === on[i]) continue; on[i] = one; if (!/^(c_|catch)/.test(id)) continue;
      takes[id] = (takes[id] ?? 0) + 1; if (lastOf[i] === id) twice++; lastOf[i] = id;
      if (wanted.includes(id) && rows.filter((x) => x.id === id).length + later.filter((x) => x.id === id).length < num("g", 1)) later.push({ n: sim.n + 27, id, at: sim.n });
    }
    takes.twice = (takes.twice ?? 0) + twice; twice = 0;
    if (!low && sim.ball.state === "pass" && court.ball.position.y < 0.7) { low = true; floor = [floor[0]!, floor[1]! + 1]; }
    if (draw) {
      const B = court.ball.position, up = B.z > 0 ? -1 : 1; eye.position.set(B.x + cam[0]!, cam[1]!, B.z + cam[2]! * up); eye.lookAt(B.x, 4, B.z); eye.updateMatrixWorld(); court.renderer.render(court.scene, eye);
      const c = Object.assign(document.createElement("canvas"), { width: 190, height: 190 }), x = c.getContext("2d")!, H = cv.height; x.drawImage(cv, (cv.width - H) / 2, 0, H, H, 0, 0, 190, 190); x.fillStyle = "#fff"; x.font = "11px sans-serif"; x.fillText(`${sim.n} ${sim.ball.state}`, 3, 11); past.push({ n: sim.n, c }); if (past.length > 16) past.shift();
    }
    for (let k = later.length - 1; k >= 0; k--) if (sim.n >= later[k]!.n) { const l = later.splice(k, 1)[0]!; rows.push({ id: l.id, t: `${l.id}  ${seed}:${l.at}`, pics: past.filter((p) => p.n >= l.at - 9).map((p) => p.c) }); }
    if (sim.n % 600 === 0) await new Promise((r) => setTimeout(r));
  }
}
if (rows.length && q.get("to")) {
  const W = Math.max(...rows.map((r) => r.pics.length)), sheet = Object.assign(document.createElement("canvas"), { width: W * 190, height: rows.length * 204 }), x = sheet.getContext("2d")!; x.fillStyle = "#000"; x.fillRect(0, 0, sheet.width, sheet.height); x.fillStyle = "#fff"; x.font = "12px sans-serif";
  rows.forEach((r, k) => { x.fillText(r.t, 4, k * 204 + 11); r.pics.forEach((p, i) => x.drawImage(p, i * 190, k * 204 + 14)); });
  await fetch(`/shot?name=hoops2/${q.get("to")}`, { method: "POST", body: await new Promise<Blob>((r) => sheet.toBlob((b) => r(b!), "image/png")) });
}
(window as Any).park = { floor: `${floor[1]} of ${floor[0]} throws at the floor touch it`, strips: strips.map((s) => `${s.at} ${s.shown ? "hand" : "as before"} ${s.touch.toFixed(1)} ${s.got.toFixed(1)}`), passes, moments, takes: Object.fromEntries(Object.entries(takes).sort((a, b) => b[1] - a[1])), by: Object.fromEntries(Object.entries(by).sort((a, b) => b[1] - a[1])), rows: rows.map((r) => r.t) };
document.title = "done";
