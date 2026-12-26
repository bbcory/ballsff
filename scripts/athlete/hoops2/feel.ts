// Park basketball: what his body does as his thumb changes, and in the second after he scores (BB Players/FEEL.md): hoops2/feel.html?save=sheets/hoops-feel[&feel=1: the new short ones]
// The first rows: the real rules and the real drawing, the others sent away. Then every dunk and three of ours in a computer's game in the park. Under each row what was measured.
import * as THREE from "three";
import { arcadeReady, Court3D } from "@/components/rebuild/nba/gameday/court3d";
import { BI, loadAthletes } from "@/components/rebuild/athlete/athlete";
import { loadHero } from "@/components/rebuild/athlete/hero";
import { want } from "@/components/rebuild/athlete/packs";
import { PACKS } from "@/components/rebuild/athlete/packs/index";
import { CT } from "@/lib/rebuild/nba/play/court";
import { ParkGame } from "@/lib/park/game/game";
import { HoopSim, type MoveKind, type PPlayer } from "@/lib/rebuild/nba/play/sim";
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
localStorage.setItem("bb-arcade", "1");
const q = new URLSearchParams(location.search), num = (k: string, d: number) => Number(q.get(k) ?? d);
await Promise.all([loadAthletes("nba"), arcadeReady(), loadHero(1), loadHero(2), ...(Object.keys(PACKS) as (keyof typeof PACKS)[]).filter((p) => p.startsWith("nba-")).map((p) => want(p))]);
const POS = ["PG", "SG", "SF", "PF", "C"] as const, WT = [185, 205, 225, 245, 270];
const roster = (tag: string): PPlayer[] => [0, 1].flatMap((b) => POS.map((p, k) => { const v = 84 - b * 6, a = v + ((k * 7 + b * 3) % 9) - 3; return { id: `${tag}${b}${p}`, n: `${["Marcus", "Dre", "Theo", "Cal", "Omar"][k]} ${["Holloway", "Banks", "Reyes", "Whitlock", "Diallo", "Stone", "Vance", "Okoro", "Price", "Lund"][k + b * 5]}`, j: String(k + 1 + b * 5), p, ht: 75 + k * 2, wt: WT[k]!, a: { ins: v, mid: v, tp: v + 8, ft: v, hnd: v - k * 3, pas: v, orb: v, drb: v, idf: v - 8, pdf: v - 8, stl: v - 10, blk: v - 10, ath: a, iq: v }, td: { us: 50, t3: 20, rim: 90, fd: 50 } }; }));
const kits = [{ c: "#8a1538", c2: "#f4f4f2", ab: "MOR", city: "Morrow", name: "Rams" }, { c: "#1d4f91", c2: "#f4f4f2", ab: "BAY", city: "Bay", name: "Pilots" }] as Any;
const W = 170, H = 190, COLS = 14, FOOT = 18, eye = new THREE.PerspectiveCamera(28, W / H, 0.5, 400);
const rows: { shots: HTMLCanvasElement[]; say: string }[] = [], v = () => new THREE.Vector3();
let cv: HTMLCanvasElement;
const make = () => { cv = document.createElement("canvas"); const c = new Court3D(cv, kits[0], kits[1]) as Any; c.resize(W, H); return c; };
const shot = (court: Any, i: number, text: string, side = 1, far = 17) => {
  const m = court.rigs[i].root.position as THREE.Vector3; eye.position.set(m.x + far * 0.8 * side, m.y + 5.5, m.z + far * 0.62 * (m.z > 0 ? -1 : 1)); eye.lookAt(m.x, m.y + 3.4, m.z); eye.updateMatrixWorld(); court.renderer.render(court.scene, eye);
  const c = Object.assign(document.createElement("canvas"), { width: W, height: H }), x = c.getContext("2d")!; x.drawImage(cv, 0, 0, W, H); x.fillStyle = "#fff"; x.font = "11px sans-serif"; x.fillText(text, 4, 12); return c;
};
/** A foot that is down and slides, a limb that leaps, his chest snapping round, and how far the ball is from his nearer hand (feet; degrees). */
class Meter {
  slip = 0; leap = 0; twist = 0; gap = 0; when = ""; at = ""; private from = [0, 0]; private past: THREE.Vector3[] | null = null; private cur = [0, 0]; private ch: THREE.Quaternion | null = null;
  look(r: Any, ball: THREE.Vector3 | null, t: number) {
    const a = r.ath, now = a.bones.map((b: Any) => b.getWorldPosition(v())) as THREE.Vector3[], p = this.past, ch = a.root.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(a.bones[BI.chest].getWorldQuaternion(new THREE.Quaternion())) as THREE.Quaternion;
    if (p && this.ch) {
      const d0 = now[0]!.clone().sub(p[0]!); this.twist = Math.max(this.twist, (ch.angleTo(this.ch) * 180) / Math.PI);
      for (const j of [BI.handp, BI.handn, BI.footp, BI.footn, BI.head]) { const z = now[j]!.clone().sub(p[j]!).sub(d0).length(); if (z > this.leap) (this.leap = z), (this.when = `${j === BI.head ? "head" : j === BI.footp || j === BI.footn ? "foot" : "hand"} ${t.toFixed(2)}`); }
      for (const f of [0, 1]) { const j = f ? BI.toen : BI.toep; if (a.held[f] && now[j]!.y < 0.24 && !(a.hop[f] > 0.05 && a.hop[f] < 0.95)) { if (!this.cur[f]) this.from[f] = t; this.cur[f] = this.cur[f]! + 1e-6 + Math.hypot(now[j]!.x - p[j]!.x, now[j]!.z - p[j]!.z); if (this.cur[f]! > this.slip) (this.slip = this.cur[f]!), (this.at = `${this.from[f]!.toFixed(2)} to ${t.toFixed(2)}`); } else this.cur[f] = 0; }
      if (ball && ball.y > 1.6) this.gap = Math.max(this.gap, Math.min(...[0, 1].map((s) => (a.palm(s, v()) as THREE.Vector3).distanceTo(ball))) - 0.4);
    }
    this.past = now; this.ch = ch;
  }
  say() { return `foot slides ${this.slip.toFixed(1)} ft (${this.at})  most in a picture ${this.leap.toFixed(2)} ft (${this.when})  chest ${this.twist.toFixed(0)} deg  ball from his hand ${this.gap.toFixed(1)} ft`; }
}
// 1. His thumb. (Towards the basket is up.)
const CASES: readonly (readonly [string, readonly [number, number], readonly [number, number], MoveKind | null])[] = [
  ["off, out of standing", [0, 0], [0, -1], null], ["dead stop", [0, -1], [0, 0], null], ["square", [0, -1], [1, 0], null], ["right round", [0, 1], [0, -1], null], ["crossover, then the drive", [0, -0.5], [0, -1], "cross"], ["hesitation, then the drive", [0, -1], [0, -1], "hesi"],
];
if (!q.has("only") || q.get("only") === "thumb") for (const [name, a, b, move] of CASES.filter((_, k) => !q.has("cases") || q.get("cases")!.includes(String(k)))) {
  const sim = new HoopSim({ seed: 5, off: [], teams: [roster("h"), roster("a")], mode: "game", quarter: 6, human: [true, false], arcade: { flow: true, plays: true, stunts: true } } as Any) as Any, court = make(), m = new Meter(), shots: HTMLCanvasElement[] = []; let seen = 0, me = -1, t0 = -1;
  for (let k = 0; k < 1400 && shots.length < COLS; k++) {
    const h = sim.handler(); if (me < 0 && h && h.team === 0 && sim.phase === "live" && sim.n > 90) (me = h.i), (h.x = CT.rimX - 6), (h.y = 34);
    if (me >= 0) for (const o of sim.ents) if (o.i !== me) (o.x = o.team ? 3 : CT.w - 3), (o.y = 80), (o.vx = o.vy = 0);
    const my = me >= 0 ? sim.ents[me] : null; if (my && t0 < 0 && h?.i === me) { if (k % 50 === 49) t0 = sim.n; if (Math.abs(my.y - 34) > 9) my.y = 34; }
    const on = t0 >= 0 && sim.n >= t0; sim.stick(0, ...(on ? b : a)); if (on && sim.n === t0 && move) sim.dribble(0, move, 1);
    if (q.has("feel") && me >= 0 && court.rigs[me]) court.rigs[me].thumb = on ? b : a;
    sim.step(); const fresh = sim.events.slice(seen); seen = sim.events.length; court.events(sim, fresh); const t = (sim.n - t0) / 60 - 1 / 60, draw = t0 >= 0 && t >= shots.length * 0.05 - 0.001; court.frame(sim, kits, 1 / 60, -1, draw);
    if (t0 >= 0 && t < 0.7) m.look(court.rigs[me], court.ctx?.ball ? court.rigs[me].ballPos : null, t);
    if (draw) shots.push(shot(court, me, shots.length ? `${t.toFixed(2)} ${court.rigs[me].ath.playing ?? ""}` : name));
  }
  rows.push({ shots, say: `${name}: ${m.say()}` }); console.log(`${name}: ${m.say()}`); court.dispose?.();
}
// 2. He has scored.
if (!q.has("only") || q.get("only") === "score") {
  const dunks: { down: number; idle: number; over: boolean; what: string; m: Meter }[] = []; const court = make(), took: Record<string, number[]> = { dunk: [], three: [] }, none: Record<string, number> = { dunk: 0, three: 0 }, kinds: Record<string, number> = {}; let filmed = { dunk: 0, three: 0 } as Record<string, number>;
  for (let seed = num("seed", 1); seed < num("seed", 1) + num("games", 3); seed++) {
    const g = new ParkGame({ seed, squad: roster("h").slice(1, 4), seats: [], foe: "rattlers" } as Any) as Any, sim = g.sim as Any; let seen = 0; const live: { i: number; n: number; kind: string; row: { shots: HTMLCanvasElement[]; say: string } | null; first: number; what: string; down: number; idle: number; gap: number; over: boolean; m: Meter }[] = [];
    while (sim.phase !== "final" && sim.n < num("s", 240) * 60) {
      // (&feel=1: they are proud of a three. &three=1: only those, and nothing is worked out while nothing is in the air.)
      if (q.has("feel")) for (const x of court.rigs) if (x) x.proud = x.quick = true;
      sim.step(); const fresh = sim.events.slice(seen); seen = sim.events.length; court.events(sim, fresh);
      for (const e of fresh) if (e.k === "make" && (e.kind === "dunk" || e.pts === 3 || (e.kind !== "layup" && sim.ents[e.e] && Math.hypot(sim.ents[e.e].x - CT.rimX, sim.ents[e.e].y - CT.rimY) > 21))) { const kind = e.kind === "dunk" ? "dunk" : "three"; const row = (!q.has("three") || kind === "three") && (!q.has("dunk") || kind === "dunk") && filmed[kind]! < num("rows", 3) ? (filmed[kind]!++, { shots: [], say: "" }) : null; if (row) rows.push(row); live.push({ i: e.e, n: sim.n, kind, row, first: -1, what: "", down: -1, idle: -1, gap: 0, over: e.over !== undefined && !!sim.ents[e.over]?.down, m: new Meter() }); }
      // (He is only lit and dressed in a picture the game draws itself.)
      const due = (l: (typeof live)[number]) => !!l.row && l.row.shots.length < COLS && (sim.n - l.n) / 60 >= l.row.shots.length * 0.1 - 0.001;
      if (!q.has("three") || live.length || sim.ball.state === "shot") court.frame(sim, kits, 1 / 60, -1, live.some(due));
      for (const l of live) {
        const t = (sim.n - l.n) / 60, on = court.rigs[l.i].ath?.playing as string | undefined; if (t > 1.9) continue;
        // (Down on the floor as he is seen, free again by the rules, and his feet from there on.)
        const e = sim.ents[l.i]; if (l.down < 0 && t > 0.05 && (court.rigs[l.i].up ?? 0) < 0.05) l.down = t; if (l.idle < 0 && e.act === "idle") l.idle = t; if (l.down >= 0 && t < l.down + 0.95) l.m.look(court.rigs[l.i], null, t);
        if (l.first < 0 && on && /^(e|er|ef|h|i)_/.test(on)) (l.first = t), (l.what = on);
        if (due(l)) l.row!.shots.push(shot(court, l.i, l.row!.shots.length ? `${t.toFixed(1)} ${on ?? ""}` : `${l.kind} ${on ?? ""}`, 1, 19));
      }
      for (const l of live.splice(0, live.length)) if ((sim.n - l.n) / 60 <= 1.9) live.push(l); else { if (l.first < 0) none[l.kind]!++; else took[l.kind]!.push(l.first), (kinds[l.what] = (kinds[l.what] ?? 0) + 1); if (l.kind === "dunk") dunks.push(l); if (l.row) l.row.say = `${l.kind === "dunk" ? `(${l.over ? "over a man, " : ""}down after ${l.down.toFixed(2)}, free after ${l.idle.toFixed(2)}, then foot slides ${l.m.slip.toFixed(1)} ft, most in a picture ${l.m.leap.toFixed(2)} ft ${l.m.when}, chest ${l.m.twist.toFixed(0)}) ` : ""}${l.kind}: ${l.first < 0 ? "nothing in 1.6 s" : `${l.what} after ${l.first.toFixed(2)} s`}`; }
    }
  }
  const mid = (l: number[]) => (l.length ? [...l].sort((a, b) => a - b)[Math.floor(l.length / 2)]!.toFixed(2) : "-");
  const far = (f: (d: (typeof dunks)[number]) => number) => { const l = dunks.map(f).sort((a, b) => a - b); return l.length ? `${l[Math.floor(l.length / 2)]!.toFixed(2)} (${l[0]!.toFixed(2)}-${l.at(-1)!.toFixed(2)})` : "-"; };
  console.log(`dunks ${dunks.length}, over a man ${dunks.filter((d) => d.over).length}: down ${far((d) => d.down)} free ${far((d) => d.idle)} slides ${far((d) => d.m.slip)} ft leap ${far((d) => d.m.leap)} ft chest ${far((d) => d.m.twist)}`);
  console.log(`each slides, seconds after he is down: ${dunks.map((d) => `${d.m.slip.toFixed(1)}@${d.m.at.split(" to ").map((x) => (Number(x) - d.down).toFixed(2)).join("-")}`).join("  ")}`);
  rows.push({ shots: [], say: `OVER ALL: ${["dunk", "three"].map((k) => `${k}s ${took[k]!.length + none[k]!}: something ${took[k]!.length}, middle after ${mid(took[k]!)} s, latest ${Math.max(0, ...took[k]!).toFixed(2)}; nothing ${none[k]}`).join("   ")}   ${Object.entries(kinds).sort((a, b) => b[1] - a[1]).slice(0, 14).map(([a, b]) => `${a} ${b}`).join(" ")}` });
}
const out = Object.assign(document.createElement("canvas"), { width: W * COLS, height: rows.length * (H + FOOT) }), x2 = out.getContext("2d")!; x2.fillStyle = "#111"; x2.fillRect(0, 0, out.width, out.height);
rows.forEach((r, k) => { r.shots.forEach((s, i) => x2.drawImage(s, i * W, k * (H + FOOT))); x2.fillStyle = "#9be29b"; x2.font = "13px monospace"; x2.fillText(r.say, 5, (k + 1) * (H + FOOT) - 5); });
await fetch(`/shot?name=${q.get("save") ?? "sheets/hoops-feel"}`, { method: "POST", body: await new Promise<Blob>((ok) => out.toBlob((b) => ok(b!))) }); document.title = "done";
