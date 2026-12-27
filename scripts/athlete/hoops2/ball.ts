// One on one at the Cage, picture by picture: does the ball leave the hand that has it, go into a body, or jump? ball.html?men=1,3,5&poss=2 -> window.ball
// (possessions a man; each fault once, where it is worst: man/seed:step.) &look=3/5:812;1/5:90&to=x films those from near, two rows each: game's camera, near.
import { arcadeReady, Court3D } from "@/components/rebuild/nba/gameday/court3d";
import { BI, loadAthletes } from "@/components/rebuild/athlete/athlete";
import { loadHero } from "@/components/rebuild/athlete/hero";
import { want } from "@/components/rebuild/athlete/packs";
import { PACKS } from "@/components/rebuild/athlete/packs/index";
import { makeRng } from "@/lib/games/rng";
import { setParkCourt } from "@/lib/park/court";
import { ParkGame } from "@/lib/park/game/game";
import { oneMan, oneSetup } from "@/lib/park/game/one";
import { ParkThumb } from "@/lib/park/game/thumbs";
import * as THREE from "three";
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const q = new URLSearchParams(location.search), num = (k: string, d: number) => Number(q.get(k) ?? d), V = () => new THREE.Vector3();
localStorage.setItem("bb-arcade", "1"); setParkCourt("cage", false);
await Promise.all([loadAthletes("nba"), arcadeReady(), loadHero(1), loadHero(2), ...(Object.keys(PACKS) as (keyof typeof PACKS)[]).filter((p) => p.startsWith("nba-")).map((p) => want(p))]);
const kits = [{ c: "#1d4ed8", c2: "#f8fafc", ab: "YOU", city: "Home", name: "You" }, { c: "#8a1538", c2: "#f4f4f2", ab: "HIM", city: "Away", name: "Him" }] as Any;
let cv = document.createElement("canvas"); const fresh_ = () => { cv = document.createElement("canvas"); return cv; };
// What a body is made of, in parts of his height: from bone to bone, and how thick.
const PARTS: [string, keyof typeof BI, keyof typeof BI, number][] = [["belly", "hips", "chest", 0.085], ["chest", "chest", "neck", 0.095], ["head", "head", "head", 0.085], ["thigh", "thighp", "shinp", 0.05], ["thigh", "thighn", "shinn", 0.05], ["shin", "shinp", "footp", 0.035], ["shin", "shinn", "footn", 0.035], ["arm", "armp", "forep", 0.03], ["arm", "armn", "foren", 0.03]];
const BALL = 0.39, faults: { what: string; at: string; bad: number; long: number; say: string }[] = [], look = (q.get("look") ?? "").split(";").filter(Boolean), rows: { t: string; pics: HTMLCanvasElement[][] }[] = [];
const eye = new THREE.PerspectiveCamera(36, 1, 0.5, 400), GAP = num("gap", 2), B4 = num("b4", 14), AF = num("af", 14); let total = 0, steps = 0, held = 0, tops = 0; const say: string[] = [];
for (const man of (q.get("men") ?? "1,2,3,4,5").split(",").map(Number)) {
  const seed0 = num("seed", 5); let seed = seed0, n0 = 0; const me = { ...oneMan(4).player, id: "me" };
  let g = new ParkGame(oneSetup(me, man, seed)), th = new ParkThumb(g, makeRng(seed * 31 + 1), "good" as never, false), sim = g.sim as Any, court = new Court3D(fresh_(), kits[0], kits[1]) as Any; court.resize(844, 390);
  let seen = 0, poss = 0, by = -1, was: Any = null, was2: Any = null, high = 0; const open: Record<string, Any> = {}, past: { n: number; c: HTMLCanvasElement[] }[] = [];
  // (A fault goes on for some pictures: said once, at its worst.)
  const fault = (what: string, bad: number, more: string) => { const f = open[what]; if (f && sim.n - f.last <= 3) { f.last = sim.n; f.long++; if (bad > f.bad) Object.assign(f, { bad, say: more, at: `${man}/${seed}:${sim.n}` }); } else { const x = { what, at: `${man}/${seed}:${sim.n}`, bad, long: 1, say: more, last: sim.n }; open[what] = x; faults.push(x); } };
  while (poss < num("poss", 2) + 1 && n0 < num("max", 20000)) {
    if (g.over) { g = new ParkGame(oneSetup(me, man, ++seed)); th = new ParkThumb(g, makeRng(seed * 31 + 1), "good" as never, false); sim = g.sim; seen = 0; was = was2 = null; court.dispose?.(); court = new Court3D(fresh_(), kits[0], kits[1]); court.resize(844, 390); }
    th.press(); g.step(); n0++; const fresh = sim.events.slice(seen); seen = sim.events.length; court.events(sim, fresh);
    const mine = look.filter((l) => l.startsWith(`${man}/${seed}:`)).map((l) => +l.split(":")[1]!), near = mine.find((n) => sim.n >= n - B4 && sim.n <= n + AF), draw = near !== undefined && (sim.n - near) % GAP === 0;
    court.frame(sim, kits, 1 / 60, g.manOf(0)?.i ?? -1, draw);
    const B = court.ball.position.clone() as THREE.Vector3, b = sim.ball, live = sim.phase === "live", H = b.state === "held" && !court.away ? b.holder : -1;
    if (draw) {
      const shot = () => { const c = Object.assign(document.createElement("canvas"), { width: 200, height: 200 }), h = cv.height; return [c, c.getContext("2d")!, h] as const; };
      const [c1, x1, h1] = shot(), p = B.clone().project(court.cam), s = h1 * 0.36, px = ((p.x + 1) / 2) * cv.width - s / 2, py = ((1 - p.y) / 2) * h1 - s / 2; x1.drawImage(cv, px, Math.max(0, Math.min(h1 - s, py)), s, s, 0, 0, 200, 200); x1.fillStyle = "#fff"; x1.font = "11px sans-serif"; x1.fillText(`${sim.n} ${b.state}`, 3, 11);
      const up = Math.sign(court.cam.position.z - B.z) || 1, [cx, cy, cz] = (q.get("cam") ?? "4,5,11").split(",").map(Number) as [number, number, number]; eye.position.set(B.x + cx, cy, B.z + cz * up); eye.lookAt(B.x, 3.2, B.z); eye.updateMatrixWorld(); const keep = court.cam; court.renderer.render(court.scene, eye); void keep;
      const [c2, x2, h2] = shot(); x2.drawImage(cv, 0, 0, cv.width, h2, 0, 0, 200, 200); x2.fillStyle = "#fff"; x2.font = "11px sans-serif"; x2.fillText(`${H >= 0 ? court.rigs[H].ath.playing ?? court.rigs[H].handle?.[1] ?? "" : ""}`, 3, 11); past.push({ n: sim.n, c: [c1, c2] });
    }
    for (const n of mine) if (sim.n === n + AF + 1) rows.push({ t: `${man}/${seed}:${n}`, pics: past.filter((p) => p.n >= n - B4 && p.n <= n + AF).map((p) => p.c) });
    if (live && H >= 0 && sim.ents[H].team !== by) { by = sim.ents[H].team; poss++; if (poss <= num("poss", 2)) say.push(`${man}/${seed}:${sim.n} ${by ? "he" : "you"}`); }
    if (fresh.some((e: Any) => e.k === "make")) by = -1;
    if (poss > num("poss", 2)) break;
    const now = { n: sim.n, B, H, state: b.state, live, palms: H >= 0 ? [court.rigs[H].ath.palm(0, V()), court.rigs[H].ath.palm(1, V())] : null };
    const quiet = !live || g.checking || court.snap || !was || !was.live || was.n !== sim.n - 1;
    if (!quiet) {
      steps++; const v = B.clone().sub(was.B), d = v.length(), doing = H >= 0 ? `${court.rigs[H].ath.playing ?? court.rigs[H].handle?.[1] ?? "-"}` : b.state;
      // ── it jumps: further in one picture than a ball can, or off somewhere else at once with neither floor, hand nor rim near ──
      if (d > 1.3) fault("jumps", d, `${d.toFixed(1)} ft, ${was.state}>${b.state} ${doing}`);
      if (was2 && was.n - was2.n === 1) {
        const turn = v.clone().sub(was.B.clone().sub(was2.B)).length(), hand = Math.min(...court.rigs.flatMap((r: Any) => [0, 1].map((k) => r.ath.palm(k, V()).distanceTo(B))));
        if (turn > 0.42 && d <= 1.3 && B.y > 0.75 && was.B.y > 0.75 && B.y < 8.5 && hand > 1) fault("turns in the air", turn, `${turn.toFixed(2)} ft, nearest hand ${hand.toFixed(1)}, ${was.state}>${b.state} ${doing}`);
      }
      // ── it leaves the hand: at the top of a dribble no palm on it; or carried, and in no hand ──
      if (H >= 0) {
        held++; const gap = Math.min(...now.palms!.map((p) => p.distanceTo(B))) - BALL, up = B.y - was.B.y, up0 = was2 ? was.B.y - was2.B.y : 0;
        const g0 = was.palms && was.H === H ? Math.min(...was.palms.map((p: THREE.Vector3) => p.distanceTo(was.B))) - BALL : 0;
        if (was.H === H && up <= 0 && up0 > 0.01 && was.B.y > 1.4) { tops++; if (g0 > 0.35) fault("top of the dribble in no hand", g0, `${g0.toFixed(2)} ft off, ${was.B.y.toFixed(1)} up, ${doing}`); }
        if (court.rigs[H].ath.holding() && gap > 0.6) fault("held in no hand", gap, `${gap.toFixed(2)} ft off, ${doing}`);
      }
      if (was.H >= 0 && H < 0 && was.palms) { const g0 = Math.min(...[0, 1].map((k) => court.rigs[was.H].ath.palm(k, V()).distanceTo(B)), ...was.palms.map((p: THREE.Vector3) => p.distanceTo(was.B))) - BALL; if (g0 > 0.6) fault("leaves from no hand", g0, `${g0.toFixed(2)} ft, ${b.state}`); }
      if (H >= 0 && was.H !== H && was.state !== "held") { const g0 = Math.min(...now.palms!.map((p) => p.distanceTo(B))) - BALL; if (g0 > 0.6) fault("his before a hand has it", g0, `${g0.toFixed(2)} ft, ${was.state}, ${doing}`); }
      // ── it is inside a body ──
      court.rigs.forEach((r: Any, i: number) => { if (!sim.ents[i]) return; for (const [name, a, c, w] of PARTS) { const A = r.ath.bones[BI[a]].getWorldPosition(V()), C = r.ath.bones[BI[c]].getWorldPosition(V()); if (name === "head") { A.y += 0.075 * r.H; C.copy(A); } const l = C.clone().sub(A), t = l.lengthSq() ? Math.max(0, Math.min(1, B.clone().sub(A).dot(l) / l.lengthSq())) : 0, deep = w * r.H + BALL - B.distanceTo(A.addScaledVector(l, t)); const whose = i === H ? "his own" : H >= 0 ? "the other man's" : "a"; if (deep > (name === "arm" ? 0.45 : 0.38)) fault(`in ${whose} ${name}`, deep, `${deep.toFixed(2)} ft deep, ${doing}`); } });
    }
    was2 = was; was = now; if (n0 % 300 === 0) { document.title = `${man} ${poss}`; await new Promise((r) => setTimeout(r)); } void high;
  }
  total += Math.min(poss, num("poss", 2)); court.dispose?.();
}
if (rows.length && q.get("to")) {
  const N = Math.max(...rows.map((r) => r.pics.length)), P = 200, out = Object.assign(document.createElement("canvas"), { width: N * P, height: rows.length * (2 * P + 14) }), x = out.getContext("2d")!; x.font = "12px sans-serif";
  rows.forEach((r, k) => { x.fillStyle = "#fff"; x.fillText(r.t, 4, k * (2 * P + 14) + 11); r.pics.forEach((p, i) => p.forEach((c, j) => x.drawImage(c, i * P, k * (2 * P + 14) + 14 + j * P))); });
  await fetch(`/shot?name=hoops2/${q.get("to")}`, { method: "POST", body: await new Promise<Blob>((r) => out.toBlob((b) => r(b!), "image/png")) });
}
const kinds: Record<string, Any> = {}; for (const f of faults.sort((a, b) => b.bad - a.bad)) { const k = (kinds[f.what] ??= { times: 0, pictures: 0, worst: [] }); k.times++; k.pictures += f.long; if (k.worst.length < num("list", 6)) k.worst.push(`${f.at} (${f.long}) ${f.say}`); }
// (By the move he is in: how often and for how many pictures, what the ball does in it, and where it is worst.)
const moves: Record<string, Any> = {}; for (const f of faults) { if (!/^in |leaves the|jumps|turns/.test(f.what)) continue; const id = f.say.split(" ").at(-1)!, m = (moves[`${id} | ${f.what}`] ??= { times: 0, pictures: 0, worst: 0, at: f.at }); m.times++; m.pictures += f.long; if (f.bad > m.worst) (m.worst = +f.bad.toFixed(2)), (m.at = f.at); }
(window as Any).ball = { moves: Object.entries(moves).sort((a, b) => b[1].pictures * b[1].worst - a[1].pictures * a[1].worst).slice(0, num("top", 30)).map(([k, m]) => `${k}: ${m.times} times, ${m.pictures} pictures, ${m.worst} at ${m.at}`), possessions: total, seconds: +(steps / 60).toFixed(0), held, tops, kinds, say }; document.title = "done";
