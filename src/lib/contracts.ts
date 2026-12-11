/**
 * Contracts and a hard salary cap for dynasty football leagues (Dec 11, 2026; Cory's choices:
 * salaries priced from value when contracts start, then rookie scale and waiver bids; a hard
 * cap; expiring players can be re-signed, franchise-tagged or let go; a player who got worse or
 * older re-signs for less; rookie deals are 3 years). Pure, tested in tests/contracts.test.ts.
 * Storage and every check: contracts.server.ts.
 *
 * How a player gets his contract (contracts.server syncContracts):
 *   Already on a roster when contracts start, startup draft, keeper, commissioner add
 *       -> value price (valuePrices), years by age (yearsForAge)
 *   Rookie draft  -> rookieSalary by overall pick, rookieYears (3)
 *   Waiver claim  -> his winning bid (at least the minimum), 1 year
 *   Free agent    -> the minimum, 1 year
 *   Startup auction -> his auction price, years by age
 *   Trade         -> his contract comes with him
 *
 * The cap is hard: an add, a claim, a trade, a re-sign or a tag that would leave a team over the
 * cap (or further over it) is refused. Rookie draft picks are never blocked; a team pushed over by
 * them can't add anyone until it's back under.
 *
 * Years count seasons including the current one, and drop by one at each season rollover. A
 * contract that hits 0 is "expiring": in the offseason the team re-signs (priced from his value
 * now, plus the league's re-sign premium, so a player who slipped gets cheaper), tags him (one a
 * year, 1 season, top-5-at-his-position price) or lets him walk. Anything undecided walks when the
 * rookie draft starts. Cutting a player with years left leaves dead money (deadCapPct of what's
 * left) on this season's cap.
 */
import type { DynastyRules } from "./dynasty";

export type ContractKind = "value" | "rookie" | "waiver" | "free_agent" | "auction" | "resign" | "tag" | "commish";

export interface CapRules {
  cap: number;
  minSalary: number;
  maxYears: number;
  rookieYears: number;
  deadCapPct: number;
  resignPremiumPct: number;
  franchiseTag: boolean;
}

export function capRules(d: Pick<DynastyRules, "capTotal" | "maxContractYears" | "deadCapPct"> & Partial<Pick<DynastyRules, "minSalary" | "rookieContractYears" | "resignPremiumPct" | "franchiseTag">>): CapRules {
  const cap = Math.max(10, Math.round(Number(d.capTotal) || 200));
  return {
    cap,
    minSalary: Math.max(0, Math.min(Math.round(cap / 20), Math.round(Number(d.minSalary ?? 1)))),
    maxYears: Math.max(1, Math.min(10, Math.round(Number(d.maxContractYears) || 4))),
    rookieYears: Math.max(1, Math.min(5, Math.round(Number(d.rookieContractYears ?? 3) || 3))),
    deadCapPct: Math.max(0, Math.min(100, Math.round(Number(d.deadCapPct ?? 50)))),
    resignPremiumPct: Math.max(0, Math.min(100, Math.round(Number(d.resignPremiumPct ?? 10)))),
    franchiseTag: d.franchiseTag !== false,
  };
}

/** Share of the league's total cap that value prices fill, so the average team starts with room to work. */
export const VALUE_FILL = 0.85;
/** How much stars cost over role players: prices follow value to this power. */
export const VALUE_POWER = 1.35;
/** No single contract above this share of the cap. */
export const MAX_SHARE = 0.3;

/**
 * Prices from dynasty value, scaled to this league: every rostered player's value^1.35 shares
 * 85% of all teams' cap combined. `values` should be every rostered player in the league (or the
 * pool you're pricing against), so prices mean the same thing for every team.
 */
export function valuePrices(values: { id: string; value: number }[], r: CapRules, teams: number): Map<string, number> {
  const out = new Map<string, number>();
  const w = values.map((v) => ({ id: v.id, w: Math.pow(Math.max(0, Number(v.value) || 0), VALUE_POWER) }));
  const total = w.reduce((s, x) => s + x.w, 0);
  const pot = VALUE_FILL * r.cap * Math.max(1, teams);
  for (const x of w) {
    const raw = total > 0 ? (pot * x.w) / total : r.minSalary;
    out.set(x.id, Math.max(r.minSalary, Math.min(Math.round(r.cap * MAX_SHARE), Math.round(raw))));
  }
  return out;
}

/** Years on a first contract by age: young players longer, older ones shorter. */
export function yearsForAge(age: number | null | undefined, r: CapRules): number {
  const a = Number(age);
  const y = !Number.isFinite(a) || a <= 0 ? 2 : a <= 24 ? 4 : a <= 27 ? 3 : a <= 29 ? 2 : 1;
  return Math.max(1, Math.min(r.maxYears, y));
}

/** Rookie scale: 1.01 costs 5% of the cap, sliding down through the second round; later rounds are the minimum. */
export function rookieSalary(overallPick: number, teams: number, r: CapRules): number {
  const n = Math.max(1, teams);
  const o = Math.max(1, Math.floor(overallPick));
  const slide = Math.max(0, 1 - (o - 1) / (2 * n));
  return Math.max(r.minSalary, Math.round(r.cap * 0.05 * Math.pow(slide, 1.6)));
}

/** A waiver pickup's salary: his winning bid, never under the minimum. */
export const waiverSalary = (bid: number | null | undefined, r: CapRules) => Math.max(r.minSalary, Math.round(Number(bid) || 0));

/** Re-sign price: what he's worth now plus the league's premium. A player who slipped re-signs for less. */
export function resignPrice(valuePriceNow: number, r: CapRules): number {
  return Math.max(r.minSalary, Math.round(valuePriceNow * (1 + r.resignPremiumPct / 100)));
}

/** Franchise tag price: the average of the five highest prices at his position, and never below his re-sign price. */
export function tagPrice(positionPrices: number[], resign: number, r: CapRules): number {
  const top = [...positionPrices].sort((a, b) => b - a).slice(0, 5);
  const avg = top.length ? top.reduce((s, x) => s + x, 0) / top.length : resign;
  return Math.max(r.minSalary, resign, Math.round(avg));
}

/** Dead money from cutting a player: the league's share of everything left on his deal (expired deals leave none). */
export function deadMoney(salary: number, yearsLeft: number, r: CapRules): number {
  return Math.round((Math.max(0, salary) * Math.max(0, yearsLeft) * r.deadCapPct) / 100);
}

export interface CapLine { salary: number; years: number; status: string }

/** What a team has on the books this season: active deals plus this season's dead money. Expiring deals count 0 until re-signed. */
export function capUsed(contracts: CapLine[], dead: number): { salaries: number; dead: number; used: number } {
  const salaries = contracts.filter((c) => c.status === "active").reduce((s, c) => s + Math.max(0, c.salary), 0);
  return { salaries, dead, used: salaries + dead };
}

/**
 * The hard cap: a move is allowed when the team ends under the cap, or when it doesn't add salary
 * (so a team that's over can always cut, trade down or stand pat). Returns the problem in words, or null.
 */
export function capProblem(teamName: string, usedBefore: number, usedAfter: number, r: CapRules, mine = true): string | null {
  if (usedAfter <= r.cap || usedAfter <= usedBefore) return null;
  const over = usedAfter - r.cap;
  return mine
    ? `That puts you $${over} over the $${r.cap} salary cap. Cut or trade salary first (you have $${Math.max(0, r.cap - usedBefore)} of room).`
    : `That puts ${teamName} $${over} over the $${r.cap} salary cap.`;
}

export const KIND_LABEL: Record<ContractKind, string> = {
  value: "Starting deal", rookie: "Rookie deal", waiver: "Waiver bid", free_agent: "Free agent", auction: "Auction", resign: "Re-signed", tag: "Franchise tag", commish: "Set by commish",
};

/** "3 yrs" / "1 yr" / "Expiring". */
export const yearsLabel = (years: number, status: string) => (status === "expiring" ? "Expiring" : `${years} yr${years === 1 ? "" : "s"}`);
