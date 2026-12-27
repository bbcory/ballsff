/**
 * Career — how he plays decides how fast he grows and how far (arcade look). Every game played by hand says how well what was asked of him was
 * answered (`GameResult.hand`: the right move, the right read, in time; not what came of it). His form follows that.
 *  - How fast: a good game teaches more than a lazy one.
 *  - How far: the last points to a ceiling are open to a man in good form only. Practice and training points take him up to there, playing well the
 *    rest. Nothing he has is ever taken: when his form drops, what is past it just stays.
 * A skipped game takes his form slowly toward a little under ordinary. The ceilings themselves are the builder's, as ever. Pure.
 */
import type { CareerPlayer, EngineKit, GameResult, GrowthTable, Ratings, Stage } from "./contract";

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
/** Somebody made before there was form: an ordinary one, until he has shown another. */
export const OLD_FORM = 0.5;
export const formOf = (p: Pick<CareerPlayer, "form">) => p.form ?? OLD_FORM;
/** Skipping goes a little under an ordinary game, so it is never the way round a poor thumb, nor as good as playing well. */
export const SKIP_FORM = 0.35;

type Rule = NonNullable<GrowthTable["hand"]>;
/** This game by hand, 0 (a lazy thumb's) to 1 (a good one's) at his position. Null: he didn't play it himself, or hardly. */
export function handOf(p: Pick<CareerPlayer, "pos">, r: Pick<GameResult, "hand" | "mode">, rule: Rule | undefined): number | null {
  const [lazy, good] = rule?.of[p.pos] ?? [0, 0];
  return !r.hand || r.mode === "sim" || r.hand.n < 1 || good <= lazy ? null : clamp01((r.hand.v - lazy) / (good - lazy));
}
/** What it does to what the game teaches. */
export const paceOf = (rule: Rule, hand: number) => rule.pace[0] + (rule.pace[1] - rule.pace[0]) * hand;
/** His form after it. A game he only played a few plays of says less. */
export function formAfter(p: Pick<CareerPlayer, "pos" | "form">, r: Pick<GameResult, "hand" | "mode">, rule: Rule | undefined, stage: Stage): number | undefined {
  if (!rule) return p.form;
  const h = handOf(p, r, rule);
  if (h === null && r.mode !== "sim") return p.form;
  if (h === null) return Math.round((formOf(p) + (SKIP_FORM - formOf(p)) * (rule.weigh[stage] ?? 0) * 0.5) * 1000) / 1000;
  const by = (rule.weigh[stage] ?? 0) * Math.min(1, r.hand!.n / rule.full);
  return Math.round((formOf(p) + (h - formOf(p)) * by) * 1000) / 1000;
}

/** How high each rating can go the way he plays now. Never below where it is. */
export function openTo(p: CareerPlayer, kit: Pick<EngineKit, "growth">): Ratings {
  const rule = kit.growth.hand;
  if (!rule) return p.ceil;
  const shut = Math.round((rule.shutAt?.[p.pos] ?? rule.shut) * (1 - clamp01(formOf(p))));
  // (Once the body goes, what a year took can be trained back as ever: that has its own, smaller, limit.)
  const old = kit.growth.age(p.pos, p.age).fade > 0;
  return Object.fromEntries(Object.entries(p.ceil).map(([k, c]) => [k, old && kit.growth.physical.includes(k) ? c : Math.max(Math.min(p.now[k] ?? 0, c), c - shut)]));
}
