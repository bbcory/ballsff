// Everything at the backboard in real games at the Cage and in Park, from the game's own camera: lobs off the glass (gl), misses and who gets them (rb), blocks (bl).
// board.html?what=gl|rb|bl&n=14 finds that many by itself and measures them -> window.board { sum, all } ; &rows=5&every=4 also shows the first five as rows of
// pictures (window.board.rows, a JPEG). board-gh.ts beside it runs it without a screen.
if (location.search.includes("rows")) Object.defineProperty(window, "devicePixelRatio", { get: () => 2 });
import { setParkCourt } from "@/lib/park/court";
import { arcadeReady, Court3D } from "@/components/rebuild/nba/gameday/court3d";
import { BI, loadAthletes } from "@/components/rebuild/athlete/athlete";
import { loadHero } from "@/components/rebuild/athlete/hero";
import { want } from "@/components/rebuild/athlete/packs";
import { PACKS } from "@/components/rebuild/athlete/packs/index";
import { makeRng } from "@/lib/games/rng";
import { ParkGame } from "@/lib/park/game/game";
import { oneMan, oneSetup } from "@/lib/park/game/one";
import { PARK_TEAMS, testSquad } from "@/lib/park/game/teams";
import { ParkThumb } from "@/lib/park/game/thumbs";
import * as THREE from "three";
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const q = new URLSearchParams(location.search), num = (k: string, d: number) => Number(q.get(k) ?? d), V = () => new THREE.Vector3(), what = q.get("what") ?? "gl", N = num("n", 14), ROWS = num("rows", 0), EV = num("every", 4), B4 = num("b4", what === "gl" ? 6 : 16), AF = num("af", what === "gl" ? 74 : 50);
localStorage.setItem("bb-arcade", "1"); setParkCourt("cage", false);
await Promise.all([loadAthletes("nba"), arcadeReady(), loadHero(1), loadHero(2), ...(Object.keys(PACKS) as (keyof typeof PACKS)[]).filter((p) => p.startsWith("nba-")).map((p) => want(p))]);
const kits = [{ c: "#1d4ed8", c2: "#f8fafc", ab: "YOU", city: "Home", name: "You" }, { c: "#e2461b", c2: "#fff7ed", ab: "HIM", city: "Away", name: "Him" }] as Any;
const make = (key: string) => { const [, k, a, s] = key.match(/^(cage|park)(\d+)\/(\d+)$/)!, seed = +s!; return { seed, g: k === "cage" ? new ParkGame(oneSetup({ ...oneMan(4).player, id: "me" }, +a!, seed)) : new ParkGame({ seed, squad: testSquad(), seats: [0], foe: PARK_TEAMS[+a! - 1]!.id }) }; };
// First only the rules: where such a thing happens, and to whom. (At most four of one game, so that they are not all the same man's.)
const list: { key: string; n: number; who: number; say: string }[] = [], kind = (e: Any) => (what === "gl" ? e.k === "glass" : what === "bl" ? e.k === "block" : e.k === "miss" && !e.air);
for (const seed of [31, 32, 33, 34, 35, 36]) for (const key of [...[2, 4, 5, 7, 8].map((m) => `cage${m}/${seed}`), ...[2, 4, 6].map((t) => `park${t}/${seed}`)]) {
  if (list.length >= N) break;
  const { g } = make(key), th = new ParkThumb(g, makeRng(seed * 31 + 1), "good" as never, false), sim = g.sim as Any; let seen = 0, mine = 0, wait: Any = null;
  while (!g.over && sim.n < 12000 && list.length < N && mine < 4) { th.press(); g.step(); for (const e of sim.events.slice(seen)) { if (wait && (what === "gl" ? /^(make|miss|steal)$/.test(e.k) : e.k === "reb") && e.n - wait.n < 110) { if (what !== "gl" || e.kind === "dunk") list.push({ key, n: wait.n, who: what === "gl" ? wait.to : e.e, say: `${e.k} ${e.kind ?? ""} +${e.n - wait.n}` }), mine++; wait = null; } if (kind(e)) { if (what === "bl") { if (e.how === "pin" || mine < 2) list.push({ key, n: e.n, who: e.by, say: `${e.how ?? ""} ${e.chase ? "chase" : ""}` }), mine++; } else wait = e; } } seen = sim.events.length; }
  await new Promise((r) => setTimeout(r));
}
interface Look { n: number; P: THREE.Vector3; go: number; palms: number[]; hips: number; look: number; on: string; ev: string; board: number; rim: number }
const all: string[] = [], pics: { t: string; p: HTMLCanvasElement[] }[] = [], got: Look[][] = [];
for (const key of [...new Set(list.map((l) => l.key))]) {
  const mine = list.filter((l) => l.key === key), { g, seed } = make(key), th = new ParkThumb(g, makeRng(seed * 31 + 1), "good" as never, false), sim = g.sim as Any, cv = document.createElement("canvas"), court = new Court3D(cv, kits[0], kits[1]) as Any; court.resize(844, 390); let seen = 0, was: THREE.Vector3 | null = null; const looks = new Map<object, Look[]>(), rows = new Map<object, HTMLCanvasElement[]>(), end = Math.max(...mine.map((m) => m.n)) + AF + 1;
  while (!g.over && sim.n < end) {
    th.press(); g.step(); const fresh = sim.events.slice(seen); seen = sim.events.length; court.events(sim, fresh);
    const now = mine.filter((m) => sim.n >= m.n - B4 && sim.n <= m.n + AF), film = now.find((m) => list.indexOf(m) < ROWS && (sim.n - m.n) % EV === 0); court.frame(sim, kits, 1 / 60, (g.manOf(0) as Any)?.i ?? -1, !!film);
    const P = court.ball.position.clone() as THREE.Vector3, rim = court.ctx.rim as THREE.Vector3;
    for (const m of now) { const r = court.rigs[m.who], hd = r.headAt(V()), f = V().set(0, 0, 1).applyQuaternion(r.ath.bones[BI.head].getWorldQuaternion(new THREE.Quaternion())), l = looks.get(m) ?? []; looks.set(m, l); l.push({ n: sim.n - m.n, P, go: was ? P.distanceTo(was) * 60 : 0, palms: [0, 1].map((i) => (r.palmAt(i, V()) as THREE.Vector3).distanceTo(P)), hips: r.hipsAt(V()).y, look: (Math.acos(Math.max(-1, Math.min(1, f.dot(P.clone().sub(hd).normalize())))) * 180) / Math.PI, on: r.ath.playing ?? "-", ev: fresh.map((e: Any) => e.k).join(" "), board: Math.abs(P.z - court.wz(4)) , rim: Math.hypot(P.x - rim.x, P.z - rim.z) }); }
    if (film) { const c = Object.assign(document.createElement("canvas"), { width: 230, height: 178 }), x = c.getContext("2d")!, b = P.clone().project(court.cam), w = 620, h = 480, px = Math.max(0, Math.min(cv.width - w, ((b.x + 1) / 2) * cv.width - w / 2)), py = Math.max(0, Math.min(cv.height - h, ((1 - b.y) / 2) * cv.height - h * 0.4)); x.drawImage(cv, px, py, w, h, 0, 0, 230, 178); x.fillStyle = "#fff"; x.font = "11px sans-serif"; x.fillText(`${sim.n - film.n} ${court.rigs[film.who].ath.playing ?? ""}`, 3, 11); (rows.get(film) ?? rows.set(film, []).get(film)!).push(c); }
    was = P; if (sim.n % 300 === 0) await new Promise((r) => setTimeout(r));
  }
  for (const m of mine) { const l = looks.get(m) ?? []; got.push(l); all.push(`${m.key}:${m.n} man ${m.who} ${m.say} :: ${measure(l)}`); if (q.has("trace")) { const c = l.findIndex((x) => /catch/.test(x.ev)); all.push("   " + l.slice(Math.max(0, c - 14), c + 12).map((x) => `${x.n - l[c]!.n}:${x.on.slice(0, 7)} b${x.P.y.toFixed(1)} p${x.palms.map((v) => v.toFixed(1)).join("/")} h${x.hips.toFixed(1)}`).join(" | ")); } const p = rows.get(m); if (p) pics.push({ t: `${m.key}:${m.n} ${m.say}`, p }); }
  court.dispose?.();
}
/** One of them in a line. Speeds in feet a second. */
function measure(l: Look[]): string {
  if (what === "gl") { const c = l.findIndex((x) => /catch/.test(x.ev)), fl = l.slice(0, c < 0 ? 46 : c).filter((x) => x.n > 3), t = fl.reduce((a, b) => (b.board < a.board ? b : a), fl[0]!), i = fl.indexOf(t), back = fl.slice(i + 1); return `on the board at ${t?.n}, ${t?.P.y.toFixed(1)} high, ${(t.board - 0.39).toFixed(2)} from it | there with ${Math.max(...fl.slice(Math.max(0, i - 3), i + 1).map((x) => x.go)).toFixed(0)}, off it with ${(back[1]?.go ?? 0).toFixed(0)}, slowest ${Math.min(...back.map((x) => x.go)).toFixed(0)} | looks ${(back.reduce((a, x) => a + x.look, 0) / (back.length || 1)).toFixed(0)} deg past it | hand on it +${l.slice(Math.max(0, c)).findIndex((x) => Math.min(...x.palms) < 0.6)} | both hands ${l.slice(Math.max(0, c), c + 16).filter((x) => Math.max(...x.palms) < 1).length} pictures`; }
  if (what === "bl") { const flat = l.filter((x) => x.n >= 0 && x.n < 24 && x.board - 0.39 < 0.3 && x.P.y > 9.5).length; return `flat on the glass ${flat} pictures | nearest hand ${Math.min(...l.filter((x) => Math.abs(x.n) < 6).map((x) => Math.min(...x.palms))).toFixed(1)} | hips ${Math.max(...l.map((x) => x.hips)).toFixed(1)}`; }
  const z = l.findIndex((x) => x.n === 0), a = l[z - 2], b = l[z - 1], h = l[z], d = l[z + 1], e = l[z + 2]; const aside = a && b && h && d && e ? Math.max(...[[a, b, h], [b, h, d], [h, d, e]].map(([p, q_, r]) => Math.hypot(r!.P.x - 2 * q_!.P.x + p!.P.x, r!.P.z - 2 * q_!.P.z + p!.P.z))) : 0, c = l.findIndex((x) => /reb/.test(x.ev)), s = c < 0 ? [] : l.slice(c, c + 24); return `turns ${aside.toFixed(2)} ft aside as it hits | there with ${b?.go.toFixed(0)}, off it with ${e?.go.toFixed(0)} | first hand +${s.findIndex((x) => Math.min(...x.palms) < 0.6)}, second +${s.findIndex((x) => Math.max(...x.palms) < 0.9)} ${s[1]?.on ?? ""}`;
}
let rows = "";
if (pics.length) { const M = Math.max(...pics.map((p) => p.p.length)), out = Object.assign(document.createElement("canvas"), { width: M * 230, height: pics.length * 194 }), x = out.getContext("2d")!; x.fillStyle = "#000"; x.fillRect(0, 0, out.width, out.height); x.font = "12px sans-serif"; pics.forEach((p, k) => { x.fillStyle = "#fff"; x.fillText(p.t, 4, k * 194 + 12); p.p.forEach((c, i) => x.drawImage(c, i * 230, k * 194 + 16)); }); rows = out.toDataURL("image/jpeg", 0.72); }
(window as Any).board = { what, found: list.length, all, rows }; document.title = "done";
