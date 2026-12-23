/**
 * Career · Basketball: thousands of simulated careers per archetype, to check the growth and age numbers against
 * the targets in docs/career/PLAN.md. Run: bun scripts/career-nba/careers.ts [careers per archetype, default 1000] [position]
 *
 * It is a fast model, not the real thing (the world's own whole-career runs go through the real league and take
 * about half a minute each; scripts/career-nba/careers-real.ts runs a few of those to check this against). What is
 * real here: the builder's starter builds and `start`, the shared core's growth math (`growFrom`, `place`,
 * `birthday`), the engine's growth table, and stat lines from the world's own Sim against rosters of that level.
 * What is assumed: games and minutes a season, training points a season, ordinary coaching, wear around 30, no
 * breakthroughs, no injuries.
 *   - "average": every game simmed (the core's 70%), ordinary drill scores.
 *   - "well": every game played Full and played well (worth 1.45 simmed games: engine/result.ts), good drill scores.
 */
import { CAREER_POSITIONS, HOOPS_ATTRS, type CareerPlayer, type GameAsk, type HoopsPos, type Level } from "../../src/lib/career/contract";
import { birthday, growFrom, place } from "../../src/lib/career/math";
import { makeRng } from "../../src/lib/games/rng";
import { FEEL, overall22 } from "../../src/lib/career/nba/engine/attrs";
import { engine } from "../../src/lib/career/nba/engine";
import { toGame } from "../../src/lib/career/nba/engine/player";
import { TABLES } from "../../src/lib/career/nba/engine/tables";
import type { PPlayer } from "../../src/lib/rebuild/nba/play/sim";
import { simGame } from "../../src/lib/career/nba/world/sim";

const N = Number(process.argv[2] ?? 1000);
/** Optional: one position only (so five can run side by side). */
const ONLY = process.argv[3];
const POS = ["PG", "SG", "SF", "PF", "C"] as const;
const kit = engine!;

function squad(tag: string, lvl: number): PPlayer[] {
  return Array.from({ length: 10 }, (_, k) => {
    const big = k % 5;
    const v = lvl - (k >= 5 ? 6 : 0);
    return { id: `${tag}${k}`, n: `${tag} ${k}`, j: String(k), p: POS[big]!, ht: 74 + big * 2.5, wt: 190 + big * 16, a: { ins: v + big * 2, mid: v, tp: v - big * 3, ft: v, hnd: v - big * 4, pas: v - big * 3, orb: v - 12 + big * 6, drb: v - 8 + big * 5, idf: v - 10 + big * 5, pdf: v - big * 2, stl: v - 5, blk: v - 16 + big * 6, ath: v, iq: v }, td: { us: 50, t3: 40 - big * 6, rim: 45 + big * 6, fd: 40 } };
  });
}
const TEAM: Record<Level, number> = { hs: 56, college: 66, pro: 77 };
const SQUADS = Object.fromEntries((["hs", "college", "pro"] as Level[]).map((l) => [l, [squad("u", TEAM[l]), squad("t", TEAM[l])]])) as Record<Level, [PPlayer[], PPlayer[]]>;

/** A season at an age: level, games, weeks of work. One year of college, then the pros (the earliest path). */
const seasonOf = (age: number): { level: Level; games: number; weeks: number } => (age <= 17 ? { level: "hs", games: 5, weeks: 6 } : age === 18 ? { level: "college", games: 34, weeks: 20 } : { level: "pro", games: 78, weeks: 26 });
/** His share of the game from how good he is against that level. */
const shareOf = (ovr: number, level: Level) => (level === "hs" ? 0.85 : Math.max(0.2, Math.min(0.75, 0.52 + (ovr - TEAM[level]) * 0.022)));

function career(pos: HoopsPos, build: number, seed: number, well: boolean) {
  const t = TABLES[pos];
  const b = t.starters[build]!.build;
  const rng = makeRng(seed);
  let p: CareerPlayer = { id: "me-x", first: "A", last: "B", num: "1", town: "", origin: "smalltown", sport: "nba", pos, age: 17, body: b.body, ceil: { ...b.ceil, [FEEL]: 99 }, now: t.start(b, 17), part: {}, points: 0, breaks: 0, look: { skin: "#888888", head: "a", face: {}, hair: { style: "short", color: "#111111" }, beard: { style: "none", color: "#111111" }, shape: {}, tattoos: {} }, gear: {}, badges: {}, loadouts: [[], []], loadout: 0, anims: {}, persona: { me: 0, loud: 0, brand: 0 }, wear: 30 };
  const start = { ...p.now };
  const byAge: number[] = [];
  let tp = 0;
  let peak = 0;
  let peakLegs = 0;
  const legsAt = () => (p.now["spd"]! + p.now["acc"]! + p.now["vrt"]!) / 3;
  for (let age = 17; age <= 38; age++) {
    const ss = seasonOf(age);
    const ovr = overall22(p.now, pos);
    const share = shareOf(ovr, ss.level);
    // Two sampled games stand for the season.
    const SAMPLES = 2;
    const [us, them] = SQUADS[ss.level];
    for (let g = 0; g < SAMPLES; g++) {
      const at = POS.indexOf(pos);
      const ask: GameAsk = { sport: "nba", mode: "sim", level: ss.level, seed: (rng.next() * 2 ** 31) | 0, player: p, us: { name: "U", ab: "U", c: "#000000", c2: "#ffffff", ovr: TEAM[ss.level], roster: us.map((x, k) => (k === at ? toGame(p) : x)) }, them: { name: "T", ab: "T", c: "#000000", c2: "#ffffff", ovr: TEAM[ss.level], roster: them }, home: g % 2 === 0, role: { starter: share >= 0.5, share }, trust: 55, chem: 55 };
      const r = simGame(ask);
      const k = ss.games / SAMPLES;
      // `growFrom` takes the Sim's 30% off for mode "sim"; a well-played Full game is worth 1.45 simmed ones.
      const scaled = { ...r, wear: 0, growth: r.growth.map((e) => ({ ...e, amount: e.amount * k * (well ? 1.45 : 1) })) };
      p = growFrom(p, scaled, kit).player;
    }
    // The week's work: a drill and a choice, worth most of a training point; less every year after the sixth season.
    const seasons = age - 17;
    tp += ss.weeks * (well ? 0.62 : 0.42) * Math.max(0.1, Math.min(1, 1 - Math.max(0, seasons - 6) * 0.12));
    while (tp >= 1) {
      tp--;
      const k = [...HOOPS_ATTRS].sort((x, y) => p.ceil[y]! - p.now[y]! - (p.ceil[x]! - p.now[x]!))[Math.floor(rng.next() * 6)]!;
      p = place({ ...p, points: 1 }, k);
    }
    const o = overall22(p.now, pos);
    byAge.push(o);
    if (o > peak) peak = o;
    peakLegs = Math.max(peakLegs, legsAt());
    if (age === 34) (p as CareerPlayer & { legs34?: number }).legs34 = peakLegs - legsAt();
    // A year older: the shared core takes what age takes (growth.ts).
    p = birthday(p, kit);
  }
  return { byAge, peak, legs34: (p as CareerPlayer & { legs34?: number }).legs34 ?? 0, ceil: overall22(b.ceil, pos), start: overall22(start, pos) };
}

const med = (v: number[]) => [...v].sort((a, b) => a - b)[Math.floor(v.length / 2)]!;
const ages = [17, 18, 19, 20, 22, 24, 26, 28, 30, 32, 34, 36, 38];
console.log(`careers per archetype: ${N}\n`);
for (const pos of CAREER_POSITIONS.nba) {
  if (ONLY && pos !== ONLY) continue;
  console.log(`== ${pos}   (overall by age; "at 26" = share of the way from where he started to his ceiling)`);
  const peaks: Record<string, number[]> = { well: [], average: [] };
  for (let b = 0; b < 6; b++) {
    for (const well of [true, false]) {
      const runs = Array.from({ length: N }, (_, i) => career(pos, b, 1000 * b + i * 7 + (well ? 3 : 5), well));
      const line = ages.map((a) => Math.round(med(runs.map((r) => r.byAge[a - 17]!))));
      const at26 = med(runs.map((r) => (r.byAge[26 - 17]! - r.start) / (r.ceil - r.start)));
      const peak = med(runs.map((r) => r.peak));
      const legs = med(runs.map((r) => r.legs34));
      const p99 = runs.filter((r) => r.peak >= 99).length / N;
      peaks[well ? "well" : "average"]!.push(peak);
      console.log(`  ${TABLES[pos].starters[b]!.name.padEnd(24)} ${well ? "well   " : "average"} ${line.join(" ")}   ceiling ${runs[0]!.ceil}  at 26: ${Math.round(at26 * 100)}%  peak ${peak}  legs lost by 34: ${legs.toFixed(1)}  99s: ${(p99 * 100).toFixed(1)}%`);
    }
  }
  for (const k of ["well", "average"]) console.log(`  ${k}: median peaks ${peaks[k]!.join(", ")}  (spread ${Math.max(...peaks[k]!) - Math.min(...peaks[k]!)})`);
  console.log(`  ages: ${ages.join(" ")}\n`);
}
