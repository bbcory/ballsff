// Why do my good players score so little? What they had just done when the ball was lost. GAME=… RULES=… READ=1 bun scripts/referee/why.ts <a> <b> <games>
import { game, type Level } from "./basketball";
const [a = "good", b = "good", n = "3"] = process.argv.slice(2);
const t: Record<string, number> = {};
let [trips, pts] = [0, 0];
for (let i = 0; i < Number(n); i++) {
  const g = game([a as Level, b as Level], [i % 30, i % 30], 15000000 + i, [0, 0], (s: any, e: any) => {
    if (e.k === "steal" || e.k === "tip") {
      const past = s.events.filter((x: any) => x.n >= e.n - 70 && x.n <= e.n && ["move", "pass", "reach", "release", "lob", "catch"].includes(x.k)).slice(-3).map((x: any) => x.k + (x.k === "reach" ? (x.timed ? "+" : "-") : "")).join(">");
      const k = `${e.k} after ${past}`;
      t[k] = (t[k] ?? 0) + 1;
    }
  });
  trips += g.by[0]!; pts += g.score[0];
}
console.log(`${a} v ${b}: ${(pts / trips).toFixed(2)} a trip`, Object.entries(t).sort((x, y) => y[1] - x[1]).slice(0, 14).map(([k, v]) => `${k} ${(v / Number(n)).toFixed(1)}`).join(" | "));
// How his trips end, and what his shots are worth.
const ends: Record<string, number> = {}, shots: Record<string, number[]> = {};
for (let i = 0; i < Number(n); i++) game([a as Level, b as Level], [i % 30, i % 30], 15000000 + i, [0, 0], (s: any, e: any) => {
  if (e.k === "trip") ends[`${e.r?.k ?? e.end?.k ?? JSON.stringify(e).slice(0, 90)}`] = (ends[`${e.r?.k ?? e.end?.k ?? JSON.stringify(e).slice(0, 90)}`] ?? 0) + 1;
  if (e.k === "release" && s.offTeam === 0) { const z = (shots[`${e.kind} ${e.three ? 3 : 2}`] ??= [0, 0]); z[0]!++; z[1]! += e.chance ?? 0; }
});
console.log("  trips end:", Object.entries(ends).sort((x, y) => y[1] - x[1]).slice(0, 9).map(([k, v]) => `${k} ${(v / Number(n)).toFixed(1)}`).join(" | "));
console.log("  his shots:", Object.entries(shots).map(([k, [c, p]]) => `${k}: ${(c! / Number(n)).toFixed(1)} at ${((100 * p!) / c!).toFixed(0)}%`).join(" | "));
