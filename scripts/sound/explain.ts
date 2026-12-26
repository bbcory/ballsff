/**
 * Every sound of a recorded basketball game beside what was in the picture just then (live.ts, parkhoops and career):
 *   bun scripts/sound/explain.ts <recording.json>
 * Says which came with nothing to explain them, which fell within a tenth of a second of another, and which moments stayed silent.
 */
import { readFileSync } from "node:fs";
type Log = { said: [number, string, string, number, number][]; ball: [number, number, number, string, number, number, string][]; bounce: [number, number][]; heard: [number, string, number][]; words: [number, string][]; err?: string };
const L = JSON.parse(readFileSync(process.argv[2]!, "utf8")) as Log;
if (!L.ball.length) {
  console.log("nothing was recorded");
  process.exit(1);
}
const T = L.ball.at(-1)![0] - L.ball[0]![0];
/** What may explain a sound, and how long before it (seconds). */
const WHY: Record<string, [string[], number]> = {
  hands: [["catch", "tip", "steal", "block"], 0.12], swish: [["make", "ft"], 0.12], rimNet: [["make"], 0.12], rim: [["miss", "make", "ft"], 0.12], chainNet: [["make", "ft"], 0.3], chainFence: [["make"], 0.3], dunk: [["make"], 0.12],
  glass: [["glass"], 1.5], fallWood: [["down", "dive", "charge"], 0.5], fallStreet: [["down", "dive", "charge"], 0.5], handclap: [["call"], 0.6], whistle: [["foul", "charge", "clock"], 1.3], horn: [["clock", "period", "final"], 0.2], shoe: [["down"], 0.4],
  cheer: [["make", "block", "steal"], 0.6], roar: [["make", "block", "down", "final"], 0.8], ooh: [["miss", "down"], 0.6], groan: [["make"], 0.4], fence: [["make", "block", "steal", "down", "final"], 0.8], fenceOoh: [["miss", "down"], 0.6],
};
const near = (t: number) => L.ball.reduce((a, b) => (Math.abs(b[0] - t) < Math.abs(a[0] - t) ? b : a));
const odd: string[] = [];
const count: Record<string, number> = {};
for (const [t, id, v] of L.heard) {
  count[id] = (count[id] ?? 0) + 1;
  const b = near(t);
  let why = "";
  if (/^(wood|stone)/.test(id)) {
    // The ball at the floor in the picture, within three frames.
    const low = Math.min(...L.ball.filter((x) => Math.abs(x[0] - t) < 0.06).map((x) => x[1]));
    if (low > 1.1) why = `ball ${low.toFixed(1)} ft up`;
    else if (!b[2]) why = "ball not in the picture";
  } else if (id === "squeak") why = "";
  else if (id === "tap") why = "";
  else {
    const [ks, back] = WHY[id] ?? [[], 0];
    const e = L.said.findLast((x) => x[0] <= t + 0.05 && x[0] > t - back - 0.05 && ks.includes(x[1]));
    if (!e) why = "nothing said";
  }
  if (why) odd.push(`${(t - L.ball[0]![0]).toFixed(2)}s ${id} (${v}): ${why}; ball ${b[3]} by ${b[4]}, his man ${b[5]}, phase ${b[6]}`);
}
const twice: string[] = [];
const h = [...L.heard].sort((a, b) => a[0] - b[0]);
for (let i = 1; i < h.length; i++) if (h[i]![0] - h[i - 1]![0] < 0.1) twice.push(`${(h[i]![0] - L.ball[0]![0]).toFixed(2)}s ${h[i - 1]![1]} + ${h[i]![1]} (${Math.round((h[i]![0] - h[i - 1]![0]) * 1000)} ms)`);
console.log(`${T.toFixed(0)} s, ${L.heard.length} sounds: ${Object.entries(count).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n}`).join(", ")}${L.err ? ` | thumb: ${L.err}` : ""}`);
console.log(`dribbles in the picture ${L.bounce.reduce((a, b) => a + b[1], 0)}, heard ${L.heard.filter((x) => /Hard|Soft|Cross/.test(x[1])).length}`);
console.log(`WITHOUT A REASON (${odd.length}):\n  ${odd.slice(0, 40).join("\n  ")}`);
console.log(`WITHIN A TENTH OF A SECOND (${twice.length}):\n  ${twice.slice(0, 40).join("\n  ")}`);
const calls = L.said.filter((x) => ["foul", "charge"].includes(x[1]) || (x[1] === "clock" && x[4]));
const blown = L.heard.filter((x) => x[1] === "whistle").map((x) => x[0]);
if (calls.length || blown.length) {
  console.log("THE WHISTLE:");
  for (const c of calls) {
    const b = L.ball.find((x) => x[0] >= c[0] + 0.1);
    const w = blown.filter((t) => t >= c[0] - 0.02 && t < c[0] + 1.3);
    console.log(`  ${(c[0] - L.ball[0]![0]).toFixed(2)}s ${c[1]}${c[1] === "foul" ? ` with ${c[2] || 0} free throws` : ""}, play then ${b?.[6] === "l" ? "goes on" : "stops"}: ${w.length ? `blown ${w.length} time${w.length > 1 ? "s" : ""}, ${w.map((t) => Math.round((t - c[0]) * 1000)).join(" and ")} ms after` : "not blown"}`);
  }
  console.log(`  blown with no call: ${blown.filter((t) => !calls.some((c) => t >= c[0] - 0.02 && t < c[0] + 1.3)).length}`);
}
const said: Record<string, number> = {};
for (const x of L.said) said[x[1]] = (said[x[1]] ?? 0) + 1;
console.log("the game said:", Object.entries(said).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n}`).join(", "));
if (L.words.length) console.log("pressed:", L.words.slice(0, 8).map((w) => w[1]).join(", "));
