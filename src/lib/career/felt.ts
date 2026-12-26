/**
 * Career mode — what a rating is worth in games, from games really played: scripts/career-review/felt.ts plays the same games with a rating at 60,
 * 75 and 90 and counts what that rating is for. The builder says these numbers and no others. Pure.
 */
import type { Build, BuilderTable, Ratings } from "./contract";
import { FELT } from "./felt-data";
import { BOTTOM } from "./open";

export interface Felt {
  /** What he'd notice: "Threes that go in". */
  label: string;
  unit: "" | "%" | " mph" | " yards";
  /** At 60, 75 and 90, everything else the same. */
  at: [number, number, number];
  /** Fewer is better ("Passes picked off"). */
  less?: true;
}
/** Only his own position's: nobody borrows another one's numbers, and one or two of them are not a measurement. */
const ENOUGH = 5;
const of = (pos: string): Record<string, Felt> => (Object.keys(FELT[pos] ?? {}).length >= ENOUGH ? FELT[pos]! : {});

/** What it is worth at `v`: straight between what was measured, and on past the ends at the same slope. */
function worth(f: Felt, v: number): number {
  const [a, b, c] = f.at;
  return v <= 75 ? b + ((v - 75) / 15) * (b - a) : b + ((v - 75) / 15) * (c - b);
}
export interface Sight {
  label: string;
  unit: Felt["unit"];
  less: boolean;
  v: number;
}
/** Everything about how he plays that his ratings are known to move. Two ratings that move the same thing add up. */
export function sightsOf(t: Pick<BuilderTable, "pos">, r: Ratings): Sight[] {
  const out = new Map<string, Sight & { n: number }>();
  for (const [k, f] of Object.entries(of(t.pos))) {
    const v = worth(f, r[k] ?? BOTTOM);
    const mid = worth(f, 75);
    const had = out.get(f.label);
    if (had) had.v += v - mid;
    else out.set(f.label, { label: f.label, unit: f.unit, less: !!f.less, v, n: 1 });
  }
  return [...out.values()].map(({ label, unit, less, v }) => ({ label, unit, less, v: Math.max(0, unit === "%" ? Math.min(99, v) : v) }));
}
export interface Change {
  label: string;
  from: string;
  to: string;
  /** Better or worse for him. */
  good: boolean;
  /** How big it is next to what the whole slider moves it (0…1 and over). */
  size: number;
}
const show = (v: number, unit: Felt["unit"]) => `${unit === "%" ? Math.round(v) : v.toFixed(1)}${unit === "%" ? " of 100" : unit || " a game"}`;
/** What changes in how he plays from one build to another, the biggest first. Only what shows once it is rounded for the screen. */
export function changes(t: Pick<BuilderTable, "pos">, a: Pick<Build, "ceil">, b: Pick<Build, "ceil">): Change[] {
  const was = new Map(sightsOf(t, a.ceil).map((s) => [s.label, s]));
  const span = new Map<string, number>();
  for (const f of Object.values(of(t.pos))) span.set(f.label, Math.max(span.get(f.label) ?? 0, Math.abs(f.at[2] - f.at[0])));
  return sightsOf(t, b.ceil)
    .map((s) => {
      const w = was.get(s.label)!;
      return { label: s.label, from: show(w.v, s.unit), to: show(s.v, s.unit), good: s.v > w.v !== s.less, size: Math.abs(s.v - w.v) / Math.max(0.001, span.get(s.label)!) };
    })
    .filter((c) => c.from !== c.to)
    .sort((x, y) => y.size - x.size);
}
/** Was this position measured? Until it was, the screens say nothing about it: not knowing is not "no difference". */
export const measured = (t: Pick<BuilderTable, "pos">) => Object.keys(of(t.pos)).length > 0;
