/**
 * Takeovers with a rule of their own (arcade). Only a career's own play ever carries one (session.ts `make`): ranked, online, franchise,
 * practice and the old look never do.
 */
import { arcadeOn } from "../../arcade";
import { DEF_AT, DEF_IDS, DEF_LINES, DEF_RULES, type DefTake } from "./def";
import { QB_IDS, QB_LINES, QB_RULES, type QbTake } from "./qb";
import { RB_IDS, RB_LINES, RB_RULES, type RbTake } from "./rb";
import { CATCH_CAP, NEEDS_CAP, OLD_ONES, REC_IDS, REC_LINES, REC_RULES, TE_IDS, type RecTake } from "./rec";
import type { TakeRule } from "./rule";

export type { Ctx, TakeRule } from "./rule";
export { downsLeft } from "./rule";
export { TAKE } from "./qb";

export type Take = QbTake | RbTake | RecTake | DefTake;

export const RULES: Record<Take, TakeRule> = {
  ...QB_RULES,
  ...RB_RULES,
  ...REC_RULES,
  ...DEF_RULES,
};
export const TAKE_LINE: Record<Take, string> = {
  ...QB_LINES,
  ...RB_LINES,
  ...REC_LINES,
  ...DEF_LINES,
};

/** The same ability id can mean a takeover at one position only. */
const BY_POS: Record<string, Record<string, Take>> = {
  QB: QB_IDS,
  RB: RB_IDS,
  WR: REC_IDS,
  TE: TE_IDS,
  EDGE: DEF_IDS,
  LB: { ...DEF_IDS, ...DEF_AT["LB"] },
  CB: DEF_IDS,
  S: { ...DEF_IDS, ...DEF_AT["S"] },
};
export const takeOf = (pos: string, id: string | undefined): Take | undefined => {
  const take = id ? BY_POS[pos]?.[id] : undefined;
  // (No cap, nothing to win: their rule as it was, only the picture. A tight end never has one, sim.ts.)
  return take && NEEDS_CAP.has(take) && (!CATCH_CAP.on || pos === "TE") ? OLD_ONES[take] : take;
};

/** The line under a takeover's name: the new one under the new look where it has a rule of its own, its own otherwise. */
export const takeLine = (pos: string, id: string | undefined, note: string | undefined): string => {
  const take = arcadeOn() ? takeOf(pos, id) : undefined;
  return (take && TAKE_LINE[take]) || (note ?? "");
};
/** The same for a quarterback builder's card, which has the ability alone. */
export const armLine = (a: { id: string; note: string }): string => takeLine("QB", a.id, a.note);
