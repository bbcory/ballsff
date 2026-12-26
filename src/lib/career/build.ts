/**
 * Career — building him by the bars: what one slice takes from the others, what he's great at and gives up, and the moves he'll have. Both sports. Pure.
 * The pies and points underneath are pie.ts and math.ts; this is what the build screen (components/career/maker.tsx) says about them.
 */
import type { AnimSet, Build, BuilderTable, Pie, Slice } from "./contract";
import { attrsOf, blankBuild, bestOverall, meets } from "./math";
import { biggest, evenPie, pieOf, ranked, sliceOk, STEP, type PieKind } from "./pie";

/**
 * One slice up or down a step. More here means less there: what it gains comes off the biggest of the others, his best one last, and what it
 * loses goes to his best one. The same pie back when there's nowhere to take it from or put it.
 */
export function push(t: Pick<BuilderTable, "pies">, pie: Pie, kind: PieKind, k: string, by: 1 | -1): { pie: Pie; other: Slice } | null {
  const list = t.pies[kind];
  const cut = pie[kind];
  const max = biggest(list.length);
  const now = cut[k] ?? 0;
  if (by > 0 ? now + STEP > max : now - STEP < STEP) return null;
  const order = ranked(t, pie, kind).filter((x) => x.slice.k !== k);
  const other = by > 0 ? [...order.slice(1), order[0]!].find((x) => x.pct > STEP) : order.find((x) => x.pct + STEP <= max);
  if (!other) return null;
  return { pie: { ...pie, [kind]: { ...cut, [k]: now + by * STEP, [other.slice.k]: other.pct - by * STEP } }, other: other.slice };
}

/** How good a rating is, in a word. */
export const wordFor = (v: number) => (v >= 95 ? "Elite" : v >= 88 ? "Great" : v >= 79 ? "Good" : v >= 69 ? "Okay" : "Weak");
/** What a slice comes to in this build: the average of its ratings. */
export const sliceNow = (s: Slice, b: Build) => Math.round(s.attrs.reduce((n, k) => n + (b.ceil[k] ?? 0), 0) / s.attrs.length);

/** His three best ratings and his two worst, next to what somebody even at his position and size would have. */
export function sides(t: BuilderTable, b: Build): { great: string[]; less: string[] } {
  const plain = t.fill(blankBuild(t, b.body, evenPie(t)));
  const skill = new Set(t.pies.skill.flatMap((s) => s.attrs));
  const rows = attrsOf(t)
    .filter((k) => skill.has(k))
    .map((k) => ({ k, v: b.ceil[k] ?? 0, by: (b.ceil[k] ?? 0) - (plain.ceil[k] ?? 0) }));
  const great = rows.filter((x) => x.v >= 79).sort((x, y) => y.v + y.by * 0.6 - (x.v + x.by * 0.6)).slice(0, 3);
  const taken = new Set(great.map((x) => x.k));
  const less = rows.filter((x) => !taken.has(x.k)).sort((x, y) => x.v + x.by * 0.6 - (y.v + y.by * 0.6)).slice(0, 2);
  return { great: great.map((x) => x.k), less: less.map((x) => x.k) };
}

/** The best moves he'll have when he's grown, the hardest ones to get first, one of a kind. */
export function movesOf(anims: AnimSet[], b: Build, n = 3): AnimSet[] {
  const mine = anims.filter((a) => {
    const who = (a as AnimSet & { positions?: string[] }).positions;
    return !a.free && (!who || who.includes(b.pos)) && Object.keys(a.need).length > 0 && sliceOk(a, b.pie) && meets(b, b.ceil, a);
  });
  const hard = (a: AnimSet) => Math.max(...Object.values(a.need)) + (a.slice ? 6 : 0);
  const out: AnimSet[] = [];
  for (const a of [...mine].sort((x, y) => hard(y) - hard(x))) if (!out.some((x) => x.slot === a.slot)) out.push(a);
  return out.slice(0, n);
}

/** A style: a finished build with a name, from the position's ready-made ones. */
export interface Style {
  name: string;
  note: string;
  build: Build;
  best: number;
}
export const stylesOf = (t: BuilderTable): Style[] => t.starters.map((s) => ({ name: s.name, note: s.note, build: s.build, best: bestOverall(t, s.build) }));

/** His body or his pie changed: the points spent again to suit. */
export const rebuild = (t: BuilderTable, b: Build, change: { body?: Build["body"]; pie?: Pie }): Build => t.fill(blankBuild(t, change.body ?? b.body, change.pie ?? b.pie ?? pieOf(t, t.pies.sets.skill[0]!, t.pies.sets.body[0]!)));
