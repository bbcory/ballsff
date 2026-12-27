// The real court, five on five by itself, with the created player as one of them: /court.html?new=1&at=2,5,8&name=x
// at = seconds into play to take pictures; near=1 brings the camera to him.
// arcade=1 the arcade building; look=new|classic today's two pictures; w, h, dpr the screen (844x390 at 2 = a phone);
// game=1 a whole game, home (team 0) against visitors; kit=0..3 the colors; q=0..3 as if the phone had stepped down;
// at also takes dunk, three (the next one the home team makes) and win; ax, ay, az, lx, ly, lz put the camera somewhere.
// When it is done the page's title says so and window.lab has the numbers and the court itself.
import { Court3D } from "@/components/rebuild/nba/gameday/court3d";
import * as courtMod from "@/components/rebuild/nba/gameday/court3d";
import { setNewPicture } from "@/components/rebuild/nba/gameday/look";
import { loadAthletes } from "@/components/rebuild/athlete/athlete";
import { loadHero } from "@/components/rebuild/athlete/hero";
import { HoopSim } from "@/lib/rebuild/nba/play/sim";
import type { PPlayer } from "@/lib/rebuild/nba/play/sim";
const q = new URLSearchParams(location.search);
const num = (k: string, d: number) => Number(q.get(k) ?? d);
if (q.get("dpr")) Object.defineProperty(window, "devicePixelRatio", { value: num("dpr", 1), configurable: true });
for (const k of ["bb-hoop-quality", "bb-hoop-quality-new", "bb-hoop-quality-arcade2"]) localStorage.removeItem(k);
setNewPicture(q.get("look") !== "classic");
const ready = (courtMod as { arcadeReady?: () => Promise<unknown> }).arcadeReady;
await Promise.all([loadAthletes("nba"), ready?.()]);
if (q.get("new")) await Promise.all([loadHero(1), loadHero(2)]);
const names = ["Holloway", "Pruitt", "Lang", "Osei", "Tran", "Beck", "Dorsey", "Whit", "Amari", "Cole"];
const man = (i: number): PPlayer => ({ id: "c" + i, n: "M " + names[i], j: String(4 + i * 3), p: "SG", ht: 76 + (i % 5) * 2, wt: 205 + (i % 5) * 12, a: new Proxy({}, { get: () => 75, has: () => true }), td: { us: 50, t3: 50, rim: 50, fd: 50 }, ...(i === 0 ? { look: { skin: "#8d5a3c", hair: { style: "short", color: "#15100d" }, face: { style: "stubble", color: "#15100d" }, shoe: "#f4f4f2" } } : {}) }) as unknown as PPlayer;
const POS = ["PG", "SG", "SF", "PF", "C"] as const;
const roster = (tag: string): PPlayer[] =>
  POS.map((p, k) => {
    const v = 86 - ((k * 3) % 7);
    return { id: tag + p, n: `M ${names[k + (tag === "a" ? 5 : 0)]}`, j: String(3 + k * 7), p, ht: 75 + k * 2, wt: 188 + k * 18, a: { ins: v, mid: v, tp: v, ft: v, hnd: v - k * 3, pas: v, orb: v, drb: v, idf: 70, pdf: 70, stl: 70, blk: 70, ath: v, iq: v }, td: { us: 50, t3: 40, rim: 80, fd: 50 } } as PPlayer;
  });
const sim = q.get("game")
  ? new HoopSim({ seed: num("seed", 3), off: [], teams: [roster("h"), roster("a")], mode: "game", quarter: 4, human: [false, false] })
  : new HoopSim({ seed: num("seed", 5), off: [0, 1, 2, 3, 4].map(man), def: [5, 6, 7, 8, 9].map(man), mode: "half", human: [false, false] });
const TEAMS = [
  { c: "#8a1538", c2: "#f4f4f2", ab: "MOR", city: "Morristown", name: "Morris" },
  { c: "#1d4f91", c2: "#f4f4f2", ab: "HAR", city: "Harbor", name: "Harbor" },
  { c: "#0c0c0e", c2: "#f7b500", ab: "KST", city: "Kingston", name: "Kings Row" },
  { c: "#0b6b3a", c2: "#f2d04a", ab: "OAK", city: "Oakford", name: "Timber" },
];
const kit = num("kit", 0);
const kits = [TEAMS[kit], TEAMS[(kit + 1) % 4]] as [never, never];
const cv = document.getElementById("c") as HTMLCanvasElement;
const W = num("w", 1280), H = num("h", 720);
cv.style.width = W + "px";
cv.style.height = H + "px";
const court = new Court3D(cv, kits[0], q.get("gym") ? undefined : kits[1]);
court.resize(W, H);
type Inside = { renderer: { info: { autoReset: boolean; reset(): void; render: { calls: number; triangles: number } } }; stepDown(): void; react(s: HoopSim, e: unknown): void };
const inside = court as unknown as Inside;
for (let i = 0; i < num("q", 0); i++) inside.stepDown();
const info = inside.renderer.info;
info.autoReset = false;
// late=1: the last minute of a close one.
if (q.get("late")) Object.assign(sim, { q: 4, gclock: 58 * 60, score: [88, 87] });
let t = 0, sum = 0, n = 0, seen = 0;
const step = (draw: boolean) => {
  sim.step();
  t += 1 / 60;
  const fresh = sim.events.slice(seen);
  seen = sim.events.length;
  court.events(sim, fresh);
  const a = performance.now();
  info.reset();
  court.frame(sim, kits, 1 / 60, q.get("ball") ? (sim.handler()?.i ?? 0) : 0, draw);
  (sum += performance.now() - a, n++);
  return fresh;
};
const shot = async (name: string) => {
  const b = await new Promise<Blob | null>((ok) => cv.toBlob(ok));
  await fetch(`/shot?name=${name}`, { method: "POST", body: b });
};
// tall=near:46,far:80 tries other settings of the upright camera.
for (const kv of (q.get("tall") ?? "").split(",").filter(Boolean)) Object.assign((court as unknown as { tall: { set: Record<string, number> } }).tall.set, { [kv.split(":")[0]!]: Number(kv.split(":")[1]) });
if (q.get("tall")) court.resize(W, H);
/** measure=60: that many seconds of play from each of four seeds, nothing drawn: how big he is and who leaves the picture. */
if (q.get("measure")) {
  type Row = { n: number; size: number; me: number; ball: number; rim: number; open: number; opens: number; mate: number; mates: number };
  const rows: Record<string, Row> = {};
  // Clear of the very edge, in shares of the screen. (On the test page the top holds a small bar.)
  const seen3 = (p: [number, number] | null, m = 0) => !!p && p[0] > W * m && p[0] < W * (1 - m) && p[1] > H * m && p[1] < H * (1 - m);
  let far = 0;
  let every = 0;
  let everyN = 0;
  let mid: number[] = [];
  let jerk = 0;
  for (const seed of [3, 12, 24, 28]) {
    const g = new HoopSim({ seed, off: [], teams: [roster("h"), roster("a")], mode: "game", quarter: 4, human: [false, false] });
    let old = 0;
    let was: [number, number] | null = null;
    let kept: (typeof g.ents)[number] | undefined;
    for (let i = 0; i < num("measure", 60) * 60; i++) {
      g.step();
      const evs = g.events.slice(old);
      old = g.events.length;
      const h = g.handler();
      const b = g.ball;
      // The man on the ball (side=def: whoever guards him), kept while a shot is up, the way a thumb would have it.
      const holder = (kept = h ?? (b.state === "pass" ? g.ents[b.to] : undefined) ?? kept ?? g.ents[0]!);
      const me = q.get("side") === "def" ? (g.ents.find((e) => e.side === 1 && e.man === holder.i) ?? holder) : holder;
      court.events(g, evs);
      court.frame(g, kits, 1 / 60, me.i, false);
      if (i < 180 || g.phase !== "live" || court.swinging) {
        was = null;
        continue;
      }
      const corner = g.ents.some((e) => e.side === 0 && e.y < 14 && Math.abs(e.x - 25) > 19);
      const kind = b.y > 47 ? "bringing it up" : b.state === "shot" ? "shot in the air" : b.y < 14 && Math.abs(b.x - 25) > 18 ? "ball in the corner" : corner ? "somebody in the corner" : "the rest";
      const r = (rows[kind] ??= { n: 0, size: 0, me: 0, ball: 0, rim: 0, open: 0, opens: 0, mate: 0, mates: 0 });
      const foot = court.project(me.x, me.y, me.z);
      const head = court.project(me.x, me.y, me.z + me.pl.ht / 12);
      const size = foot && head ? foot[1] - head[1] : 0;
      r.n++;
      r.size += size;
      mid.push(size);
      for (const e of g.ents) {
        const [a, z] = [court.project(e.x, e.y, 0), court.project(e.x, e.y, e.pl.ht / 12)];
        if (a && z && seen3(a)) (every += a[1] - z[1], everyN++);
      }
      if (!seen3(foot) || !seen3(head)) r.me++;
      if (!seen3(court.project(b.x, b.y, b.z))) r.ball++;
      if (!seen3(court.project(25, 5.25, 10))) r.rim++;
      for (const m of g.ents) {
        if (m.side !== 0 || m === holder) continue;
        const at = court.project(m.x, m.y, m.z + 3.2);
        const off = !seen3(at);
        const d = Math.hypot(m.x - 25, m.y - 5.25);
        r.mates++;
        if (off) r.mate++;
        if ((m.cut > 0 && d < 20 && g.beatHisMan(m)) || (d < 27 && g.openness(m) > 0.45)) {
          r.opens++;
          if (off) r.open++;
        }
      }
      // How fast the picture itself slides, by a spot on the floor.
      const spot = court.project(25, 19, 0);
      if (was && spot) {
        const v = Math.hypot(spot[0] - was[0], spot[1] - was[1]) * 60;
        jerk += v;
        far = Math.max(far, v);
      }
      was = spot;
    }
  }
  const all = Object.values(rows).reduce((t, r) => t + r.n, 0);
  const pc = (x: number, n: number) => `${((100 * x) / Math.max(1, n)).toFixed(1)}%`;
  mid = mid.sort((x, y) => x - y);
  Object.assign(window, { measured: { everybody: Math.round(every / everyN), size: `${Math.round(mid.reduce((x, y) => x + y, 0) / mid.length)} px (10th ${Math.round(mid[Math.floor(mid.length * 0.1)]!)}, 90th ${Math.round(mid[Math.floor(mid.length * 0.9)]!)})`, slide: `${Math.round(jerk / all)} px a second, most ${Math.round(far)}`, rows: Object.fromEntries(Object.entries(rows).map(([k, r]) => [k, `${pc(r.n, all)} of play, ${Math.round(r.size / r.n)} px; out of view: him ${pc(r.me, r.n)} ball ${pc(r.ball, r.n)} rim ${pc(r.rim, r.n)} open man ${pc(r.open, r.opens)} (${r.opens}) any teammate ${pc(r.mate, r.mates)}`])) } });
  document.title = "measured";
  await new Promise(() => undefined);
}
const stats: Record<string, unknown> = {};
const name = q.get("name") ?? "court";
const view = () => {
  if (q.get("ax")) court.view([num("ax", 0), num("ay", 10), num("az", 30)], [num("lx", 0), num("ly", 8), num("lz", 0)]);
};
view();
for (const [k, stop] of (q.get("at") ?? "2,5,8").split(",").entries()) {
  if (Number.isFinite(Number(stop))) while (t < Number(stop)) step(Math.round(t * 60) % 6 === 0 || t + 1 / 60 >= Number(stop));
  else if (stop === "win") {
    court.win();
    for (let i = 0; i < 150; i++) step(i === 149);
  } else {
    // The next dunk or three the home team makes, and the picture a moment later.
    for (let i = 0; i < 60 * 400; i++) {
      const hit = step(false).some((e) => e.k === "make" && (stop === "dunk" ? e.kind === "dunk" : e.pts === 3) && sim.ents[e.e]?.team === 0);
      if (!hit) continue;
      for (let j = 0; j < num("after", 14); j++) step(j === num("after", 14) - 1);
      break;
    }
  }
  if (q.get("near")) {
    const who = num("who", 0);
    const e = sim.ents[who]!;
    const c = court.spot(who);
    const far = num("far", 9);
    court.view([c[0] + far * Math.cos(e.dir + 0.35), 6, c[2] + far * Math.sin(e.dir + 0.35)], [c[0], 4.6, c[2]]);
    court.frame(sim, kits, 0.0001, 0);
    court.view();
  }
  stats[name + k] = { calls: info.render.calls, triangles: info.render.triangles };
  await shot(name + k);
}
Object.assign(window, { lab: { court, sim, step, shot, stats, kits, info } });
console.log("ms a frame (this computer, handing over only)", (sum / n).toFixed(2), JSON.stringify(stats));
document.title = "done";
