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
for (const k of ["bb-hoop-quality", "bb-hoop-quality-new", "bb-hoop-quality-arcade"]) localStorage.removeItem(k);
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
let t = 0, sum = 0, n = 0, seen = 0;
const step = (draw: boolean) => {
  sim.step();
  t += 1 / 60;
  const fresh = sim.events.slice(seen);
  seen = sim.events.length;
  court.events(sim, fresh);
  const a = performance.now();
  info.reset();
  court.frame(sim, kits, 1 / 60, 0, draw);
  (sum += performance.now() - a, n++);
  return fresh;
};
const shot = async (name: string) => {
  const b = await new Promise<Blob | null>((ok) => cv.toBlob(ok));
  await fetch(`/shot?name=${name}`, { method: "POST", body: b });
};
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
