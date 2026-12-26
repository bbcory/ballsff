// What men do once a play is over: /football/ends.html?arcade=1&end=gain|stop|drop|pick|sack|score&k=0&save=critic/end-gain (&every=0.35&secs=2.8&cols=4)
// &count=1 draws nothing and counts instead, over &n=20 downs: how much of the first &secs a man stands like a post, who walks through whom,
// who does what the man beside him does, who keeps his feet planted (whatever his arms do) and for how long, and anybody left up in the air or
// stuck in a catch. &kinds=pick,swat,away,fum&per=4 goes looking for that many of each instead. The answer is in window.ends.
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
await Promise.all([loadAthletes("nfl"), loadHero(1, true), loadHero(2, true), ...["stances", "quarterback", "runs", "jukes", "line", "tackles", "routes", "catches", "coverage", "cheer", "after"].map((p) => want(`nfl-${p}` as PackId))]);
const save = (newSave as Any)(pack, 6, 0, 3), L = (t: number) => lineupFrom(autoDepth(rosterOf(save, t)), rosterOf(save, t));
const down = (p: number) => {
  const run = p % 2 === 1, list = run ? RUN_PLAYS : PASS_PLAYS, near = p % 5 === 4;
  const sim = new PlaySim({ off: L(p % 32), def: L((p * 5 + 3) % 32), play: list[p % list.length]!, look: p % 3 ? "zone" : "man", los: near ? 94 : 20 + ((p * 7) % 60), rng: makeRng(100 + p), arcade: { o: 0, d: 0 } } as Any) as Any;
  return { sim, run };
};
const step = ({ sim, run }: Any) => { if (!sim.result) (run || sim.phase !== "run" ? botStep : cpuCarry)(sim); sim.step(); };
const kind = (r: Any) => (!r ? "" : r.td ? "score" : r.kind === "int" ? "pick" : r.kind === "sack" ? "sack" : r.kind === "inc" || r.kind === "away" ? "drop" : r.yards >= 10 ? "gain" : r.yards <= 1 ? "stop" : "some");
/** The same, closer: a ball knocked away, one nobody was near, a fumble. */
const fine = (r: Any) => (!r ? "" : r.kind === "away" ? "away" : r.kind === "inc" ? (r.by ? "swat" : r.target ? "miss" : "away") : /fum/.test(r.kind) ? "fum" : kind(r));
const count = q.has("count"), [W, H] = count ? [96, 64] : [844, 390], Z = N("z", 0.6), cv = document.getElementById("g") as HTMLCanvasElement;
const st = new Stage(cv) as Any; st.resize(W, H, 1);
const kit = { oc: "#1d3f8f", oc2: "#f2c230", dc: "#7a1230", ez: "#1d3f8f", ezName: "HOME" } as Any;
const secs = N("secs", 2.8), v = new THREE.Vector3();
let clock = 0;
const frame = (sim: Any, back = 13) => {
  clock += 1 / 60;
  st.events(sim, sim.events.splice(0));
  st.aim({ fx: sim.ball.x, fy: sim.ball.y, back, height: 5.6, ahead: 3, flip: false, lift: 0, speed: 6, orbit: 0 }, 1 / 60, false);
  st.frame(sim, kit, { clock, shake: 0, toGo: 10, side: "o", plain: true }, 1 / 60);
};
if (count) {
  const draw = st.renderer.render; void draw; st.renderer.render = () => {}; st.composer = null;
  const got = { clinch: 0, locked: 0, long: [] as [number, string][], downs: 0, looks: 0, post: 0, through: [] as string[], same: 0, pairs: 0, planted: [] as [number, string][], airborne: [] as string[], went: [] as string[], nowhere: [] as string[], trail: [] as string[], hung: [] as string[], stuck: [] as string[], ends: {} as Record<string, number> };
  const list: number[] = [];
  if (q.has("kinds")) {
    const left = new Map(q.get("kinds")!.split(",").map((k) => [k, N("per", 4)]));
    for (let p = N("from", 0); p < N("from", 0) + 700 && [...left.values()].some((x) => x > 0); p++) { const d = down(p); d.sim.snap(); for (let k = 0; !d.sim.result && k < 900; k++) step(d); const f = fine(d.sim.result), l = left.get(f) ?? 0; if (l > 0) left.set(f, l - 1), list.push(p); }
  } else for (let p = N("from", 0); p < N("from", 0) + N("n", 20); p++) list.push(p);
  for (const p of list) {
    const d = down(p), { sim } = d;
    for (let i = 0; i < 40; i++) frame(sim);
    sim.snap();
    // (While it is still going: a man in the air or reaching for a ball that is long gone.)
    const aloft = new Map<string, number>(), reach = new Map<string, number>();
    for (let k = 0; !sim.result && k < 900; k++) {
      const was = sim.phase; step(d); frame(sim);
      const flying = sim.phase === "air";
      for (const e of sim.ents) {
        const r = st.rigs.get(e.id); r.ath.bones[0].getWorldPosition(v);
        if (was === "air" && sim.phase === "ret" && e.side === "o" && (r.grab || r.taking)) got.went.push(`down ${p} ${e.role} ${r.doing || "-"} ${(v.y / r.ath.H).toFixed(2)}`);
        const a = v.y / r.ath.H > 0.66 ? (aloft.get(e.id) ?? 0) + 1 : 0; aloft.set(e.id, a);
        if (a === 60) got.hung.push(`down ${p} during ${sim.phase} ${e.role} ${r.doing || "-"}`);
        const g = !flying && sim.ball.held !== e.id && r.grab && r.grab.t < 0 ? (reach.get(e.id) ?? 0) + 1 : 0; reach.set(e.id, g);
        if (g === 60) got.stuck.push(`down ${p} during ${sim.phase} ${e.role} ${r.doing || "-"}`);
      }
    }
    if (!sim.result) continue;
    const end = q.has("kinds") ? fine(sim.result) : kind(sim.result); got.ends[end] = (got.ends[end] ?? 0) + 1; got.downs++;
    const was = new Map<string, number[]>(); const met = new Set<string>();
    const feet = new Map<string, { t: number; most: number; how: Set<string>; best: string }>(), air = new Map<string, number>();
    for (const e of sim.ents) { const r = st.rigs.get(e.id); r.ath.bones[0].getWorldPosition(v); if (v.y / r.ath.H > 0.66) got.airborne.push(`down ${p} ${end} ${e.role} ${r.doing || "-"}`); }
    // Who was in a block when it was blown dead: how long he goes on sideways or backwards with that man at arm's length.
    const block = new Map<string, { foe: string; last: number; t: number; was: number[] | null; how: string }>();
    for (const e of sim.ents) { const r = st.rigs.get(e.id); if (r.locked && !r.lying && e.pose !== "down") block.set(e.id, { foe: r.locked, last: 0, t: 0, was: null, how: "" }); }
    got.locked += block.size;
    const spots = new Map<string, number[][]>(); for (const e of sim.ents) spots.set(e.id, []);
    for (let f = 0; f < secs * 60; f++) {
      step(d); frame(sim);
      const now = sim.ents.map((e: Any) => { const r = st.rigs.get(e.id); r.ath.bones[0].getWorldPosition(v); return { e, r, x: v.x, z: v.z, up: v.y / r.ath.H, lies: r.lying || (e.pose === "down" && !r.risen) }; });
      for (const [id, b] of block) {
        const [r, o] = [st.rigs.get(id), st.rigs.get(b.foe)];
        const at = [r.spot[0], r.spot[1]], w = b.was; b.was = at;
        // (Once he has let go it is over: they may well meet again on their way.)
        if (!w || !o || r.lying || f - b.last > 15) continue;
        const [vx, vy] = [(at[0]! - w[0]!) * 60, (at[1]! - w[1]!) * 60], off = Math.abs(Math.atan2(Math.sin(Math.atan2(vx, vy) - r.heading), Math.cos(Math.atan2(vx, vy) - r.heading)));
        if (Math.hypot(vx, vy) > 0.9 && off > 0.8 && Math.hypot(o.spot[0] - at[0]!, o.spot[1] - at[1]!) < 2) { b.t++; b.last = f; b.how = r.doing || r.held?.id || "-"; if (f > 30) got.clinch++; }
      }
      for (const a of now) {
        // (Where he is on the grass, not how he sways.)
        if (a.lies) spots.set(a.e.id, []); else spots.get(a.e.id)!.push([a.r.spot[0], a.r.spot[1]]);
        if (q.get("trail") === String(p) && f % 15 === 0 && Math.hypot(a.r.spot[0] - sim.ball.x, a.r.spot[1] - sim.ball.y) < N("wide", 6)) got.trail.push(`${(f / 60).toFixed(2)} ${a.e.role} ${a.r.spot.map((n: number) => n.toFixed(1)).join(",")} ${a.r.doing || "-"} lap ${a.r.lap} amble ${a.r.amble} mood ${a.r.mood} back ${a.r.back ? [a.r.back.x.toFixed(1), a.r.back.y.toFixed(1), a.r.back.pace?.toFixed(1)] : "-"} give ${a.r.give.map((n: number) => n.toFixed(1))} pair ${st.pair ? [st.pair.a, st.pair.b].includes(a.e.id) : "-"}`);
        const o = was.get(a.e.id), fast = o ? Math.hypot(a.x - o[0]!, a.z - o[1]!) * 60 : 9; was.set(a.e.id, [a.x, a.z]);
        if (f > 6 && !a.lies) { got.looks++; if (fast < 0.35 && !a.r.doing) got.post++; }
        const g = feet.get(a.e.id) ?? { t: 0, most: 0, how: new Set<string>(), best: "" }; feet.set(a.e.id, g);
        if (f > 6 && !a.lies && fast < 0.35 && !/^up/.test(a.r.doing)) { g.t++; g.how.add(a.r.doing || a.r.held?.id || "-"); if (g.t > g.most) g.most = g.t, g.best = [...g.how].join("+"); } else if (fast > 0.6 || a.lies) g.t = 0, g.how.clear();
        // (A jump is over in half a second.)
        air.set(a.e.id, a.up > 0.66 ? (air.get(a.e.id) ?? 0) + 1 : 0);
        if (air.get(a.e.id)! > 45) got.hung.push(`down ${p} ${end} ${a.e.role} ${a.r.doing || "-"} ${(f / 60).toFixed(1)} s`);
        if (f > 100 && a.r.grab && a.r.grab.t < 0) got.stuck.push(`down ${p} ${end} ${a.e.role} ${a.r.doing}`);
        for (const b of now) if (a.e.id < b.e.id && !a.lies && !b.lies) {
          const near = Math.hypot(a.x - b.x, a.z - b.z);
          if (f > 40 && near < 0.55 && !met.has(a.e.id + b.e.id)) met.add(a.e.id + b.e.id), got.through.push(`down ${p} ${end} ${a.e.role}/${b.e.role} ${near.toFixed(2)} yd ${(f / 60).toFixed(1)} s ${a.r.doing || "-"}/${b.r.doing || "-"}`);
          if (near < 5 && a.r.doing && b.r.doing) { got.pairs++; if (a.r.doing === b.r.doing && !/^(clHigh|clLow|clBump|clHip|clHug|up)/.test(a.r.doing)) got.same++; }
        }
      }
    }
    for (const [id, b] of block) if (b.last > 30) got.long.push([b.last / 60, `down ${p} ${end} ${sim.byId.get(id).role}/${sim.byId.get(b.foe)?.role} until ${(b.last / 60).toFixed(1)} s ${b.how}`]);
    for (const e of sim.ents) { const s = spots.get(e.id)!, a = s[0], b = s[s.length - 1]; if (a && b && s.length > 110 && Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!) < 1) got.nowhere.push(`down ${p} ${end} ${e.role} ${(s.length / 60).toFixed(1)} s ${Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!).toFixed(1)} yd ${st.rigs.get(e.id).doing || "-"}`); }
    for (const e of sim.ents) { const g = feet.get(e.id)!; if (g.most > 0) got.planted.push([g.most / 60, `down ${p} ${end} ${e.role} ${(g.most / 60).toFixed(1)} s ${g.best}`]); }
  }
  got.planted.sort((a, b) => b[0] - a[0]);
  const men = got.downs * 22;
  got.long.sort((a, b) => b[0] - a[0]);
  const out = { "in a block at the whistle": got.locked, "of them still drifting with him after 0.5 s": got.long.length, "man-seconds of that": +(got.clinch / 60).toFixed(1), drifting: got.long.slice(0, 14).map(([, x]) => x), "planted over 1 s %": +((100 * got.planted.filter(([s]) => s > 1).length) / men).toFixed(1), "over 1.8 s %": +((100 * got.planted.filter(([s]) => s > 1.8).length) / men).toFixed(1), worst: got.planted.slice(0, N("list", 24)).map(([, s]) => s), airborne: got.airborne, "receivers going for a picked ball": got.went, "gone nowhere %": +((100 * got.nowhere.length) / men).toFixed(1), nowhere: got.nowhere.slice(0, 30), trail: got.trail, downs: got.downs, ends: got.ends, "standing like a post %": +((100 * got.post) / got.looks).toFixed(1), "same as his neighbor %": +((100 * got.same) / Math.max(1, got.pairs)).toFixed(1), through: got.through, hung: [...new Set(got.hung)].slice(0, 12), stuck: [...new Set(got.stuck)].slice(0, 12) };
  (window as Any).ends = out; document.title = "done";
} else {
  // Find the k-th down that ends that way without drawing it, then play it again and film.
  let left = N("k", 0), p = 0;
  for (; p < 400; p++) { const d = down(p); d.sim.snap(); for (let k = 0; !d.sim.result && k < 900; k++) step(d); if (kind(d.sim.result) === (q.get("end") ?? "gain") && left-- === 0) break; }
  const d = down(p), { sim } = d, every = Math.round(N("every", 0.35) * 60), pics: [string, HTMLCanvasElement][] = [];
  for (let i = 0; i < 40; i++) frame(sim);
  sim.snap();
  for (let k = 0; !sim.result && k < 900; k++) step(d), frame(sim, N("back", 13));
  for (let f = 0; f <= secs * 60; f++) {
    if (f % every === 0) { const c = document.createElement("canvas"); [c.width, c.height] = [W, H]; c.getContext("2d")!.drawImage(cv, 0, 0, W, H); pics.push([(f / 60).toFixed(2), c]); }
    step(d); frame(sim, N("back", 13));
  }
  const cols = N("cols", 3), c = document.createElement("canvas"), x = c.getContext("2d")!;
  [c.width, c.height] = [cols * W * Z, Math.ceil(pics.length / cols) * (H * Z + 18)]; x.fillStyle = "#fff"; x.font = "14px monospace";
  pics.forEach(([t, pic], i) => { const X = (i % cols) * W * Z, Y = Math.floor(i / cols) * (H * Z + 18); x.fillText(`${q.get("end")} (down ${p}, ${sim.result?.kind} ${sim.result?.yards})  +${t} s`, X + 4, Y + 13); x.drawImage(pic, X, Y + 18, W * Z, H * Z); });
  await fetch(`/shot?name=${q.get("save") ?? "critic/end"}`, { method: "POST", body: await new Promise<Blob>((ok) => c.toBlob((b) => ok(b!))) });
  document.title = `done down ${p}`;
}
