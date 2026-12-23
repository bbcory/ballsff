/**
 * Career — BB Points for the big firsts. Each pays once per account and sport, for good, however many careers he plays.
 * Careers are kept on the phone, so nothing here can be checked: the amounts are small and there are only seven of them.
 */
import type { CareerSport, Fact } from "./contract";

export const CAREER_PAY = [
  { k: "signed", name: "Signed with a school", amount: 15 },
  { k: "pro", name: "Made it to the pros", amount: 40 },
  { k: "starter", name: "Started in the pros", amount: 25 },
  { k: "allstar", name: "First all-star season", amount: 40 },
  { k: "title", name: "Won a pro championship", amount: 60 },
  { k: "mvp", name: "Most valuable player", amount: 75 },
  { k: "hof", name: "Hall of Fame", amount: 100 },
] as const;
export type CareerPayKey = (typeof CAREER_PAY)[number]["k"];
export const CAREER_PAY_KEYS = CAREER_PAY.map((x) => x.k) as [CareerPayKey, ...CareerPayKey[]];
export const CAREER_REF = "career_first";
export const payRef = (sport: CareerSport, k: CareerPayKey) => `${sport}:${k}`;

/** Which firsts this career has reached. `s` on a fact is its season. */
export function firstsOf(facts: (Fact & { s?: number })[]): CareerPayKey[] {
  const has = (k: string, v?: string) => facts.some((f) => f.k === k && (v === undefined || f.v === v));
  const pro = facts.findIndex((f) => f.k === "roster.made" || (f.k === "stage" && f.v === "pro"));
  const out: CareerPayKey[] = [];
  if (has("commit")) out.push("signed");
  if (facts.some((f) => f.k === "roster.made") || has("draft.pick")) out.push("pro");
  if (pro >= 0 && facts.slice(pro).some((f) => f.k === "starter")) out.push("starter");
  if (has("allstar") || has("allpro")) out.push("allstar");
  if (has("title", "pro")) out.push("title");
  if (has("mvp")) out.push("mvp");
  if (has("hof", "in")) out.push("hof");
  return out;
}
