// How good the movement is in real five-on-five play, as numbers: meter.html?s=60&seeds=1,2,3
// Nothing is drawn. For each seed the computer plays both teams; every joint is watched 60 times a second.
//  slide  how fast a foot on the floor travels (feet a second)      tip   how far a planted shoe is off flat (degrees)
//  (jerks are measured against where the game has put him: a player the game itself moves in one step is not counted)
//  jerks  a hand, foot or head changing speed impossibly fast, for each player and minute, by what he was doing
//  gap    from his nearest palm to the ball's skin while he holds it (inches)
// The answer is in window.meter and on the page.
// &rules=1: by the arcade game's own rules, as the real screens play it (&arcade=1 is only the look).
import * as THREE from "three";
import { arcadeReady, Court3D } from "@/components/rebuild/nba/gameday/court3d";
import { BI, loadAthletes } from "@/components/rebuild/athlete/athlete";
import { JOINTS } from "@/components/rebuild/athlete/athlete-data";
import { want } from "@/components/rebuild/athlete/packs";
import { PACKS } from "@/components/rebuild/athlete/packs/index";
import { HoopSim, MOVES } from "@/lib/rebuild/nba/play/sim";
import { CT } from "@/lib/rebuild/nba/play/court";
const q = new URLSearchParams(location.search), secs = Number(q.get("s") ?? 60), seeds = (q.get("seeds") ?? "1,2,3").split(",").map(Number);
await Promise.all([loadAthletes("nba"), arcadeReady()]);
if (q.get("new")) { const { loadHero } = await import("@/components/rebuild/athlete/hero"); await Promise.all([loadHero(1), loadHero(2)]); }
// (The catalogue from the start, not five seconds in; &packs=0 leaves it out.)
if (q.get("packs") !== "0") await Promise.all((Object.keys(PACKS) as (keyof typeof PACKS)[]).filter((p) => p.startsWith("nba-")).map((p) => want(p)));
const man = (i: number) => ({ id: "c" + i, n: "M Player", j: String(4 + i * 3), p: ["PG", "SG", "SF", "PF", "C"][i % 5], ht: 74 + (i % 5) * 3, wt: 190 + (i % 5) * 18, a: new Proxy({}, { get: () => Number(q.get("r") ?? 78), has: () => true }), td: { us: 50, t3: 40, rim: Number(q.get("rim") ?? 60), fd: 50 } });
const kits = [{ c: "#8a1538", c2: "#f4f4f2", ab: "MOR", city: "Morristown", name: "Morris" }, { c: "#1d4f91", c2: "#f4f4f2", ab: "HAR", city: "Harbor", name: "Harbor" }] as [never, never];
const court = new Court3D(document.getElementById("c") as HTMLCanvasElement, kits[0], kits[1]);
court.resize(320, 180);
const WATCH = [["hand", BI.handp], ["hand", BI.handn], ["foot", BI.footp], ["foot", BI.footn], ["head", BI.head]] as const;
const FEET = [[BI.footp, BI.toep], [BI.footn, BI.toen]] as const;
const flatSide = FEET.map(([f, t]) => { const d = new THREE.Vector3(JOINTS[t]![0] - JOINTS[f]![0], 0, JOINTS[t]![2] - JOINTS[f]![2]).normalize(); return new THREE.Vector3(0, 1, 0).cross(d); });
const v = new THREE.Vector3(), w = new THREE.Vector3(), Q = new THREE.Quaternion();
// slideBy: how many looks at a foot on the floor, and how fast it went, by what he was doing (held: he means it to stay).
const by: Record<string, [number, number]> = {};
/** The same gap by how long he has been at it (steps). */
const when: Record<string, [number, number]> = {};
// &feet=1: every look at a planted foot, in window.feet (speed, way, stop, cut, go, turning, drawn aside, defender, ball, twist, ft/s it slid).
const feet: number[][] = []; (window as any).feet = feet;
const slide: number[] = [], tip: number[] = [], gap: Record<string, number[]> = {}, jerks: Record<string, Record<string, number>> = {}, time: Record<string, number> = {}, worst: { g: number; seed: number; t: number; who: number; part: string; doing: string; on: string }[] = [];
// Dunks and layups one by one: how many of each, and which frame of the clip its jerks fall on (&r=88&rim=95&deep=1: many of them).
const each: Record<string, { n: number; at: Record<string, number> }> = {}; const lastOn: string[] = [];
const frameMs: number[] = [];
let ms = 0, frames = 0; const shots: Record<string, number> = {};
// guard=1: somebody plays the defense, so that the computer winds up, is walled off, is guessed wrong and has its passes and shots read.
const thumb = !!q.get("guard"), { cueFor } = await import("@/lib/rebuild/nba/play/arcade");
const plays: Record<string, number> = {};
const at = q.get("at")?.split(":").map(Number);
const guardIt = (sim: any, f: number, last: string) => {
  const T = sim.arc?.tell, me = sim.ents[sim.ctrl[1]]; if (!me) return last;
  const w = T?.k === "move" && T.t > 12 ? (T.n % 3 ? 1 : -1) : 0; sim.stick(1, w * (T?.dx ?? 0), w * (T?.dy ?? 0));
  const c = cueFor(sim, me), id = String(c.id);
  if (c.steal === 2 && id !== last) { sim.steal(1); return id; } if (c.big === 2 && id !== last) { sim.contest(1); return id; }
  if (f % 240 === 0) sim.swap(1); return last;
};
for (const seed of seeds) {
  const sim = new HoopSim({ seed, off: [0, 1, 2, 3, 4].map(man), def: [5, 6, 7, 8, 9].map(man), mode: "half", human: [false, thumb], ...(thumb || q.get("rules") === "1" ? { arcade: {} } : {}) } as never) as any; let seenId = "";
  const past = sim.ents.map(() => WATCH.map(() => [] as THREE.Vector3[])), toes = sim.ents.map(() => FEET.map(() => new THREE.Vector3())), was: string[] = [], had: string[] = [];
  let quiet = 30;
  for (let f = 0; f < secs * 60; f++) {
    if (thumb) seenId = guardIt(sim, f, seenId);
    sim.step(); court.events(sim, sim.events.splice(0));
    const a = performance.now(); court.frame(sim, kits, 1 / 60, 0, false); const took = performance.now() - a; ms += took; frameMs.push(took); frames++;
    const moved = sim.ents.some((e: any, i: number) => { const p = (court as any).rigs[i]; const x = p.root.position; const k = p.__x && Math.hypot(p.__x[0] - x.x, p.__x[1] - x.z) > 2; p.__x = [x.x, x.z]; return k; });
    if (moved) quiet = 12; else quiet--;
    sim.ents.forEach((e: any, i: number) => {
      const rig = (court as any).rigs[i], ath = rig.ath; if (!ath) return;
      const has = sim.ball.state === "held" && sim.ball.holder === i;
      if (thumb) { const id = ath.playing ?? ""; if (id !== rig.__on) { if (id) plays[id] = (plays[id] ?? 0) + 1; rig.__was = rig.__on || "-"; rig.__n = 0; } rig.__n++; rig.__on = id; }
      const doing = thumb && /^([tx]_|g_s|c_pick|s_tip|e_fire)/.test(ath.playing ?? "") ? ath.playing! : e.shot ? e.shot.kind : e.since < 40 && had[i] ? "after " + had[i] : has ? (e.mv > 0 ? "move " + MOVES[e.mk] : e.caught < 20 ? "catch" : "dribble") : e.stun > 0 ? "beaten" : e.jump > 0 || e.z > 0.05 ? "jump" : e.side === 1 ? "defense" : "off ball";
      if (e.shot && !was[i]?.startsWith(e.shot.kind)) shots[e.shot.kind] = (shots[e.shot.kind] ?? 0) + 1;
      if (e.shot) had[i] = e.shot.kind; else if (e.since > 40) had[i] = "";
      was[i] = doing; time[doing] = (time[doing] ?? 0) + 1 / 3600;
      ath.root.updateMatrixWorld(true);
      const H = rig.H, on = String(ath.playing ?? ""), fin = /^[dljf]_/.test(on);
      if (fin && lastOn[i] !== on) (each[on] ??= { n: 0, at: {} }).n++;
      lastOn[i] = on;
      // at=seed:second:man writes down every frame around that moment.
      if (at && at[0] === seed && at[2] === i && Math.abs(f / 60 - at[1]!) < 0.12) { const P = (n: number) => ath.bones[n].getWorldPosition(new THREE.Vector3()).sub(rig.root.position).toArray().map((x: number) => x.toFixed(2)).join(" "); const T = sim.arc?.tell; ((window as any).trail ??= []).push([f, ath.playing ?? "-", ath.inMove.toFixed(2), "mir" + !!ath.one?.mirror, "hand" + ath.hand, "tell" + (T ? [T.n, T.k, T.t, T.T, T.e] : "-"), "L " + P(BI.handp), "R " + P(BI.handn), "yaw" + rig.yaw.toFixed(2), "g" + ath.holding(), "on" + rig.onBallK.map((x: number) => x.toFixed(2)), "K" + rig.ballK.toFixed(2), "hold" + rig.wholeK.toFixed(2), "ball " + rig.ballPos.clone().sub(rig.root.position).toArray().map((x: number) => x.toFixed(2)).join(" "), e.act, e.mv, "toes " + P(BI.toep) + " / " + P(BI.toen), "up " + rig.root.position.y.toFixed(2), "z " + e.z.toFixed(2), "shotF " + (rig.shotF ?? 0).toFixed(1)].join(" | ")); }
      WATCH.forEach(([part, b], k) => {
        const h = past[i][k]; h.push(ath.bones[b].getWorldPosition(new THREE.Vector3()).sub(rig.root.position)); if (h.length > 4) h.shift();
        if (h.length < 4 || quiet > 0) return;
        // Change of speed from one frame to the next, against the frame before that.
        const g = v.copy(h[3]).sub(h[2]).sub(w.copy(h[2]).sub(h[1])).length() * 3600;
        if (g > 2200) { if (fin) { const k = part + " " + Math.round(rig.shotF) + (e.shot ? "" : " out") + (rig.rimHold ? " hang" : ""); each[on]!.at[k] = (each[on]!.at[k] ?? 0) + 1; }
          (jerks[doing] ??= {})[part] = (jerks[doing]![part] ?? 0) + 1; worst.push({ g: Math.round(g), seed, t: +(f / 60).toFixed(2), who: i, part, doing, on: `${ath.playing ?? "-"}${thumb ? ` u${ath.inMove.toFixed(2)} tell ${sim.arc?.tell?.t ?? "-"} caught ${e.caught} going ${rig.going.toFixed(0)} before ${rig.__was} ${rig.__n}` : ""}${e.stun > 0 ? " stun" + e.stun : ""} arms ${(rig.armR as number).toFixed(1)}/${(rig.armL as number).toFixed(1)} bit ${rig.bit?.k ?? "-"} inc ${(court as any).ctx.incoming >= 0} mw ${(rig.mw as number).toFixed(1)}` }); }
      });
      FEET.forEach(([ft, to], k) => {
        const p = ath.bones[to].getWorldPosition(v), o = toes[i][k];
        if (e.z < 0.02 && p.y < 0.024 * H && o.y < 0.024 * H && quiet <= 0) {
          slide.push(Math.hypot(p.x - o.x, p.z - o.z) * 60);
          { const b = by[`${ath.playing ? 'move' : has ? 'ball' : rig.ath.going > 2 ? 'run' : rig.ath.going > 0.7 ? 'jog' : rig.ath.going > 0.1 ? 'step' : 'still'}${ath.held[k] ? ' held' : ''}`] ??= [0, 0]; b[0]++; b[1] += Math.hypot(p.x - o.x, p.z - o.z) * 60; }
          if (q.get("feet") && ath.held[k] && !ath.playing) { const W = ath.strides, y = rig.root.rotation.y, A = rig.aside; feet.push([rig.ath.going, Math.atan2(rig.ath.strides?.vl ?? 0, rig.ath.strides?.vf ?? 0), W?.stop.x ?? 0, W?.cut.x ?? 0, W?.go.x ?? 0, (y - (rig.__y ?? y)) * 60, Math.hypot(A.x - (rig.__a?.[0] ?? A.x), A.z - (rig.__a?.[1] ?? A.z)) * 60, e.side === 1 ? 1 : 0, has ? 1 : 0, ath.twist, Math.hypot(p.x - o.x, p.z - o.z) * 60, seed, f, i, k]); }
          tip.push(Math.abs(THREE.MathUtils.radToDeg(Math.asin(THREE.MathUtils.clamp(w.copy(flatSide[k]!).applyQuaternion(ath.bones[ft].getWorldQuaternion(Q)).y, -1, 1)))));
        }
        o.copy(p);
      });
      rig.__y = rig.root.rotation.y; rig.__a = [rig.aside.x, rig.aside.z];
      if (has && quiet <= 0) { const r = [0, 1].map((s) => ath.palm(s, v).distanceTo(rig.ballPos) - CT.ballR); if (doing !== "dribble" && !doing.startsWith("move")) { (gap[doing] ??= []).push(Math.min(...r) * 12); const k = `${doing} ${e.shot ? String(Math.floor(e.shot.t / 4) * 4).padStart(2, "0") : "c" + String(Math.floor(e.caught / 3) * 3).padStart(2, "0")}`; const w = (when[k] ??= [0, 0]); w[0]++; w[1] += Math.min(...r) * 12; } }
    });
  }
}
const mean = (a: number[]) => +(a.reduce((x, y) => x + y, 0) / Math.max(1, a.length)).toFixed(2), pct = (a: number[], p: number) => +([...a].sort((x, y) => x - y)[Math.floor(a.length * p)] ?? 0).toFixed(2);
const perMove = Object.fromEntries(Object.entries(each).map(([k, o]) => [k, { n: o.n, jerksEach: +(Object.values(o.at).reduce((a, b) => a + b, 0) / o.n).toFixed(2), at: Object.entries(o.at).sort((a, b) => b[1] - a[1]).slice(0, 6).map((x) => x.join(" x")).join(", ") }]));
const out = q.get("deep") ? { perMove, jerksAll: +(Object.values(jerks).flatMap((o) => Object.values(o)).reduce((a, b) => a + b, 0) / Object.values(time).reduce((a, b) => a + b, 0)).toFixed(1), shots } : { gapWhen: Object.fromEntries(Object.entries(when).sort().map(([k, [n, t]]) => [k, [n, +(t / n).toFixed(1)]])), slideBy: Object.fromEntries(Object.entries(by).map(([k, [n, t]]) => [k, [n, +(t / n).toFixed(2)]])), slide: [mean(slide), pct(slide, 0.95)], tip: [mean(tip), pct(tip, 0.95)], gap: Object.fromEntries(Object.entries(gap).map(([k, a]) => [k, [mean(a), pct(a, 0.95)]])), jerks: Object.fromEntries(Object.entries(jerks).map(([k, o]) => [k, Object.fromEntries(Object.entries(o).map(([p, n]) => [p, +(n / time[k]!).toFixed(1)]))])), jerksAll: +(Object.values(jerks).flatMap((o) => Object.values(o)).reduce((a, b) => a + b, 0) / Object.values(time).reduce((a, b) => a + b, 0)).toFixed(1), shots, msAFrame: +(ms / frames).toFixed(2), msUsual: pct(frameMs, 0.5), msSlow: pct(frameMs, 0.99), msWorst: [...frameMs].sort((x, y) => y - x).slice(0, 6).map(Math.round), worst: Object.values(worst.sort((a, b) => b.g - a.g).reduce((o: Record<string, typeof worst>, x) => { const k = x.doing + x.part; if ((o[k] ??= []).length < 3 && !o[k]!.some((y) => y.seed === x.seed && y.who === x.who && Math.abs(y.t - x.t) < 1)) o[k]!.push(x); return o; }, {})).flat().map((x) => `${x.doing} ${x.part} ${x.g} seed ${x.seed} t ${x.t} who ${x.who} on ${x.on}`) };
(window as any).meter = out; (window as any).plays = plays; document.body.append(Object.assign(document.createElement("pre"), { textContent: JSON.stringify(out, null, 1), style: "color:#fff" })); document.title = "done";
