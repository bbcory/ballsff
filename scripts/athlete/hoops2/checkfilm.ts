// The Park, from a basket until the ball is live again, as a phone shows it (844 by 390, the game's own camera), 30 pictures a second of real time:
// hoops2/checkfilm.html?n=5&seed=5&save=film/ck[&one=4: the Cage against that man][&tap=0.3: he taps so long after the exchange begins; -1: on the way up there][&full=1 with sheet: the whole screen][&sheet=1: one sheet of every fourth picture, cut out round the two of them]
import * as THREE from "three";
import { arcadeReady, Court3D } from "@/components/rebuild/nba/gameday/court3d";
import { BI, loadAthletes } from "@/components/rebuild/athlete/athlete";
import { loadHero } from "@/components/rebuild/athlete/hero";
import { want } from "@/components/rebuild/athlete/packs";
import { PACKS } from "@/components/rebuild/athlete/packs/index";
import { setParkCourt } from "@/lib/park/court";
import { ParkGame } from "@/lib/park/game/game";
import { oneMan, oneSetup } from "@/lib/park/game/one";
import { PARK_TEAMS } from "@/lib/park/game/teams";
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
localStorage.setItem("bb-arcade", "1");
const q = new URLSearchParams(location.search), num = (k: string, d: number) => Number(q.get(k) ?? d), save = q.get("save") ?? "film/ck", ONE = num("one", 0), SHEET = q.has("sheet"), Z = num("zoom", 1); /* (&zoom=2: bigger, eight in a row) */
setParkCourt("cage", false, { name: "Night Watch", ab: "NW", c: "#1d4f91", c2: "#f4f4f2" });
await Promise.all([loadAthletes("nba"), arcadeReady(), loadHero(1), loadHero(2), ...(Object.keys(PACKS) as (keyof typeof PACKS)[]).filter((p) => p.startsWith("nba-")).map((p) => want(p))]);
const [a, b] = [PARK_TEAMS[1]!, PARK_TEAMS[3]!], W = 844, H = 390, kits = [{ c: "#1d4ed8", c2: "#f8fafc", ab: "YOU", city: "Home", name: "You" }, { c: "#f4f4f2", c2: "#b01e3c", ab: "HIM", city: "Away", name: "Him" }] as Any;
const cv = document.createElement("canvas"), court = new Court3D(cv, kits[0], kits[1]) as Any; court.resize(W, H, Z);
const game = ONE ? new ParkGame(oneSetup({ ...oneMan(4).player, id: "me" }, ONE, num("seed", 5))) : new ParkGame({ seed: num("seed", 5), squad: a.players, seats: [], foe: b.id } as Any), sim = game.sim as Any; let seen = 0, shot = 0, made = 0, on = false, live = 0, n0 = 0, tapped = false;
if (q.has("kind")) { const kinds = q.get("kind")!.split(","); let nth = 0; const S9 = await import("@/components/rebuild/nba/gameday/street"); void S9; Object.defineProperty(court, "wants", { get: () => kinds[nth++ % kinds.length] }); }
const N = num("n", 5), FULL = q.has("full"), C = FULL ? ([563, 260] as const) : ([230 * (Z > 1 ? 1.6 : 1), 190 * (Z > 1 ? 1.6 : 1)] as const), COLS = FULL ? 4 : Z > 1 ? 8 : 12, ROWS = Z > 1 ? 3 : 2, sheet = Object.assign(document.createElement("canvas"), { width: C[0] * COLS, height: C[1] * (N - num("skip", 0)) * ROWS }), x = sheet.getContext("2d")!; x.font = "12px sans-serif"; let cell = 0;
const say: string[] = [], toes = new Map<number, THREE.Vector3>(), ball = { was: null as THREE.Vector3 | null, most: 0, off: 0 }; let slide = [0, 0], who: Record<number, [number, number, number, string]> = {};
for (let k = 0; k < 60 * 400 && !game.over; k++) {
  if (ONE && sim.handler()?.team === 0 && !sim.park.check) game.stick(0, 0, 0.6); game.step(); const fresh = sim.events.slice(seen); seen = sim.events.length; court.events(sim, fresh);
  for (const ev of fresh) { if (ev.k === "make" && sim.n > 60 && made < N && !on) (on = true), (n0 = sim.n), (live = 0), (tapped = false), (cell = 0), made++, say.push(`basket ${made}`), (ball.most = ball.off = 0), (slide = [0, 0]), (who = {}), toes.clear(); if (on && ev.k === "check") say.push(`exchange at ${((sim.n - n0) / 60).toFixed(2)} for ${(ev.T / 60).toFixed(2)}`); }
  const c = sim.park.check; if (on && c && q.has("tap") && !tapped && (num("tap", 0.3) < 0 ? c.given < 0 && c.t >= 25 : c.given >= 0 && c.t - c.given >= num("tap", 0.3) * 60)) (tapped = true), (c.skip = true), (c.tapped ??= c.t), say.push("tap");
  if (on && !c && sim.phase === "live" && !live && sim.n - n0 > 30) (live = sim.n), say.push(`live at ${((sim.n - n0) / 60).toFixed(2)}`);
  const t = (sim.n - n0) / 60, take = on && (SHEET ? (sim.n - n0) % num("step", 8) === 0 && (!q.has("late") || (c && c.given >= 0) || live > 0) && cell < COLS * ROWS && made > num("skip", 0) : sim.n % 2 === 0), me = sim.ents.find((e: Any) => e.team === 0 && e.i === sim.handler()?.i) ?? sim.ents[0]; court.frame(sim, kits, 1 / 60, me.i, take || k < 3);
  if (on) {
    const p = court.ball.position.clone() as THREE.Vector3; if (ball.was && c && c.given >= 0) ball.most = Math.max(ball.most, p.distanceTo(ball.was)); ball.was = p;
    sim.ents.forEach((_: Any, i: number) => { const r = court.rigs[i]; if (r?.ath) [BI.toep, BI.toen].forEach((bn, h) => { const w = r.ath.bones[bn].getWorldPosition(new THREE.Vector3()) as THREE.Vector3, o = toes.get(i * 2 + h); toes.set(i * 2 + h, w); if (o && w.y < 0.022 * r.H && o.y < 0.022 * r.H) (slide[0]! += Math.hypot(w.x - o.x, w.z - o.z) * 60), slide[1]!++; if (o && w.y < 0.022 * r.H && o.y < 0.022 * r.H) { const v = Math.hypot(w.x - o.x, w.z - o.z) * 60, z = (who[i] ??= [0, 0, 0, ""]); z[0] += v; z[1]++; if (v > z[2]) (z[2] = v), (z[3] = `${((sim.n - n0) / 60).toFixed(2)} v ${Math.hypot(sim.ents[i].vx, sim.ents[i].vy).toFixed(0)} aside ${Math.hypot(r.aside.x, r.aside.z).toFixed(1)} ${r.walks || ""} at ${sim.ents[i].x.toFixed(0)},${sim.ents[i].y.toFixed(0)}`); } }); });
  }
  if (take && !SHEET && made > num("skip", 0)) await fetch(`/shot?name=film/${String(shot++).padStart(4, "0")}`, { method: "POST", body: await new Promise<Blob>((ok) => cv.toBlob((o) => ok(o!))) });
  if (take && SHEET) { const h = sim.handler() ?? me, d = sim.ents[h.man] ?? h, v = new THREE.Vector3().copy(court.rigs[h.i].root.position).add(court.rigs[d.i].root.position).multiplyScalar(0.5).setY(3.2).project(court.cam), px = ((v.x + 1) / 2) * W, py = ((1 - v.y) / 2) * H, r = (made - 1 - num("skip", 0)) * ROWS + Math.floor(cell / COLS), cl = cell % COLS; if (FULL) x.drawImage(cv, cl * C[0], r * C[1], C[0], C[1]); else x.drawImage(cv, Math.max(0, Math.min(W - C[0] / Z, px - C[0] / Z / 2)) * (cv.width / W), Math.max(0, Math.min(H - C[1] / Z, py - C[1] / Z / 2)) * (cv.height / H), (C[0] / Z) * (cv.width / W), (C[1] / Z) * (cv.height / H), cl * C[0], r * C[1], C[0], C[1]); x.fillStyle = "#fff"; x.fillText(`${t.toFixed(2)}${c ? (c.given >= 0 ? " exchange" : " walk") : live ? " LIVE" : ""} ${court.rigs[h.i].ath?.playing ?? ""}`, cl * C[0] + 4, r * C[1] + 13); cell++; }
  if (on && live && sim.n - live > num("after", 0.5) * 60) { on = false; say.push(`ball at most ${ball.most.toFixed(2)} ft in a picture, feet slide ${(slide[0]! / Math.max(1, slide[1]!)).toFixed(2)}${q.has("who") ? ` (${Object.entries(who).map(([i, z]) => `${i}${i === String(sim.handler()?.i) ? "*" : ""}: ${(z[0] / z[1]).toFixed(1)}, most ${z[2].toFixed(0)} at ${z[3]}`).join("; ")})` : ""}`); if (q.has("who")) console.log(`done says: basket ${made} ${say.at(-1)!.slice(-560)}`), say.pop(); if (made >= N) break; }
  if (on && sim.n - n0 > 60 * 7) on = false;
}
console.log(`done says: ${say.join(", ")}`); if (SHEET) await fetch(`/shot?name=${save}`, { method: "POST", body: await new Promise<Blob>((ok) => sheet.toBlob((o) => ok(o!))) }); document.title = "done";
