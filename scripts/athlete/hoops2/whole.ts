// Is whoever the thumb is on whole in the picture, his feet and his ring too? Every step of real games at a phone's size (844 x 390).
// whole.html?mode=park|game&seeds=1,2,3&min=3 -> window.whole: how often not, over which edge and by how much, and the worst places
import { arcadeReady, Court3D } from "@/components/rebuild/nba/gameday/court3d";
import { loadAthletes } from "@/components/rebuild/athlete/athlete";
import { loadHero } from "@/components/rebuild/athlete/hero";
import { makeRng } from "@/lib/games/rng";
import { ParkGame } from "@/lib/park/game/game";
import { PARK_TEAMS, testSquad } from "@/lib/park/game/teams";
import { ParkThumb } from "@/lib/park/game/thumbs";
import { WholeThumb } from "@/lib/rebuild/nba/play/bot";
import { HoopSim, toPlayer } from "@/lib/rebuild/nba/play/sim";
import * as THREE from "three";
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const q = new URLSearchParams(location.search), num = (k: string, d: number) => Number(q.get(k) ?? d);
localStorage.setItem("bb-arcade", "1");
await Promise.all([loadAthletes("nba"), arcadeReady(), loadHero(1), loadHero(2)]);
const data = await (await fetch("/rebuild-data/nba.v1.json")).json(), POS = ["PG", "SG", "SF", "PF", "C"];
const ros = (t: number) => data.players.filter((x: Any) => x.t === t && x.r !== "tw" && !x.out).sort((a: Any, b: Any) => b.mpg - a.mpg).slice(0, 10).sort((a: Any, b: Any) => POS.indexOf(a.p) - POS.indexOf(b.p)).map(toPlayer);
const W = 844, H = 390, kits = [{ c: "#8a1538", c2: "#f4f4f2", ab: "MOR", city: "Morrow", name: "Rams" }, { c: "#1d4f91", c2: "#f4f4f2", ab: "BAY", city: "Bay", name: "Pilots" }] as Any;

// (On defense the game keeps your man in another place: `ctrl[1]`.)
// (On its way round after the ball has changed hands: counted by itself.)
const turning = { low: 0, side: 0, top: 0 }; let round = 0, sharp = 0;
const defense = { steps: 0, cut: 0 }; let steps = 0, moved = 0, jump = 0; const out = { low: 0, side: 0, top: 0 }, worst = { low: [0, ""], side: [0, ""], top: [0, ""] } as Record<string, [number, string]>, v = new THREE.Vector3();
for (const seed of (q.get("seeds") ?? "1,2").split(",").map(Number)) {
  const park = q.get("mode") !== "game", g = park ? new ParkGame({ seed, squad: testSquad(), seats: [0], foe: PARK_TEAMS[(seed - 1) % PARK_TEAMS.length]!.id }) : null;
  const sim = (g ? g.sim : new HoopSim({ seed, off: [], teams: [ros(12), ros(7)], mode: "game", quarter: 6, human: [true, false], ease: 0.3, arcade: { flow: true, plays: true, stunts: true } } as Any)) as Any;
  const th = g ? new ParkThumb(g, makeRng(seed * 31 + 1), "good" as never, false) : new WholeThumb(sim, 0, makeRng(seed + 1), "ordinary", "ordinary"), cv = document.createElement("canvas"), court = new Court3D(cv, kits[0], kits[1]) as Any; court.resize(W, H);
  let seen = 0; const was = new THREE.Vector3(), way = new THREE.Vector3(), before = new THREE.Vector3();
  while (sim.n < num("min", 3) * 3600 && !(g ? g.over : sim.phase === "final")) {
    th.press(); g ? g.step() : sim.step(); const fresh = sim.events.slice(seen); seen = sim.events.length; court.events(sim, fresh); const me = g ? g.manOf(0) : sim.ents[sim.ctrl[sim.offTeam === 0 ? 0 : 1]] ?? sim.ents[0]; court.frame(sim, kits, 1 / 60, me?.i ?? -1, false);
    const t = court.turnAt ? turning : out; if (!me || sim.n < 200) { was.copy(court.cam.position); before.set(0, 0, 0); continue; }
    court.cam.updateMatrixWorld(); const r = court.rigs[me.i].root.position, back = Math.sign(court.cam.position.z - r.z) || 1, head = court.rigs[me.i].headAt(new THREE.Vector3());
    const at = (x: number, y: number, z: number) => { v.set(x, y, z).project(court.cam); return [((v.x + 1) / 2) * W, ((1 - v.y) / 2) * H] as [number, number]; };
    const feet = at(r.x, 0, r.z + 2.5 * back), [l, rt] = [at(r.x - 2.5, 0, r.z), at(r.x + 2.5, 0, r.z)], up = at(head.x, head.y + 1.1, head.z), over = { low: feet[1] - H, side: Math.max(-Math.min(l[0], rt[0]), Math.max(l[0], rt[0]) - W), top: -up[1] };
    if (me.side) (defense.steps++, (defense.cut += Object.values(over).some((n) => n > 0) ? 1 : 0));
    if (court.turnAt) round++; else steps++; for (const k of ["low", "side", "top"] as const) if (over[k] > 0) { t[k]++; if (t === out && over[k] > worst[k]![0]) worst[k] = [Math.round(over[k]), `${seed}:${sim.n} ${sim.phase} ${me.side ? "defense" : "attack"} at ${me.x.toFixed(0)},${me.y.toFixed(0)}`]; }
    way.copy(court.cam.position).sub(was);
    if (court.turnAt) { if (before.lengthSq()) sharp = Math.max(sharp, way.distanceTo(before)); before.copy(way); was.copy(court.cam.position); continue; } moved += way.length(); if (before.lengthSq()) jump = Math.max(jump, way.distanceTo(before)); before.copy(way); was.copy(court.cam.position);
    if (sim.n % 600 === 0) await new Promise((ok) => setTimeout(ok));
  }
  court.dispose?.();
}
(window as Any).whole = { steps, defense, percent: Object.fromEntries(Object.entries(out).map(([k, n]) => [k, +((100 * n) / steps).toFixed(1)])), worst, turning: { steps: round, sharpest: +sharp.toFixed(3), percent: Object.fromEntries(Object.entries(turning).map(([k, n]) => [k, +((100 * n) / Math.max(1, round)).toFixed(1)])) }, camera: { feetASecond: +((moved * 60) / steps).toFixed(2), sharpest: +jump.toFixed(3) } };
document.title = "done";
