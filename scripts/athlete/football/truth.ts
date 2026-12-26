// Do handoffs, tackles and fumbles look like what they are? /football/truth.html?arcade=1&n=40&from=0 (&only=fumble looks for downs with one; &list=12)
// As passes.html: nothing is drawn, the bodies and the ball are looked at where they are drawn. A lie is
//  a handoff:  the passer's hand never near the arms and belly the ball goes into, or the ball leaping across
//  a tackle:   nobody touching the man who goes down, or the one named for it nowhere near him
//  a fumble:   the ball never leaving his arm, or ending up with nobody
// The answer is in window.truth; `lies %` is the number to hold later work to. It also counts what a runner's hurdles and stiff arms are drawn as.
import * as THREE from "three";
import { Stage } from "@/components/rebuild/gameday/stage3d";
import { loadAthletes } from "@/components/rebuild/athlete/athlete";
import { loadHero } from "@/components/rebuild/athlete/hero";
import { want, type PackId } from "@/components/rebuild/athlete/packs";
import { makeRng } from "@/lib/games/rng";
import { autoDepth, lineupFrom } from "@/lib/rebuild/depth";
import { newSave, rosterOf } from "@/lib/rebuild/season";
import { PASS_PLAYS, RUN_PLAYS } from "@/lib/rebuild/play/design";
import { botStep, cpuCarry, PlaySim } from "@/lib/rebuild/play/sim";
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const q = new URLSearchParams(location.search), N = (k: string, d: number) => Number(q.get(k) ?? d);
const pack = await (await fetch("/rebuild-data/nfl.v7.json")).json();
await Promise.all([loadAthletes("nfl"), loadHero(1, true), loadHero(2, true), ...["stances", "quarterback", "runs", "jukes", "jukes2", "line", "tackles", "knockouts", "routes", "catches", "coverage", "cheer", "stars"].map((p) => want(`nfl-${p}` as PackId))]);
const save = (newSave as Any)(pack, 6, 0, 3), L = (t: number) => lineupFrom(autoDepth(rosterOf(save, t)), rosterOf(save, t));
const st = new Stage(document.getElementById("g") as HTMLCanvasElement) as Any; const film = q.get("film"), strips: [string, HTMLCanvasElement[]][] = []; if (film) st.resize(560, 420, 1); else st.resize(96, 64, 1), (st.renderer.render = () => {}), (st.composer = null), (st.look.render = () => {});
const kit = { oc: "#1d3f8f", oc2: "#f2c230", dc: "#7a1230", ez: "#1d3f8f", ezName: "HOME" } as Any;
let clock = 0;
const FT = 1 / 3, v = new THREE.Vector3(), w = new THREE.Vector3();
const down = (p: number) => {
  const run = p % 3 !== 2, list = run ? RUN_PLAYS : PASS_PLAYS;
  const sim = new PlaySim({ off: L(p % 32), def: L((p * 5 + 3) % 32), play: list[p % list.length]!, look: p % 2 ? "zone" : "man", los: 15 + ((p * 7) % 60), rng: makeRng(500 + p), arcade: { o: 0, d: 0 } } as Any) as Any;
  return { sim, run, rnd: makeRng(77 + p) };
};
const act = ({ sim, run, rnd }: Any) => {
  if (sim.result) return;
  if (run || sim.phase !== "run") botStep(sim); else cpuCarry(sim);
  // (A thumb on it now and then, like a person with the ball.)
  if (sim.phase === "run" && sim.duel && rnd.next() < 0.12) { const k = rnd.next(); if (k < 0.35) sim.hurdle(); else if (k < 0.7) sim.truck(); else if (k < 0.85) sim.spin(); else sim.juke(rnd.next() < 0.5 ? -1 : 1); }
};
const joints = (r: Any): THREE.Vector3[] => { const o: THREE.Vector3[] = r.ath.bones.slice(0, 24).map((b: Any) => b.getWorldPosition(new THREE.Vector3())); for (const s of [0, 1]) o.push(r.ath.palm(s, new THREE.Vector3()).clone()); return o; };
/** From joint to joint, feet: a man is about 0.6 ft thick round each. */
const apart = (a: Any, b: Any) => { let m = 99; const B = joints(b); for (const x of joints(a)) for (const y of B) m = Math.min(m, x.distanceTo(y)); return m / FT; };
/** From the passer's nearer hand to the arms and the belly the ball goes into. */
const palms = (a: Any, b: Any) => { const B = joints(b); return Math.min(...[0, 1].flatMap((s) => { const h = a.ath.palm(s, new THREE.Vector3()); return B.map((y) => h.distanceTo(y)); })) / FT; };
const inHand = (r: Any) => Math.min(...[0, 1].map((s) => (r.ath.palm(s, v), v.distanceTo(st.ball.position)))) / FT;
interface Seen { down: number; what: string; how: string; a: number; b: number; lie: string }
const all: Seen[] = [], shown: Record<string, number> = {};
let list: number[] = Array.from({ length: N("n", 40) }, (_, i) => N("from", 0) + i);
if (film) list = film.split(",").map(Number);
else if (q.get("only") === "fumble") { list = []; for (let p = N("from", 0); p < N("from", 0) + 1500 && list.length < N("n", 12); p++) { const d = down(p); d.sim.snap(); let hit = false; for (let k = 0; !d.sim.result && k < 900; k++) { act(d); d.sim.step(); if (d.sim.events.splice(0).includes("fumble")) hit = true; } if (hit) list.push(p); } }
for (const p of list) {
  const d = down(p), { sim } = d;
  let evs: string[] = [], loose: Any = null;
  const pics: HTMLCanvasElement[] = [];
  const frame = () => { clock += 1 / 60; evs = sim.events.splice(0); st.events(sim, evs); st.aim({ fx: film && loose ? st.ball.position.x + 26.65 : sim.ball.x, fy: film && loose ? -st.ball.position.z : sim.ball.y, back: film ? N("back", 7) : 13, height: film ? 5 : 5.6, ahead: film ? 1 : 3, flip: false, lift: 0, speed: 6, orbit: N("orbit", 0) }, 1 / 60, !!film); st.frame(sim, kit, { clock, shake: 0, toGo: 10, side: "o", plain: false }, 1 / 60); };
  for (let i = 0; i < 12; i++) frame();
  sim.snap();
  let give: Any = null, hit: Any = null, after = 0, last = new THREE.Vector3();
  const near = new Map<string, number>();
  const rig = (id: string) => st.rigs.get(id);
  for (let k = 0; k < 900 && after < 110; k++) {
    const c = sim.carrier();
    act(d); sim.step(); frame();
    const step = st.ball.position.distanceTo(last) / FT; last = st.ball.position.clone();
    if (evs.includes("handoff")) give = { a: palms(rig(sim.qb.id), rig(sim.ball.held)), jump: 0, n: 0, how: `${rig(sim.qb.id).doing || "-"}/${rig(sim.ball.held).doing || "-"} ${Math.hypot(rig(sim.qb.id).spot[0] - rig(sim.ball.held).spot[0], rig(sim.qb.id).spot[1] - rig(sim.ball.held).spot[1]).toFixed(1)} yd ${sim.o.play.id}${sim.readMan ? " read" : ""} t${sim.t.toFixed(2)}`, toss: !!sim.o.play.run?.toss, quick: sim.t < 0.12 };
    if (give && give.n < 14) give.n++, (give.a = Math.min(give.a, palms(rig(sim.qb.id), rig(sim.runner.id)))), (give.jump = Math.max(give.jump, step));
    for (const e of ["hurdle", "stiff"]) if (evs.includes(e) && c) { const x = `${e} → ${rig(c.id).doing || "-"}`; shown[x] = (shown[x] ?? 0) + 1; }
    if (evs.includes("fumble")) loose = { who: sim.ball.held ?? c?.id, far: 0 };
    if (sim.result && !hit) {
      const r = sim.result, who = r.kind === "sack" ? sim.qb.id : r.target;
      hit = { who, by: r.by, kind: r.kind, note: r.note, real: !!r.by && ["run", "pass", "sack", "fum"].includes(r.kind) && !r.td && r.note !== "Slides", near: 99, any: 99, low: false };
    }
    if (hit) {
      after++;
      const a = rig(hit.who);
      if (hit.real && a && after < 80) {
        hit.near = Math.min(hit.near, apart(rig(hit.by), a));
        if (after % 4 === 1) for (const e of sim.ents) if (e.side !== sim.byId.get(hit.who).side) hit.any = Math.min(hit.any, apart(rig(e.id), a));
        a.ath.bones[0].getWorldPosition(v); if (v.y / a.ath.H < 0.36) hit.low = true;
      }
    }
    if (loose) { loose.far = Math.max(loose.far, inHand(rig(loose.who))); if (after === 109) { let m = 99, s = ""; for (const e of sim.ents) { const h = inHand(rig(e.id)); if (h < m) [m, s] = [h, e.side]; } [loose.end, loose.side] = [m, s]; } }
    void near;
    // &film=59,127: those downs from close up, from what happens on → shots/critic/truth-<tag>.png
    if (film && (loose || give) && (loose ? after : give.n) % (loose ? 11 : 3) === 1 && pics.length < 8 && (loose || q.has("give"))) { const c = document.createElement("canvas"); [c.width, c.height] = [280, 210]; c.getContext("2d")!.drawImage(document.getElementById("g") as HTMLCanvasElement, 0, 0, 280, 210); pics.push(c); }
  }
  if (film) strips.push([`down ${p} ${sim.result?.note ?? ""}`, pics]);
  if (give) all.push({ down: p, what: give.toss ? "pitch" : "handoff", how: give.how, a: give.a, b: give.jump, lie: !give.toss && !give.quick && give.a > 1.6 ? "handoff, their hands never meet" : give.jump > (give.toss ? 4 : 2.6) ? "handoff, the ball leaps" : "" });
  if (hit?.real) all.push({ down: p, what: hit.kind === "sack" ? "sack" : "tackle", how: `${rig(hit.who)?.last?.down ?? ""} "${hit.note}"`, a: hit.near, b: hit.any, lie: hit.near > 1.3 ? (hit.any > 1.3 ? "tackle, nobody touches him" : "tackle, not by the man who made it") : !hit.low ? "tackle, he never goes down" : "" });
  if (loose) all.push({ down: p, what: "fumble", how: `"${sim.result?.note}"`, a: loose.far, b: loose.end ?? 99, lie: loose.far < 2 ? "fumble, it never leaves his arm" : (loose.end ?? 99) > 1.6 ? "fumble, nobody ends up with it" : loose.side !== (sim.result?.kind === "fum" ? "d" : "o") ? "fumble, the wrong side has it" : "" });
}
const count = (of: Seen[], k: (p: Seen) => string) => { const o: Record<string, number> = {}; for (const p of of) { const x = k(p); if (x) o[x] = (o[x] ?? 0) + 1; } return o; };
const mid = (l: number[], u: number) => +([...l].sort((a, b) => a - b)[Math.floor(l.length * u)] ?? 0).toFixed(1), of = (w: string) => all.filter((x) => x.what === w), pair = (l: number[]) => [mid(l, 0.5), mid(l, 0.9)], lies = all.filter((x) => x.lie);
(window as Any).truth = {
  looked: count(all, (x) => x.what), "lies %": +((100 * lies.length) / Math.max(1, all.length)).toFixed(1), lies: count(all, (x) => x.lie),
  "hands apart at a handoff, ft": pair(of("handoff").map((x) => x.a)), "ball's biggest step": pair(of("handoff").map((x) => x.b)), "tackler to runner, ft": pair([...of("tackle"), ...of("sack")].map((x) => x.a)),
  shown, list: lies.slice(0, N("list", 12)).map((x) => `down ${x.down} ${x.what} ${x.how} ${x.lie}: ${x.a.toFixed(1)} / ${x.b.toFixed(1)}`),
};
if (film) {
  const c = document.createElement("canvas"), x = c.getContext("2d")!; [c.width, c.height] = [280 * 8, strips.length * 228]; x.fillStyle = "#fff"; x.font = "14px sans-serif";
  strips.forEach(([t, l], j) => { x.fillText(t, 6, j * 228 + 13); l.forEach((pic, i) => x.drawImage(pic, i * 280, j * 228 + 18)); });
  await fetch(`/shot?name=critic/truth-${q.get("tag") ?? "a"}`, { method: "POST", body: await new Promise<Blob>((ok) => c.toBlob((b) => ok(b!))) });
}
document.title = "done";
