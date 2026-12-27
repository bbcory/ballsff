// The park's defense in real games (pack nba-guard), from the game's own camera: for each of its moves the first `each` times it is seen, a strip of every
// `every`th picture from `b4` before to `af` after. hoops2/guard.html?each=2&save=sheets/guard[&pack=nba-falls2: another pack][&only=x_chest][&wall=1: a drive that runs into his man stops there, as
// lib/park/game/onball.ts has it, for rules that don't yet]
import * as THREE from "three";
import { arcadeReady, Court3D } from "@/components/rebuild/nba/gameday/court3d";
import { BI, loadAthletes } from "@/components/rebuild/athlete/athlete";
import { loadHero } from "@/components/rebuild/athlete/hero";
import { want } from "@/components/rebuild/athlete/packs";
import { PACKS } from "@/components/rebuild/athlete/packs/index";
import { makeRng } from "@/lib/games/rng";
import { setParkCourt } from "@/lib/park/court";
import { ParkGame } from "@/lib/park/game/game";
import { PARK_TEAMS, testSquad } from "@/lib/park/game/teams";
import { ParkThumb } from "@/lib/park/game/thumbs";
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
localStorage.setItem("bb-arcade", "1");
const q = new URLSearchParams(location.search), num = (k: string, d: number) => Number(q.get(k) ?? d), EACH = num("each", 2), EVERY = num("every", 4), B4 = num("b4", 8), AF = num("af", 40), W = 844, H = 390, C = [200, 190] as const;
setParkCourt("cage", false);
await Promise.all([loadAthletes("nba"), arcadeReady(), loadHero(1), loadHero(2), ...(Object.keys(PACKS) as (keyof typeof PACKS)[]).filter((p) => p.startsWith("nba-")).map((p) => want(p))]);
const kits = [{ c: "#1d4ed8", c2: "#f8fafc", ab: "YOU", city: "Home", name: "You" }, { c: "#f4f4f2", c2: "#b01e3c", ab: "HIM", city: "Away", name: "Him" }] as Any;
const ids = q.has("laid") ? ["laid"] : Object.keys(PACKS[(q.get("pack") ?? "nba-guard") as keyof typeof PACKS].like).filter((i) => !q.get("only") || q.get("only")!.split(",").includes(i)), found = new Map<string, number>(ids.map((i) => [i, 0])), N = Math.ceil((B4 + AF) / EVERY);
interface Hit { seed: number; n: number; i: number; id: string }
const hits: Hit[] = [], count: Record<string, number> = {}, t0 = performance.now(), make = (seed: number) => new ParkGame({ seed, squad: testSquad(), seats: [0], foe: PARK_TEAMS[seed % 6]!.id } as Any);
// (&force=1: whoever is dunked on goes down in one of the two new ways, to have them seen.)
if (q.has("force")) { const F = (await import("@/components/rebuild/nba/gameday/falls")).FALLS as Any; F.flat = ["pf_plank"]; F.sat = F.carried = ["pf_cover"]; }
const out = document.createElement("canvas"), X = out.getContext("2d")!;
// (&at=game:step:man,…: these moments and nothing else.)
const AT = (q.get("at") ?? "").split(",").filter(Boolean).map((x) => x.split(":").map(Number) as [number, number, number]);
for (const [seed, n, i] of AT) hits.push({ seed, n, i, id: ids[0]! });
if (AT.length) (out.width = C[0] * N), (out.height = C[1] * AT.length), (X.fillStyle = "#fff"), (X.font = "12px sans-serif");
const stops = new Map<number, number>();
const wall = (sim: Any, seed: number) => { if (!q.has("wall") || sim.phase !== "live" || sim.park.check) return; const h = sim.handler(), d = h && sim.ents[h.man]; if (!h || !d || h.side === d.side || h.act !== "idle" || h.lock > 0 || d.stun > 0 || sim.n - (stops.get(seed) ?? -999) < 100) return; const v = Math.hypot(h.vx, h.vy), dx = d.x - h.x, dy = d.y - h.y, on = (dx * h.vx + dy * h.vy) / (v || 1); if (v < 6 || on < 0.8 || on > 3.5 || Math.abs(dx * h.vy - dy * h.vx) / v > 1.3) return; stops.set(seed, sim.n); h.lock = 22; h.vx *= 0.2; h.vy *= 0.2; h.tx = h.x; h.ty = h.y; sim.events.push({ k: "wall", n: sim.n, e: h.i, by: d.i }); };
// Twice the same game: once to see when, drawn on nothing, once to take the pictures.
const SEEDS = (q.get("seeds") ?? "1,2,3").split(",").map(Number);
for (const film of AT.length ? [true] : [false, true]) for (const seed of AT.length ? [...new Set(AT.map((x) => x[0]))] : SEEDS) {
  if (film ? !hits.some((h) => h.seed === seed) : [...found.values()].every((k) => k >= EACH)) continue;
  stops.clear(); const cv = document.createElement("canvas"), court = new Court3D(cv, kits[0], kits[1]) as Any; court.resize(W, H, 2); const g = make(seed), th = new ParkThumb(g, makeRng(seed * 31 + 1), "good" as never, false), sim = g.sim as Any; let seen = 0; if (!film) { const see = court.cuts.see.bind(court.cuts); court.cuts.see = (s: Any) => { const c = see(s); if (c) count[`cut ${c.k} ${c.how ?? ""}`] = (count[`cut ${c.k} ${c.how ?? ""}`] ?? 0) + 1; return c; }; } const on = new Map<number, string>(), mine = hits.filter((h) => h.seed === seed), end = film ? Math.max(...mine.map((h) => h.n)) + AF + 2 : num("steps", 5000);
  while (!g.over && sim.n < end) {
    th.press(); g.step(); wall(sim, seed); const fresh = sim.events.slice(seen); seen = sim.events.length; court.events(sim, fresh);
    const now = film ? mine.filter((h) => sim.n >= h.n - B4 && sim.n < h.n + AF && (sim.n - h.n + B4) % EVERY === 0) : []; if (!AT.length || mine.some((h) => sim.n > h.n - B4 - 90 && sim.n < h.n + AF)) court.frame(sim, kits, 1 / 60, (g.manOf(0) as Any)?.i ?? 0, now.length > 0);
    if (!film) for (const [i, r] of court.rigs.entries()) { const id = r.fell?.laid ? "laid" : (r.fell?.id ?? r.ath?.playing ?? ""), sl = r.stood?.slide === "sl_stay" && r.going > 5 && sim.handler()?.man === i ? "sl_stay" : "", is = ids.includes(id) ? id : ids.includes(sl) ? sl : ""; if (is && on.get(i) !== is) { count[is] = (count[is] ?? 0) + 1; if (found.get(is)! < EACH) found.set(is, found.get(is)! + 1), hits.push({ seed, n: sim.n, i, id: is }); } on.set(i, is); }
    for (const h of now) { const k = (sim.n - h.n + B4) / EVERY, row = [...hits].sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id)).indexOf(h), r = court.rigs[h.i], v = (r.ath.bones[BI.hips] as THREE.Bone).getWorldPosition(new THREE.Vector3()).setY(3.4).project(court.cam), px = ((v.x + 1) / 2) * cv.width, py = ((1 - v.y) / 2) * cv.height, w = C[0] * 1.5, hh = C[1] * 1.5; X.drawImage(cv, Math.max(0, Math.min(cv.width - w, px - w / 2)), Math.max(0, Math.min(cv.height - hh, py - hh / 2)), w, hh, k * C[0], row * C[1], C[0], C[1]); X.fillText(`${sim.n - h.n} ${r.ath.playing ?? ""} v${r.going.toFixed(0)}`, k * C[0] + 3, row * C[1] + 12); if (k === 0) X.fillText(`${h.id} game ${h.seed} step ${h.n} man ${h.i}`, 3, row * C[1] + 26); }
  }
  if (!film && ([...found.values()].every((k) => k >= EACH) || seed === SEEDS.at(-1))) { out.width = C[0] * N; out.height = C[1] * hits.length; X.fillStyle = "#fff"; X.font = "12px sans-serif"; }
  court.dispose?.();
}
console.log(`done says: ${JSON.stringify(count)} ${Math.round(performance.now() - t0)} ms`); (window as Any).said = JSON.stringify(count); await fetch(`/shot?name=${q.get("save") ?? "sheets/guard"}`, { method: "POST", body: await new Promise<Blob>((ok) => out.toBlob((b) => ok(b!))) }); document.title = "done";
