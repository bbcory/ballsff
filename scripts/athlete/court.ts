// The real court, five on five by itself, with the created player as one of them: /court.html?new=1&at=2,5,8&name=x
// at = seconds into play to take pictures; near=1 brings the camera to him.
import { Court3D } from "@/components/rebuild/nba/gameday/court3d";
import { loadAthletes } from "@/components/rebuild/athlete/athlete";
import { loadHero } from "@/components/rebuild/athlete/hero";
import { HoopSim } from "@/lib/rebuild/nba/play/sim";
import type { PPlayer } from "@/lib/rebuild/nba/play/sim";
const q = new URLSearchParams(location.search);
await loadAthletes("nba");
if (q.get("new")) await Promise.all([loadHero(1), loadHero(2)]);
const names = ["Holloway", "Pruitt", "Lang", "Osei", "Tran", "Beck", "Dorsey", "Whit", "Amari", "Cole"];
const man = (i: number): PPlayer => ({ id: "c" + i, n: "M " + names[i], j: String(4 + i * 3), p: "SG", ht: 76 + (i % 5) * 2, wt: 205 + (i % 5) * 12, a: new Proxy({}, { get: () => 75, has: () => true }), td: { us: 50, t3: 50, rim: 50, fd: 50 }, ...(i === 0 ? { look: { skin: "#8d5a3c", hair: { style: "short", color: "#15100d" }, face: { style: "stubble", color: "#15100d" }, shoe: "#f4f4f2" } } : {}) }) as unknown as PPlayer;
const sim = new HoopSim({ seed: 5, off: [0, 1, 2, 3, 4].map(man), def: [5, 6, 7, 8, 9].map(man), mode: "half", human: [false, false] });
const kits = [{ c: "#8a1538", c2: "#f4f4f2", ab: "MOR", city: "Morristown", name: "Morris" }, { c: "#1d4f91", c2: "#f4f4f2", ab: "HAR", city: "Harbor", name: "Harbor" }] as [never, never];
const cv = document.getElementById("c") as HTMLCanvasElement;
const court = new Court3D(cv, kits[0], kits[1]);
court.resize(1280, 720);
let t = 0, sum = 0, n = 0;
const at = (q.get("at") ?? "2,5,8").split(",").map(Number);
for (const [k, stop] of at.entries()) {
  while (t < stop) {
    sim.step();
    t += 1 / 60;
    const a = performance.now();
    court.frame(sim, kits, 1 / 60, 0, Math.round(t * 60) % 6 === 0 || t >= stop);
    (sum += performance.now() - a, n++);
  }
  if (q.get("near")) {
    const who = Number(q.get("who") ?? 0);
    const e = sim.ents[who]!;
    const c = court.spot(who);
    const far = Number(q.get("far") ?? 9);
    court.view([c[0] + far * Math.cos(e.dir + 0.35), 6, c[2] + far * Math.sin(e.dir + 0.35)], [c[0], 4.6, c[2]]);
    court.frame(sim, kits, 0.0001, 0);
    court.view();
  }
  const b = await new Promise<Blob | null>((ok) => cv.toBlob(ok));
  await fetch(`/shot?name=${q.get("name") ?? "court"}${k}`, { method: "POST", body: b });
}
console.log("ms a frame (this computer, handing over only)", (sum / n).toFixed(2), JSON.stringify((court as unknown as { renderer: { info: { render: unknown } } }).renderer.info.render));
document.title = "done";
