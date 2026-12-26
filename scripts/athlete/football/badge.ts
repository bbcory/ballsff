// The five badge moves in real downs: ctMoss, ctPickOne, tkFwd, clFlat, rnVault. Plays badge.html?n=240 downs, says where each came up and whether it
// fits (a catch: how far the ball is from his hands while he has it; tkFwd: how far past the spot he ends up; all: how far a hand or a foot went in
// one frame, of his height), then plays the first &each=2 downs of each again and films them → shots/critic/badge.png. The answer is in window.badge.
import * as THREE from "three";
import { Stage } from "@/components/rebuild/gameday/stage3d";
import { BI, loadAthletes } from "@/components/rebuild/athlete/athlete";
import { loadHero } from "@/components/rebuild/athlete/hero";
import { FOOTBALL } from "@/components/rebuild/gameday/fit";
import { want, type PackId } from "@/components/rebuild/athlete/packs";
import { makeRng } from "@/lib/games/rng";
import { autoDepth, lineupFrom } from "@/lib/rebuild/depth";
import { newSave, rosterOf } from "@/lib/rebuild/season";
import { FIELD_W, PASS_PLAYS, RUN_PLAYS } from "@/lib/rebuild/play/design";
import { botStep, cpuCarry, PlaySim } from "@/lib/rebuild/play/sim";
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const q = new URLSearchParams(location.search), N = (k: string, d: number) => Number(q.get(k) ?? d);
const pack = await (await fetch("/rebuild-data/nfl.v7.json")).json();
await Promise.all([loadAthletes("nfl"), loadHero(1, true), loadHero(2, true), ...["stances", "quarterback", "runs", "jukes", "line", "tackles", "knockouts", "routes", "catches", "coverage", "cheer", "stars", "after", "big", "contact"].map((p) => want(`nfl-${p}` as PackId))]);
const save = (newSave as Any)(pack, 6, 0, 3), L = (t: number) => lineupFrom(autoDepth(rosterOf(save, t)), rosterOf(save, t));
const HALF = FIELD_W / 2;
const cv = document.getElementById("g") as HTMLCanvasElement, st = new Stage(cv) as Any; st.resize(420, 320, 1);
const draw = st.renderer.render.bind(st.renderer); let show = false; const comp = st.composer, lookAt = st.look.render.bind(st.look); st.look.render = (...a: Any[]) => { if (show) lookAt(...a); }; st.renderer.render = (...a: Any[]) => { if (show) draw(...a); };
const kit = { oc: "#1d3f8f", oc2: "#f2c230", dc: "#7a1230", ez: "#1d3f8f", ezName: "HOME" } as Any;
// (&moves=tkHit,tkBack1: those instead, whoever they are done to.)
const own = (q.get("moves") ?? "").split(",").filter(Boolean), FIVE = own.length ? new RegExp(`^(${own.join("|")})$`) : /^(ctMoss|ctPickOne|tkFwd|clFlat|thRocket|rbDrag)$/, v = new THREE.Vector3(), FT = 1 / 3;
interface Hit { move: string; down: number; k: number; who: string; frames: number; worst: number; when: string; off: number; past: string; end: string }
const ALL = own.length ? own : ["ctMoss", "ctPickOne", "tkFwd", "clFlat", "rnVault", "thRocket", "rnHighStep", "rbDrag"];
const hits: Hit[] = []; let clock = 0;
const JOINTS = [BI.handp, BI.handn, BI.footp, BI.footn];
/** One down, from the snap; `film` = follow him from that step and take pictures. */
function down(p: number, film?: Hit): HTMLCanvasElement[] {
  const pics: HTMLCanvasElement[] = [], rnd = makeRng(9000 + p), run = p % 2 === 0, list = run ? RUN_PLAYS : PASS_PLAYS;
  const sim = new PlaySim({ off: L(p % 32), def: L((p * 5 + 3) % 32), play: list[p % list.length]!, look: p % 3 ? "zone" : "man", los: 20 + ((p * 7) % 60), rng: makeRng(100 + p), arcade: { o: 0, d: 0 } } as Any) as Any;
  const now = new Map<string, Hit>(), was = new Map<string, THREE.Vector3[]>();
  let jammed = false;
  const frame = () => {
    clock += 1 / 60;
    // (&loose=1: every other tackle knocks the ball out, half of them for good. &fourth=1: every third down is a fourth.)
    const ev = sim.events.splice(0) as string[], hit = q.get("loose") && p % 2 === 0 && sim.result && !sim.result.td ? ev.findIndex((x) => /^(run|pass|sack)$/.test(x)) : -1;
    if (hit >= 0) { if (p % 4 === 0) { sim.result = { ...sim.result, kind: "fum" }; ev[hit] = "fum"; } ev.splice(hit, 0, "fumble"); }
    // (&jam=1: passes only: at the snap the nearest corner gets his hands on a receiver, or misses him on every second one. &hit=1: whoever covers the man thrown to hits him as it arrives.)
    if (q.get("jam") && sim.phase === "live" && sim.t > 0.1 && !jammed) {
      let near = 9, pair = "";
      for (const w of sim.ents) for (const c of sim.ents) if (/^(WR|SLOT)/.test(w.role) && /^(CB|NB|S)/.test(c.role) && c.side === "d") { const f = Math.hypot(w.x - c.x, w.y - c.y); if (f < near) [near, pair] = [f, `${w.id}:${c.id}`]; }
      jammed = true;
      if (pair) { const [w, c] = pair.split(":").map((x) => sim.byId.get(x)); [c.x, c.y] = [w.x + 0.2, w.y + 1.35]; [c.vx, c.vy] = [0, 0]; ev.push(`jam:${pair}:${p % 4 === 3 ? "miss" : "hit"}`); if (p % 4 === 3) c.stun = 0.9; else w.slow = 0.55; }
    }
    const got = q.get("hit") ? ev.findIndex((x) => x === "catch" || x === "inc" || x.startsWith("snag")) : -1, tgt = sim.byId.get(sim.result?.target ?? sim.ball.held ?? "");
    if (got >= 0 && tgt && !(sim as Any).popped) {
      const c = sim.ents.filter((x: Any) => x.side === "d").sort((a: Any, b: Any) => Math.hypot(a.x - tgt.x, a.y - tgt.y) - Math.hypot(b.x - tgt.x, b.y - tgt.y))[0]!;
      (sim as Any).popped = true; sim.control(c.id); [c.x, c.y] = [tgt.x + 0.3, tgt.y - 0.9];
      ev.splice(got, 0, `oo:ball:${["hit", "swat", "pick"][(p >> 1) % 3]}:${ev[got] === "inc" ? 1 : 0}:2`);
    }
    if (q.get("fourth")) st.score(0, 0, p % 3 === 1 ? 4 : 1, 10);
    st.events(sim, ev);
    const him = film ? sim.byId.get(film.who) : null, r = film ? st.rigs.get(film.who) : null;
    const [fx, fy] = r?.root ? [r.root.position.x + him.x * 0 + HALF, -r.root.position.z] : [sim.ball.x, sim.ball.y];
    st.aim({ fx, fy, back: film ? N("back", 6.5) : 13, height: film ? N("high", 3.6) : 5.6, ahead: film ? 0.5 : 3, flip: false, lift: 0, speed: 20, orbit: film ? 0.7 : 0 }, 1 / 60, false);
    // (&alone=1: nobody else in the picture.)
    if (film && q.get("alone")) for (const [id, x] of st.rigs) if (x.root) x.root.visible = id === film.who;
    st.composer = show ? comp : null;
    st.frame(sim, kit, { clock, shake: 0, toGo: 10, side: "o", plain: false }, 1 / 60);
  };
  for (let i = 0; i < 14; i++) frame();
  sim.snap();
  for (let k = 0, after = 0; k < 900 && after < N("after", 210); k++) {
    if (sim.result) after++; else {
      if (q.get("favor") && !run && p % 4 === 1 && sim.phase === "live") { const w = [...sim.targets].sort((a: Any, b: Any) => b.y - a.y)[0]; if (sim.t > 1.7 && w) sim.throwAt(w.x + w.vx, Math.max(30, w.y + w.vy), "bullet", 0.6); }
      else if (q.get("hold") && !run && sim.phase === "live") { /* (&hold=1: he never throws, so somebody gets him.) */ } else if (run || sim.phase !== "run") botStep(sim); else cpuCarry(sim); if (sim.phase === "run" && rnd.next() < 0.015) sim.truck(); }
    sim.step(); show = !!film && k >= film.k - 6 && (k - film.k) % (film.move === "clFlat" ? 12 : N("gap", 6)) === 0 && pics.length < 10; frame();
    if (show) { const c = Object.assign(document.createElement("canvas"), { width: 190, height: 170 }); c.getContext("2d")!.drawImage(cv, 70, 30, 280, 250, 0, 0, 190, 170); pics.push(c); }
    if (film) continue;
    for (const e of sim.ents) {
      const r = st.rigs.get(e.id); if (!r?.ath) continue;
      const id: string = FIVE.test(r.doing) ? r.doing : !r.doing && sim.ball.held === e.id && r.ath.going > 0 ? (r.runs?.ways?.goSprint === "rnHighStep" ? "rnHighStep" : r.runs?.ways?.goRun === "rnVault" ? "rnVault" : "") : "";
      const hip = r.ath.bones[BI.hips].getWorldPosition(new THREE.Vector3());
      const at = JOINTS.map((b) => r.ath.bones[b].getWorldPosition(new THREE.Vector3()).sub(hip).divideScalar(r.tall)), o = was.get(e.id); was.set(e.id, at);
      let h = now.get(e.id);
      if (h && h.move !== id) { h.end = sim.result ? `${sim.result.kind} ${sim.result.yards ?? ""}` : "going on"; now.delete(e.id); h = undefined; }
      if (!id) continue;
      if (!h) { h = { move: id, down: p, k, who: e.id, frames: 0, worst: 0, when: "", off: 0, past: "", end: "" }; now.set(e.id, h); hits.push(h); }
      h.frames++; if (o) { const m = Math.max(...at.map((x, i) => x.distanceTo(o[i]!))); if (m > h.worst) [h.worst, h.when] = [m, `frame ${h.frames}, joint ${at.findIndex((x, i) => x.distanceTo(o[i]!) === m)}, through ${(r.through ?? 1).toFixed(2)}`]; }
      if (/^ct/.test(id) && sim.ball.held === e.id) h.off = Math.max(h.off, Math.min(...[0, 1].map((s) => (r.ath.palm(s, v), v.distanceTo(st.ball.position)))) / FT);
      if (/^(tk|sack|rbDrag)/.test(id) && !/[bcd]$/.test(id) && sim.result) h.past = `${sim.result.yards < 10 && -r.ath.bones[BI.head].getWorldPosition(v).z > 10.05 ? "OVER THE LINE HE MISSED, " : ""}${(-r.ath.bones[BI.head].getWorldPosition(v).z - (sim.result.yards ?? 0)).toFixed(1)} yd past the spot, gained ${(sim.result.yards ?? 0).toFixed?.(1)}`;
    }
  }
  return pics;
}
// (&favor=1: only here, the rare ones are made likely, and every other pass is a long throw.)
if (q.get("favor")) for (const [m, s] of [["tkFwd", "tackle"], ["rbDrag", "tackle"], ["ctPickOne", "ball"], ["thRocket", "arm"], ["ctMoss", "contest"]] as const) (FOOTBALL as Map<string, unknown>).set(m, [s, 9]);
// (&downs=7,42: only those, instead of all of them from the first one on. &to=name: its own picture.)
const THESE = (q.get("downs") ?? "").split(",").filter(Boolean).map(Number);
for (const p of THESE.length ? THESE : Array.from({ length: N("n", 240) }, (_, i) => N("from", 0) + i)) { down(p); document.title = `down ${p}`; if (p % 3 === 0) await new Promise((ok) => setTimeout(ok)); }
const of = (m: string) => hits.filter((h) => h.move === m), rows: [string, HTMLCanvasElement[]][] = [];
for (const m of ALL) for (const h of of(m).filter((x) => x.frames > 12).slice(0, N("each", 2))) rows.push([`${m}, down ${h.down}, ${h.who}: ${h.past || h.end}`, down(h.down, h)]);
if (rows.length) {
  const c = Object.assign(document.createElement("canvas"), { width: 10 * 190, height: rows.length * 186 }), g = c.getContext("2d")!; g.fillStyle = "#000"; g.fillRect(0, 0, c.width, c.height); g.fillStyle = "#fff"; g.font = "12px sans-serif";
  rows.forEach(([t, l], k) => { g.fillText(t, 4, k * 186 + 12); l.forEach((x, i) => g.drawImage(x, i * 190, k * 186 + 16)); });
  await fetch(`/shot?name=critic/${q.get("to") ?? "badge"}`, { method: "POST", body: await new Promise<Blob>((ok) => c.toBlob((b) => ok(b!))) });
}
(window as Any).badge = Object.fromEntries(ALL.map((m) => [m, { times: of(m).length, "worst in a frame": +Math.max(0, ...of(m).map((h) => h.worst)).toFixed(3), "ball off his hands, ft": +Math.max(0, ...of(m).map((h) => h.off)).toFixed(2), seen: of(m).slice(0, 6).map((h) => `down ${h.down} ${h.who} ${h.frames} frames, ${h.worst.toFixed(2)} at ${h.when}, ${h.past || h.end}`) }]));
document.title = "done";
