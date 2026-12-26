// Does the picture of a pass tell the truth? /football/passes.html?arcade=1&n=100&from=0 (&who=person: thrown the way a thumb throws; &list=12)
// Plays downs without drawing them and looks at every pass at the moment the game settles it, with the ball and the hands where they are drawn.
//  caught:     how far the ball is from the nearest hand that frame, and how far it jumps from the frame before to the frame after
//              and how far the drawn ball had to leave its own flight to get to him (`bend`), and how far he is moved in one frame (`slip`)
//  not caught: did it go into his hands or his chest, and was anything shown for why (a drop, a hand on it)? is a miss drawn as one?
//  picked or knocked away: is the hand that is there the hand of the man who did it?
// A lie is any of those that is off. The answer is in window.passes; `lies %` is the number to hold later work to.
import * as THREE from "three";
import { Stage } from "@/components/rebuild/gameday/stage3d";
import { loadAthletes } from "@/components/rebuild/athlete/athlete";
import { loadHero } from "@/components/rebuild/athlete/hero";
import { want, type PackId } from "@/components/rebuild/athlete/packs";
import { makeRng } from "@/lib/games/rng";
import { autoDepth, lineupFrom } from "@/lib/rebuild/depth";
import { newSave, rosterOf } from "@/lib/rebuild/season";
import { FIELD_W, PASS_PLAYS } from "@/lib/rebuild/play/design";
import { botStep, PlaySim } from "@/lib/rebuild/play/sim";
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const q = new URLSearchParams(location.search), N = (k: string, d: number) => Number(q.get(k) ?? d);
const pack = await (await fetch("/rebuild-data/nfl.v7.json")).json();
await Promise.all([loadAthletes("nfl"), loadHero(1, true), loadHero(2, true), ...["stances", "quarterback", "runs", "jukes", "line", "tackles", "knockouts", "routes", "catches", "coverage", "cheer", "stars"].map((p) => want(`nfl-${p}` as PackId))]);
const save = (newSave as Any)(pack, 6, 0, 3), L = (t: number) => lineupFrom(autoDepth(rosterOf(save, t)), rosterOf(save, t));
const st = new Stage(document.getElementById("g") as HTMLCanvasElement) as Any; const film = q.get("film"); if (film) st.resize(560, 420, 1); else st.resize(96, 64, 1), (st.renderer.render = () => {}), (st.composer = null), (st.look.render = () => {});
const kit = { oc: "#1d3f8f", oc2: "#f2c230", dc: "#7a1230", ez: "#1d3f8f", ezName: "HOME" } as Any;
let clock = 0, look = [26, 0];
/** &film=12,40: those downs, drawn from close up, the last half second of the throw and what comes of it → shots/critic/pass-<tag>.png */
const strips: [string, HTMLCanvasElement[]][] = [];
const frame = (sim: Any) => {
  clock += 1 / 60;
  st.events(sim, sim.events.splice(0));
  const him = film && sim.ball.air ? sim.byId.get(sim.ball.air.to) : null; if (him) look = [him.x, him.y];
  st.aim({ fx: film ? look[0] : sim.ball.x, fy: film ? look[1] : sim.ball.y, back: film ? N("back", 8) : 13, height: film ? N("high", 7.5) : 5.6, ahead: film ? 1 : 3, flip: false, lift: 0, speed: 6, orbit: N("orbit", 0) }, 1 / 60, !!film);
  st.frame(sim, kit, { clock, shake: 0, toGo: 10, side: "o", plain: false }, 1 / 60);
};
const FT = 1 / 3, v = new THREE.Vector3(), w = new THREE.Vector3();
/** From the ball's skin to the nearest of his hands, and to his chest: feet as drawn. */
const hand = (r: Any) => (r?.ath ? Math.min(...[0, 1].map((s) => (r.ath.palm(s, v), v.distanceTo(st.ball.position)))) / FT : 99);
const chest = (r: Any) => (r?.ath ? r.chest(w).distanceTo(st.ball.position) / FT : 99);
interface Pass { down: number; kind: string; end: string; note: string; hand: number; jump: number; near: number; chest: number; by: number; bend: number; slip: number; shows: string; lie: string }
const all: Pass[] = [];
// (Why a ball bends: where it was heading a fifth of a second before the end, against where his hands really were: feet. By what was wrong with the guess.)
let look9 = 0;
const aims: { down: number; bend: number; off: number; id: string; early: string; place: number; turned: number; pose: number; local: number[]; look: string; left: number; ahead: number; speed: number; way: number; known: number }[] = [];
// (Where the game has the ball come down from him, in his own heights, the way he faces: the picture has it in his hands wherever that is. It has no height.)
let come: { left: number; ahead: number; speed: number; way: number; known: number } | null = null;
let aim: { left: number; to: THREE.Vector3; id: string; yaw: number; at: THREE.Vector3 } | null = null;
{ const f = st.fly; st.fly = function (sim: Any, fate: Any, mitts: Any, dt: number) { f.call(this, sim, fate, mitts, dt); if (q.get("trail") && mitts && fate.end === "broken") { const P = [0, 1].map((k) => mitts.ath.palm(k, new THREE.Vector3())), B = this.ball.position, f1 = (x: THREE.Vector3) => x.toArray().map((n) => (n / FT).toFixed(1)).join(","); (((window as Any).swing ??= {})[look9] ??= []).push(`${fate.left.toFixed(2)} ${mitts.doing || "-"} ${(mitts.through ?? 0).toFixed(2)} ball ${f1(B)} aim ${f1(this.flight.to)} palms ${f1(P[0]!)} / ${f1(P[1]!)} root ${f1(mitts.root.position)} up ${((P[1]!.y) / mitts.tall).toFixed(2)}`); } if (fate.end === "broken" && fate.who) hit = { who: fate.who, known: Math.max(hit?.known ?? 0, fate.left) }; if (mitts && fate.end === "caught") { if (q.get("trail")) (((window as Any).trail ??= {})[look9] ??= []).push([fate.left.toFixed(2), sim.ball.air.t.toFixed(2), mitts.taking?.id ?? "-", mitts.facing === null ? "-" : mitts.facing.toFixed(2), mitts.face.toFixed(2), ...this.flight.to.toArray().map((x: number) => (x / FT).toFixed(1)), "|", ...this.ball.position.toArray().map((x: number) => (x / FT).toFixed(1))].join(" ")); const e = sim.byId.get(fate.to), F = mitts.facing ?? mitts.face, dx = fate.x - fate.toAt[0], dy = fate.y - fate.toAt[1], T = mitts.tall; come = { left: (-dx * Math.cos(F) + dy * Math.sin(F)) / T, ahead: (dx * Math.sin(F) + dy * Math.cos(F)) / T, speed: Math.hypot(e.vx, e.vy), way: Math.atan2(Math.sin(Math.atan2(e.vx, e.vy) - F), Math.cos(Math.atan2(e.vx, e.vy) - F)), known: Math.max(come?.known ?? 0, fate.left) }; if (fate.left > 0.2 || !aim) aim = { left: fate.left, to: this.flight.to.clone(), id: mitts.taking?.id ?? "", yaw: mitts.root.rotation.y, at: new THREE.Vector3(mitts.root.position.x + fate.toAt[0] - e.x, 0, mitts.root.position.z - (fate.toAt[1] - e.y)) }; } }; }
// (A swat: how far his palm is from the ball as it is hit, feet; where it was from him, in his heights; and how long before he was known to have it.)
const swats: { down: number; id: string; hand: number; ahead: number; right: number; up: number; known: number; through: number }[] = [];
let hit: { who: string; known: number } | null = null;
const at0: Record<string, number[][]> = {}; let asked = 0, spent = 0;
{ const f = st.look2; if (f) st.look2 = function (...a: Any[]) { const t = performance.now(), had = this.fate, r = f.apply(this, a); if (this.fate !== had && this.fate) asked++, spent = Math.max(spent, performance.now() - t); return r; }; }
const only = q.get("only")?.split(",").map(Number);
for (const p of only ?? (film ? film.split(",").map(Number) : Array.from({ length: N("n", 100) }, (_, i) => N("from", 0) + i))) {
  const pics: HTMLCanvasElement[] = [];
  look9 = p; document.title = `pass ${p}`; if (p % 4 === 0) await new Promise((ok) => setTimeout(ok));
  const rnd = makeRng(9000 + p), person = q.get("who") === "person", near = p % 5 === 4;
  const sim = new PlaySim({ off: L(p % 32), def: L((p * 5 + 3) % 32), play: PASS_PLAYS[p % PASS_PLAYS.length]!, look: p % 3 ? "zone" : "man", los: near ? 90 : 20 + ((p * 7) % 60), rng: makeRng(100 + p), arcade: { o: 0, d: 0 } } as Any) as Any;
  for (let i = 0; i < 12; i++) frame(sim);
  sim.snap();
  const when = 0.9 + rnd.next() * 1.7, bullet = rnd.next() < 0.45;
  const rootAt = new Map<string, THREE.Vector3>(); let last = new THREE.Vector3(), turned = 0; const path: THREE.Vector3[] = []; let air: Any = null, nearest = 99, body = 99, got: Pass | null = null, after = 0;
  for (let k = 0; k < 900 && after < (film ? 34 : 14); k++) {
    if (!sim.result && !got) {
      if (!person) botStep(sim);
      else if (sim.phase === "live" && sim.t > when) {
        // (A thumb: at the man it means, a yard or so off, now and then at nobody.)
        const r = sim.targets[Math.floor(rnd.next() * sim.targets.length)], wild = rnd.next() < 0.12 ? 7 : 1.3;
        if (r) sim.throwAt(r.x + r.vx * 0.6 + rnd.normal() * wild, r.y + r.vy * 0.6 + rnd.normal() * wild, bullet ? "bullet" : "lob", 0.4);
      }
    }
    const was = sim.ball.air ? { ...sim.ball.air } : null;
    if (was) air = was;
    sim.step(); frame(sim);
    if (film && (got || (sim.ball.air && sim.ball.air.dur - sim.ball.air.t < 0.46)) && k % 6 === 0 && pics.length < 12) { const c = document.createElement("canvas"); [c.width, c.height] = [280, 210]; c.getContext("2d")!.drawImage(document.getElementById("g") as HTMLCanvasElement, 0, 0, 280, 210); pics.push(c); }
    const at = st.ball.position.clone(), step = at.distanceTo(last) / FT;
    const to = air ? st.rigs.get(air.to) : undefined;
    // How far it leaves, in its last fifth of a second, the way it was going.
   
    // (From when it is out of the passer's hand: where it would be if it went on as it was going, falling as it was falling.)
    if (sim.ball.air) { const A = sim.ball.air; if (A.t > Math.min(0.27, A.dur * 0.36) + 0.02) path.push(at.clone()); const n = 12, i = path.length - 1 - n; if (A.dur - A.t < 1.1 / 60 && i >= 2) { const [p0, p1, p2] = [path[i - 2]!, path[i - 1]!, path[i]!]; turned = at.distanceTo(v.copy(p2).addScaledVector(w.subVectors(p2, p1), n).addScaledVector(w.copy(p2).addScaledVector(p1, -2).add(p0), (n * (n + 1)) / 2)) / FT; } }
    let slip = 0;
    for (const e of sim.ents) { const r = st.rigs.get(e.id), o = rootAt.get(e.id); if (o && (e.id === sim.ball.held || e.id === air?.to)) slip = Math.max(slip, o.distanceTo(r.root.position) / FT); rootAt.set(e.id, r.root.position.clone()); }
    if (sim.ball.air && air && sim.ball.air.dur - sim.ball.air.t < 0.4) nearest = Math.min(nearest, hand(to)), body = Math.min(body, chest(to));
    if (was && !sim.ball.air && !got) {
      const res = sim.result, held = sim.ball.held, end = held ? (sim.byId.get(held).side === "o" ? "caught" : "picked") : res?.kind === "away" ? "away" : res?.by ? "broken" : /Dropped/.test(res?.note ?? "") ? "dropped" : "missed";
      if (end === "caught" && aim) {
        const r = st.rigs.get(held), H = r.tall, id = r.taking?.id ?? "", y = r.root.rotation.y, turn = Math.abs(Math.atan2(Math.sin(y - aim.yaw), Math.cos(y - aim.yaw)));
        const a = r.hands.clone().sub(r.root.position), loc = [(-a.x * Math.sin(y) - a.z * Math.cos(y)) / H, ((r.own?.flip ? -1 : 1) * (a.x * Math.cos(y) - a.z * Math.sin(y))) / H, a.y / H];
        const said = r.willBe(id, was.kind !== "bullet" && was.y1 > 12, 0, 0, new THREE.Vector3());
        aims.push({ down: p, bend: turned, off: aim.to.distanceTo(r.hands) / FT, id, early: aim.id, place: Math.hypot(aim.at.x - r.root.position.x, aim.at.z - r.root.position.z) / FT, turned: turn, pose: said.distanceTo(r.hands) / FT, local: loc, look: r.taking?.look ?? "", ...come! });
      }
      if (hit && (end === "broken" || end === "away")) {
        const r = st.rigs.get(hit.who), y = r.root.rotation.y, B = st.ball.position, s = [0, 1].map((k) => r.ath.palm(k, new THREE.Vector3())).sort((a, b) => a.distanceTo(B) - b.distanceTo(B))[0]!;
        const a = s.clone().sub(r.root.position), H = r.tall;
        swats.push({ down: p, id: r.doing, hand: s.distanceTo(B) / FT, ahead: (-a.x * Math.sin(y) - a.z * Math.cos(y)) / H, right: ((r.own?.flip ? -1 : 1) * (a.x * Math.cos(y) - a.z * Math.sin(y))) / H, up: a.y / H, known: hit.known, through: r.through ?? 0 });
      }
      aim = come = hit = null;
      if (held) { const r = st.rigs.get(held), d = v.copy(r.hands).sub(r.root.position), s = Math.sin(r.root.rotation.y), c = Math.cos(r.root.rotation.y), H = r.tall; (at0[r.taking?.id ?? "-"] ??= []).push([(-d.x * s - d.z * c) / H, ((r.own?.flip ? -1 : 1) * (d.x * c - d.z * s)) / H, d.y / H]); }
      const who = held ?? res?.by, m = who ? st.rigs.get(who) : undefined;
      got = { down: p, kind: `${was.kind}${was.y1 < 0.5 ? " screen" : was.y1 > 18 ? " deep" : ""}`, end, note: res?.note ?? "", hand: hand(held ? st.rigs.get(held) : to), jump: step, near: Math.min(nearest, hand(to)), chest: Math.min(body, chest(to)), by: end === "picked" || end === "broken" ? hand(m) : 0, bend: turned, slip, shows: "", lie: "" };
    } else if (got) {
      after++;
      // (How fast it could be going: a bullet's own speed.)
      if (after < 5) got.slip = Math.max(got.slip, slip);
      if (after < 3) got.jump = Math.max(got.jump, step);
      const act = [to?.doing, st.rigs.get(sim.result?.by ?? "")?.doing].filter(Boolean).join(" ");
      if (/ctDrop|ctStare|ctSwing|ctKneel|sw[A-Z]/.test(act)) got.shows ||= act;
      if (got.end === "broken" && after < 5) got.by = Math.min(got.by, hand(st.rigs.get(sim.result?.by)));
    }
    last = at;
  }
  if (!got) continue;
  const g = got, touch = g.near < 1.1 || g.chest < 1.3;
  g.lie = g.end === "caught" ? (g.hand > 1 ? "caught, not in his hands" : g.jump > 3 ? "caught, the ball jumps" : g.bend > 3 ? "caught, the ball swerves to him" : g.slip > 1.6 ? "caught, he is moved to it" : "")
    : g.end === "picked" ? (g.by > 1 ? "picked, not in his hands" : g.jump > 3 ? "picked, the ball jumps" : "")
    : g.end === "broken" ? (g.by > 1.3 ? "knocked away, no hand on it" : "")
    : g.end === "dropped" ? (!touch ? "dropped, never got to him" : !/ctDrop|ctStare|ctSwing|ctKneel/.test(g.shows) ? "dropped, not shown" : "")
    : touch ? "missed, but it went into his hands" : "";
  all.push(g);
  if (film) strips.push([`down ${p} ${g.kind}: ${g.end} ${g.note}`, pics]);
}
const count = (of: Pass[], k: (p: Pass) => string) => { const o: Record<string, number> = {}; for (const p of of) { const x = k(p); if (x) o[x] = (o[x] ?? 0) + 1; } return o; };
const mid = (l: number[], u: number) => +([...l].sort((a, b) => a - b)[Math.floor(l.length * u)] ?? 0).toFixed(1);
const of = (e: string) => all.filter((p) => p.end === e), lies = all.filter((p) => p.lie);
(window as Any).passes = {
  passes: all.length, ends: count(all, (p) => p.end), "lies %": +((100 * lies.length) / Math.max(1, all.length)).toFixed(1), lies: count(all, (p) => p.lie),
  "ball to hand when caught, ft (middle, 9 in 10)": [mid(of("caught").map((p) => p.hand), 0.5), mid(of("caught").map((p) => p.hand), 0.9)], "ball's biggest step then, ft": [mid(of("caught").map((p) => p.jump), 0.5), mid(of("caught").map((p) => p.jump), 0.9)],
  "swerve in the last fifth of a second, ft": [mid(of("caught").map((p) => p.bend), 0.5), mid(of("caught").map((p) => p.bend), 0.9)], "he is moved in one frame, ft": [mid(of("caught").map((p) => p.slip), 0.5), mid(of("caught").map((p) => p.slip), 0.9)],
  "ball to the picker's hand": [mid(of("picked").map((p) => p.by), 0.5), mid(of("picked").map((p) => p.by), 0.9)], "to the hand that broke it up": [mid(of("broken").map((p) => p.by), 0.5), mid(of("broken").map((p) => p.by), 0.9)],
  aims, swats, "looks ahead": [asked, +spent.toFixed(1)], hands: Object.fromEntries(Object.entries(at0).map(([k, l]) => [k, [l.length, ...[0, 1, 2].map((i) => +(l.reduce((a, b) => a + b[i]!, 0) / l.length).toFixed(2))]])),
  notes: count(all.filter((p) => p.end === "missed" || p.end === "away"), (p) => p.note.replace(/ by .*/, "")),
  list: lies.slice(0, N("list", 12)).map((p) => `down ${p.down} ${p.kind} ${p.end} "${p.note}" ${p.lie}: hand ${p.hand.toFixed(1)} near ${p.near.toFixed(1)} chest ${p.chest.toFixed(1)} by ${p.by.toFixed(1)} jump ${p.jump.toFixed(1)} bend ${p.bend.toFixed(1)} slip ${p.slip.toFixed(1)} ${p.shows}`),
};
if (film) {
  const c = document.createElement("canvas"), x = c.getContext("2d")!; [c.width, c.height] = [280 * 8, strips.length * 228]; x.fillStyle = "#fff"; x.font = "14px sans-serif";
  strips.forEach(([t, l], j) => { x.fillText(t, 6, j * 228 + 13); l.slice(0, 8).forEach((pic, i) => x.drawImage(pic, i * 280, j * 228 + 18)); });
  await fetch(`/shot?name=critic/pass-${q.get("tag") ?? "a"}`, { method: "POST", body: await new Promise<Blob>((ok) => c.toBlob((b) => ok(b!))) });
}
document.title = "done";
