/**
 * Simulated careers: checks the growth and wear numbers against the targets in docs/career/PLAN.md.
 *
 *   bun src/lib/career/nfl/engine/scripts/careers.ts measure   plays real games with the scripted thumb and writes
 *                                                              what one game hands out (measured.json). Slow.
 *   bun src/lib/career/nfl/engine/scripts/careers.ts solve     works out growth.ts GAIN from measured.json and prints it.
 *   bun src/lib/career/nfl/engine/scripts/careers.ts           runs thousands of careers per starter build and prints the check.
 *
 * A career here: 5 high school games (Moments), three college seasons of 13, then 17 a season in the pros to 35,
 * every game played, one training point a week (in season) and six each offseason put where he is furthest from
 * his ceiling (never into the body once it has started to go: see HANDOFF.md). Growth and aging go through the shared core's own math (career/math.ts), so this checks the real thing.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { makeRng } from "@/lib/games/rng";
import type { RebuildPack } from "@/lib/rebuild/pack";
import { newSave, rosterOf } from "@/lib/rebuild/season";
import type { CareerPlayer, EngineKit, FootballPos, GameAsk, GameResult } from "../../../contract";
import { birthday, growFrom, place } from "../../../math";
import { autoDown } from "../auto";
import { bodyBuilds, GAIN, playQuality } from "../growth";
import { engine } from "../index";
import { CareerSession } from "../session";
import { tables } from "../tables";

const kit = engine as EngineKit;
const T = tables();
const POS = Object.keys(T) as FootballPos[];
const FILE = new URL("./measured.json", import.meta.url);
const mode = process.argv[2] ?? "check";

function blank(pos: FootballPos, build: number, age: number): CareerPlayer {
  const b = T[pos].starters[build % T[pos].starters.length]!.build;
  return { id: "me-1", first: "Sim", last: "Career", num: "1", town: "", origin: "", sport: "nfl", pos, age, body: b.body, ceil: { ...b.ceil }, now: T[pos].start(b, age), part: {}, points: 0, breaks: 0, look: {} as CareerPlayer["look"], gear: {}, badges: {}, loadouts: [[], []], loadout: 0, anims: {}, persona: { me: 0, loud: 0, brand: 0 }, wear: 15 };
}

/** What one game hands out, by position, mode and how well it was played: growth by group (before GAIN and quality), wear, grade. */
type Measured = Record<string, { growth: Record<string, number>; wear: number; grade: number }>;

if (mode === "measure") {
  const pack = JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")) as RebuildPack;
  const save = newSave(pack, 6, 0, 3);
  const side = (t: number) => ({ name: "", ab: save.teams[t]!.ab, c: "", c2: "", ovr: 80, roster: rosterOf(save, t) });
  const out: Measured = {};
  for (const k of Object.keys(GAIN)) delete GAIN[k as FootballPos];
  for (const pos of POS)
    for (const m of ["full", "moments"] as const)
      for (const [name, skill] of [["avg", 0.45], ["well", 0.92]] as const) {
        const acc = { growth: {} as Record<string, number>, wear: 0, grade: 0 };
        const n = m === "full" ? 8 : 6;
        for (let g = 0; g < n; g++) {
          const ask: GameAsk = { sport: "nfl", mode: m, level: "pro", seed: 500 + g * 7, player: blank(pos, g, 22), us: side((g * 5) % 32), them: side((g * 7 + 3) % 32), home: g % 2 === 0, role: { starter: true, share: 1 }, trust: 60, chem: 60 };
          const s = new CareerSession(ask);
          const thumb = makeRng(g + 1);
          for (let b = s.next(), i = 0; b && i < 400; b = s.next(), i++) s.done(autoDown(b.down, skill, thumb));
          const r = s.result();
          // Undo the quality scale so the file holds what the game itself handed out.
          const q = playQuality(r.grade);
          for (const x of r.growth) acc.growth[x.group] = (acc.growth[x.group] ?? 0) + x.amount / q / n;
          acc.wear += r.wear / n;
          acc.grade += r.grade / n;
        }
        out[`${pos}:${m}:${name}`] = acc;
        console.log(pos, m, name, "grade", acc.grade.toFixed(0), "wear", acc.wear.toFixed(1), Object.entries(acc.growth).map(([k, v]) => `${k} ${v.toFixed(1)}`).join("  "));
      }
  writeFileSync(FILE, JSON.stringify(out, null, 1));
  process.exit(0);
}

if (!existsSync(FILE)) throw new Error("run with `measure` first");
const M = JSON.parse(readFileSync(FILE, "utf8")) as Measured;

/** One game's hand-out: the two measured thumbs averaged. */
function both(pos: FootballPos, m: "full" | "moments") {
  const [a, b] = [M[`${pos}:${m}:avg`]!, M[`${pos}:${m}:well`]!];
  const growth: Record<string, number> = {};
  for (const k of new Set([...Object.keys(a.growth), ...Object.keys(b.growth)])) growth[k] = ((a.growth[k] ?? 0) + (b.growth[k] ?? 0)) / 2;
  return { growth, wear: (a.wear + b.wear) / 2, grade: (a.grade + b.grade) / 2 };
}

/** One simulated career. `how` = "well" (an A player's thumb) or "avg". Returns his overall by age and his physical ratings. */
function career(pos: FootballPos, build: number, how: "well" | "avg", seed: number, gain: Record<string, number>) {
  const rng = makeRng(seed);
  let p = blank(pos, build, 18);
  const t = T[pos];
  // His ceilings on day one: the core lowers the body's ceiling as he ages.
  const top = t.overall(p.ceil);
  const ovr: Record<number, number> = {};
  const phys = (x: CareerPlayer) => kit.growth.physical.reduce((s, k) => s + (x.now[k] ?? 0), 0) / kit.growth.physical.length;
  let peak = 0;
  let peakPhys = 0;
  const game = (m: "full" | "moments") => {
    // The scripted thumb plays an ordinary game however it is set, so "well played" is a grade: an A player
    // averages 85, an ordinary one 70, on the same game.
    const g = both(pos, m);
    const grade = (how === "well" ? 85 : 70) + rng.normal() * 7;
    const q = playQuality(grade);
    const growth = Object.entries(g.growth).map(([group, amount]) => ({ group, amount: (group === "phy" && !bodyBuilds(pos, p.age) ? 0 : amount * q * (gain[group] ?? 1)) * (0.8 + rng.next() * 0.4) }));
    const r: GameResult = { mode: m, won: true, score: [0, 0], stats: {}, grade, plays: 50, growth, badgeXp: {}, fired: {}, wear: g.wear, moments: [] };
    p = growFrom(p, r, kit).player;
    // A week of rest between games, and one training point where he is furthest from his ceiling.
    p = { ...p, wear: Math.max(8, p.wear - g.wear * 0.9 - 0.5), points: p.points + 1 };
    train();
  };
  const train = () => {
    while (p.points >= 1) {
      const k = Object.keys(p.ceil).filter((x) => (p.now[x] ?? 0) < (p.ceil[x] ?? 0) && (bodyBuilds(pos, p.age) || !kit.growth.physical.includes(x))).sort((a, b) => (p.ceil[b]! - p.now[b]!) - (p.ceil[a]! - p.now[a]!))[0];
      if (!k) break;
      p = place(p, k);
    }
    p = { ...p, points: 0 };
  };
  for (let age = 18; age <= 35; age++) {
    const games = age === 18 ? 5 : age <= 21 ? 13 : 17;
    for (let i = 0; i < games; i++) game(age === 18 ? "moments" : "full");
    p = { ...p, points: 6, wear: 10 };
    train();
    ovr[age] = t.overall(p.now);
    if (ovr[age]! > peak) peak = ovr[age]!;
    peakPhys = Math.max(peakPhys, phys(p));
    if (age === 34) ovr[-1] = peakPhys - phys(p);
    p = birthday(p, kit);
  }
  const start = t.overall(T[pos].start(T[pos].starters[build]!.build, 18));
  return { ovr, peak, top, closed26: (ovr[26]! - start) / Math.max(1, top - start), physLost: ovr[-1]!, at: Object.keys(ovr).map(Number).filter((a) => a > 0).find((a) => ovr[a]! >= top - 1) ?? 99 };
}
const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)]!;

if (mode === "solve") {
  // Keeps the balance between a position's groups and finds the one size for all of them that has a well-played
  // career within a point of its ceiling overall at 26, training included.
  for (const pos of POS) {
    const base = GAIN[pos] ?? {};
    const at = (s: number) => {
      const gain = Object.fromEntries(Object.entries(base).map(([k, v]) => [k, v * s]));
      let sum = 0;
      let n = 0;
      for (let b = 0; b < T[pos].starters.length; b++) for (let i = 0; i < 12; i++, n++) sum += Math.min(34, career(pos, b, "well", 77 + i * 31 + b, gain).at);
      return sum / n;
    };
    let lo = 0.1;
    let hi = 3;
    for (let i = 0; i < 12; i++) {
      const mid = Math.sqrt(lo * hi);
      if (at(mid) > 26.1) lo = mid;
      else hi = mid;
    }
    const s = Math.sqrt(lo * hi);
    console.log(`  ${pos}: { ${Object.entries(base).map(([k, v]) => `${k}: ${Math.round(v * s * 100) / 100}`).join(", ")} }, // x${s.toFixed(2)}`);
  }
  process.exit(0);
}

// ---- the check
const N = Number(process.argv[3] ?? 400);
let bad = 0;
const flag = (ok: boolean) => (ok ? "ok " : (bad++, "BAD"));
console.log(`${N} careers per starter build, well played and average played.\n`);
for (const pos of POS) {
  const peaks: number[] = [];
  console.log(pos);
  for (let b = 0; b < T[pos].starters.length; b++) {
    const well = Array.from({ length: N }, (_, i) => career(pos, b, "well", 1000 + i * 13 + b, GAIN[pos] ?? {}));
    const avg = Array.from({ length: N }, (_, i) => career(pos, b, "avg", 5000 + i * 13 + b, GAIN[pos] ?? {}));
    const mPeak = median(well.map((c) => c.peak));
    const reach = median(well.map((c) => c.at));
    const c26 = median(avg.map((c) => c.closed26));
    const w26 = median(well.map((c) => c.closed26));
    const lost = median(well.map((c) => c.physLost));
    peaks.push(mPeak);
    console.log(`  ${T[pos].starters[b]!.name.padEnd(22)} ceiling ${well[0]!.top}  well: at ceiling by ${reach} ${flag(reach >= 25 && reach <= 27)} peak ${mPeak} ${flag(mPeak >= 89 && mPeak <= 95)} (${Math.round(w26 * 100)}% at 26)   average: ${Math.round(c26 * 100)}% at 26 ${flag(c26 >= 0.8 && c26 <= 0.9)}   body lost by 34: ${lost.toFixed(1)} ${flag(lost >= 6 && lost <= (pos === "RB" ? 34 : 12))}   overall 18/22/26/30/34: ${[18, 22, 26, 30, 34].map((a) => median(well.map((c) => c.ovr[a]!))).join("/")}`);
  }
  const spread = Math.max(...peaks) - Math.min(...peaks);
  console.log(`  median peak by build ${peaks.join(", ")}: every build within ${(spread / 2).toFixed(1)} of the middle ${flag(spread <= 4)}\n`);
}
console.log(bad ? `${bad} checks outside the targets.` : "Every check inside the targets.");
