/**
 * "What you need to win" for football fantasy matchups (pure; tested in
 * tests/win-need.test.ts).
 *
 * - Shown once any starter in the matchup has kicked off, and only while the
 *   trailing side still has someone left to play.
 * - "Trailing" = the side projected to finish lower (points so far plus what
 *   everyone still playing is expected to add).
 * - The target is the other side's projected finish (their points plus their
 *   remaining projection), minus what the trailing side already has.
 * - The target is split over the trailing side's remaining players by how much
 *   each is still expected to score.
 * - The realistic finishing lines come from the player's own season games,
 *   scored with the league's own scoring, so bonuses and PPR all count.
 */
import { scoreStatLine, type StatLine } from "./scoring";
import type { ScoringRules } from "./league-settings";

export interface NeedPlayer {
  id: string;
  name: string;
  position: string;
  points: number;
  projected: number;
  liveProjected: number;
  gameStatus: "pre" | "in" | "post" | "bye";
  stats?: Record<string, number>;
}

export interface NeedSide {
  side: "left" | "right";
  starters: NeedPlayer[];
}

export interface NeedShare {
  id: string;
  name: string;
  position: string;
  /** Points he still has to add. */
  need: number;
  /** What he is still expected to add. */
  expected: number;
  /** Points he already has this game (0 before kickoff). */
  have: number;
  /** His final total if he hits his share. */
  finish: number;
  playing: boolean;
}

export interface WinNeed {
  side: "left" | "right";
  /** Points the trailing side still needs to win (just past the other side's projected finish). */
  need: number;
  /** What the trailing side's remaining players are expected to add. */
  expected: number;
  /** The other side's projected finish the target is built on. */
  target: number;
  /** The other side still has players left, so the target can still move. */
  targetMoving: boolean;
  shares: NeedShare[];
}

const r1 = (n: number) => Math.round(n * 10) / 10;
const remaining = (p: NeedPlayer) => p.gameStatus === "pre" || p.gameStatus === "in";
const leftToAdd = (p: NeedPlayer) => Math.max(0, (p.gameStatus === "pre" ? p.projected : p.liveProjected) - (p.gameStatus === "pre" ? 0 : p.points));
const sum = (xs: number[]) => xs.reduce((t, x) => t + x, 0);
const finishOf = (s: NeedSide) => sum(s.starters.map((p) => p.points)) + sum(s.starters.filter(remaining).map(leftToAdd));

/** Null when nothing should show: no game has started, the week is over, or the trailing side is out of players. */
export function winNeed(a: NeedSide, b: NeedSide): WinNeed | null {
  const all = [...a.starters, ...b.starters];
  if (!all.some((p) => p.gameStatus === "in" || p.gameStatus === "post")) return null;
  if (!all.some(remaining)) return null;

  const fa = finishOf(a);
  const fb = finishOf(b);
  const [behind, ahead, aheadFinish] = fa <= fb ? [a, b, fb] : [b, a, fa];
  const left = behind.starters.filter(remaining);
  if (!left.length) return null;

  const have = sum(behind.starters.map((p) => p.points));
  // Strictly past their finish: one tenth over the gap, rounded to a tenth.
  const need = Math.max(0.1, Math.floor((aheadFinish - have) * 10 + 1e-6) / 10 + 0.1);
  const expected = sum(left.map(leftToAdd));

  const weights = left.map((p) => Math.max(0.5, leftToAdd(p)));
  const total = sum(weights);
  let given = 0;
  const shares = left
    .map((p, i) => ({ p, w: weights[i] ?? 0.5 }))
    .sort((x, y) => y.w - x.w)
    .map(({ p, w }, i, arr) => {
      const share = i === arr.length - 1 ? r1(need - given) : r1((need * w) / total);
      given = r1(given + share);
      const playing = p.gameStatus === "in";
      const haveNow = playing ? p.points : 0;
      return { id: p.id, name: p.name, position: p.position, need: share, expected: r1(leftToAdd(p)), have: r1(haveNow), finish: r1(haveNow + share), playing };
    });

  return { side: behind.side, need: r1(need), expected: r1(expected), target: r1(aheadFinish), targetMoving: ahead.starters.some(remaining), shares };
}

/** Short name for the strip: "Ja'Marr Chase" -> "Chase". */
export function lastName(name: string) {
  const parts = name.trim().split(/\s+/);
  const tail = parts[parts.length - 1] ?? name;
  return /^(jr\.?|sr\.?|ii|iii|iv|v)$/i.test(tail) && parts.length > 2 ? (parts[parts.length - 2] ?? tail) : tail;
}

/** "3 of 11 games, best 41.2" — how often his season games reached the total. */
export function reachedCount(history: number[], finish: number) {
  const hit = history.filter((v) => v >= finish - 1e-6).length;
  return { hit, games: history.length, best: history.length ? r1(Math.max(...history)) : null };
}

// ---------------------------------------------------------------------------
// Realistic finishing lines
// ---------------------------------------------------------------------------

type Shape = Record<string, number>;

const SHAPE_KEYS: Record<string, string[]> = {
  QB: ["pass_yd", "rush_yd"],
  RB: ["rush_yd", "rec", "rec_yd"],
  WR: ["rec", "rec_yd"],
  TE: ["rec", "rec_yd"],
};
/** Typical game when he has too little history to go on. */
const DEFAULT_SHAPE: Record<string, Shape> = {
  QB: { pass_yd: 240, rush_yd: 15, pass_td: 1.6 },
  RB: { rush_yd: 60, rec: 2.5, rec_yd: 18, rush_td: 0.45, rec_td: 0.08 },
  WR: { rec: 5, rec_yd: 62, rec_td: 0.4 },
  TE: { rec: 4, rec_yd: 42, rec_td: 0.3 },
};
/** One-game ceilings past which a line stops being realistic. */
const CAP: Record<string, number> = { pass_yd: 520, rush_yd: 260, rec: 16, rec_yd: 240 };

const VOLUME_SD = 0.35;
const logFactorial = (n: number) => { let t = 0; for (let i = 2; i <= n; i++) t += Math.log(i); return t; };

export interface NeedLine {
  stats: StatLine;
  text: string;
  points: number;
}

export function lineSupported(position: string) {
  return position in SHAPE_KEYS;
}

const keysFor = (position: string) => SHAPE_KEYS[position] ?? [];
const g = (o: Record<string, number>, k: string) => Number(o[k] ?? 0);

function averageShape(position: string, games: StatLine[]): Shape {
  const keys = [...keysFor(position), "pass_td", "rush_td", "rec_td"];
  const played = games.filter((x) => Object.keys(x).length > 0);
  if (played.length < 3) return DEFAULT_SHAPE[position] ?? {};
  const out: Shape = {};
  for (const k of keys) out[k] = sum(played.map((x) => g(x, k))) / played.length;
  return out;
}

function tdKey(position: string, shape: Shape): "pass_td" | "rush_td" | "rec_td" {
  if (position === "QB") return "pass_td";
  if (position === "RB") return g(shape, "rush_td") + 0.15 >= g(shape, "rec_td") ? "rush_td" : "rec_td";
  return "rec_td";
}

/** Final game line for a volume multiplier and a touchdown count, never below what he already has. */
function build(position: string, shape: Shape, now: StatLine, k: number, tds: number): StatLine {
  const line: StatLine = { ...now };
  for (const key of keysFor(position)) {
    const v = Math.round(g(shape, key) * k);
    line[key] = Math.max(Number(now[key] ?? 0), v);
  }
  const tk = tdKey(position, shape);
  const otherTds = ["pass_td", "rush_td", "rec_td"].filter((x) => x !== tk && !(position === "QB" && x === "rush_td"));
  const have = Number(now[tk] ?? 0) + sum(otherTds.map((x) => Number(now[x] ?? 0)));
  line[tk] = Math.max(Number(now[tk] ?? 0), Number(now[tk] ?? 0) + Math.max(0, tds - have));
  if (position === "RB" || position === "WR" || position === "TE") {
    // Catches can't outrun yards by much, and yards need catches.
    if (g(line, "rec_yd") > 0 && g(line, "rec") < 1) line["rec"] = 1;
  }
  return line;
}

export function describeLine(position: string, s: StatLine): string {
  const v = (k: string) => Math.round(Number(s[k] ?? 0));
  const td = v("pass_td") + v("rush_td") + v("rec_td");
  const tdText = (n: number) => (n === 1 ? "1 TD" : `${n} TDs`);
  const parts: string[] = [];
  if (position === "QB") {
    parts.push(`${v("pass_yd")} pass yds`, tdText(v("pass_td")));
    if (v("rush_yd") >= 10) parts.push(`${v("rush_yd")} rush yds`);
    if (v("rush_td")) parts.push(`${v("rush_td")} rush TD`);
    return parts.join(", ");
  }
  if (position === "RB") {
    parts.push(`${v("rush_yd")} rush yds`);
    if (v("rec")) parts.push(`${v("rec")} rec`, `${v("rec_yd")} rec yds`);
  } else {
    parts.push(`${v("rec")} catches`, `${v("rec_yd")} yds`);
    if (v("rush_yd") >= 10) parts.push(`${v("rush_yd")} rush yds`);
  }
  if (td) parts.push(tdText(td));
  return parts.join(", ");
}

/**
 * Two or three realistic ways for him to finish at `finish` points or more,
 * most likely first. Each line is his whole game, including what he already has.
 */
export function needLines(position: string, finish: number, games: StatLine[], now: StatLine, scoring: ScoringRules, max = 3): NeedLine[] {
  if (!lineSupported(position)) return [];
  const shape = averageShape(position, games);
  const qb = position === "QB";
  const avgTd = qb ? g(shape, "pass_td") : g(shape, "rush_td") + g(shape, "rec_td");
  const haveTd = qb ? g(now, "pass_td") : g(now, "rush_td") + g(now, "rec_td");
  const score = (s: StatLine) => scoreStatLine(s, position, scoring);
  if (score(now) >= finish) return [];

  const maxTd = position === "QB" ? 4 : 3;
  const found: { line: StatLine; cost: number }[] = [];
  for (let tds = Math.round(haveTd); tds <= maxTd; tds++) {
    // Smallest volume multiplier that gets there with this many TDs.
    let lo = 0, hi = 4;
    if (score(build(position, shape, now, hi, tds)) < finish) continue;
    for (let i = 0; i < 30; i++) {
      const mid = (lo + hi) / 2;
      if (score(build(position, shape, now, mid, tds)) >= finish) hi = mid;
      else lo = mid;
    }
    let line = build(position, shape, now, hi, tds);
    // Rounding can land a hair short; nudge the main yardage up a yard at a time.
    const main = position === "RB" ? "rush_yd" : qb ? "pass_yd" : "rec_yd";
    for (let i = 0; i < 40 && score(line) < finish; i++) line = { ...line, [main]: g(line, main) + 1 };
    if (score(line) < finish) continue;
    if (keysFor(position).some((k) => g(line, k) > (CAP[k] ?? Infinity) && g(line, k) > g(now, k))) continue;
    // Likelihood (lower cost = more likely): volume is roughly log-normal around
    // his normal game (spread VOLUME_SD), and touchdowns are a Poisson count whose
    // rate grows with the volume, since big games bring more scoring chances.
    const k = Math.max(hi, 0.05);
    const rate = Math.max(0.05, avgTd * k);
    const extra = Math.max(0, tds - Math.round(haveTd));
    const logPoisson = extra * Math.log(rate) - rate - logFactorial(extra);
    const cost = (Math.log(k) ** 2) / (2 * VOLUME_SD ** 2) - logPoisson;
    found.push({ line, cost });
  }
  const seen = new Set<string>();
  return found
    .sort((x, y) => x.cost - y.cost)
    .flatMap(({ line }) => {
      const text = describeLine(position, line);
      if (seen.has(text)) return [];
      seen.add(text);
      return [{ stats: line, text, points: r1(score(line)) }];
    })
    .slice(0, max);
}
