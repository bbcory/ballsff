/** What the rules alone do to a man from one picture to the next, against the limits of the snap meter (place 0.33, height 0.17, turn 30 degrees).   bun scripts/air/limits.ts */
import { run } from "./on";
import { THUMBS } from "./goals";
const D = 180 / Math.PI, over: Record<string, number> = {}, most = { place: 0, height: 0, turn: 0 }, worst: Record<string, string> = {};
for (const [thumb, level, seed] of [[THUMBS.first, 0.1, 7], [THUMBS.first, 0.5, 8], [THUMBS.good, 0.9, 9]] as const) {
  const was = new Map<string, [number, number, number, number]>();
  run(200, seed, 6, thumb, level, undefined, (s, k) => {
    const men = new Map<string, any>([...(s as any).corners, s.wr].map((m: any) => [m.id, m]));
    for (const e of s.ents) {
      const m = men.get(e.id), now: [number, number, number, number] = [e.x, e.y, m?.up ?? 0, e.dir], p = was.get(e.id);
      was.set(e.id, now);
      if (!p) continue;
      const x = { place: Math.hypot(now[0] - p[0], now[1] - p[1]), height: Math.abs(now[2] - p[2]), turn: Math.abs(((((now[3] - p[3]) * D + 540) % 360) + 360) % 360 - 180) };
      const when = `${e.role.replace(/\d/, "")} ${m?.leap ? m.leap.kind : m?.down > 0 ? "lying" : "on his feet"}`;
      for (const [w, lim] of [["place", 0.33], ["height", 0.17], ["turn", 30]] as const) { if (x[w] > most[w]) (most[w] = x[w]), (worst[w] = `${when}, ball ${k} ${s.kind}, ${s.end ? "after" : s.flying ? "ball in the air" : "before the throw"}`); if (x[w] > lim) over[`${w}: ${when}`] = (over[`${w}: ${when}`] ?? 0) + 1; }
    }
  });
}
console.log("over the limits in 600 balls:", JSON.stringify(over)); for (const w of ["place", "height", "turn"] as const) console.log(w, "at most", most[w].toFixed(2), "|", worst[w]);
