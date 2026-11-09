/**
 * Dynasty format rules, shared by the create wizard, commissioner settings,
 * the rookie draft room and every dynasty screen.
 */

export type LeagueFormat = "redraft" | "keeper" | "dynasty" | "knockout";

/** Formats whose rosters carry over (keeper/dynasty) — knockout is a one-season redraft variant. */
export function isDynastyFormat(f: string | null | undefined) {
  return f === "dynasty" || f === "keeper";
}

export const FORMAT_LABELS: Record<LeagueFormat, string> = {
  redraft: "Redraft",
  keeper: "Keeper",
  dynasty: "Dynasty",
  knockout: "Knockout",
};

export type RookieOrderRule = "reverse" | "lottery" | "toilet_bowl" | "manual";

export const ORDER_RULE_LABELS: Record<RookieOrderRule, string> = {
  reverse: "Reverse standings",
  lottery: "Lottery for non-playoff teams",
  toilet_bowl: "Consolation bracket result",
  manual: "Commissioner sets it",
};

export type OffseasonStage =
  | "in_season"
  | "rollover"
  | "cut_resign"
  | "order_set"
  | "rookie_draft"
  | "preseason";

export const STAGE_ORDER: OffseasonStage[] = [
  "in_season",
  "rollover",
  "cut_resign",
  "order_set",
  "rookie_draft",
  "preseason",
];

export const STAGE_LABELS: Record<OffseasonStage, string> = {
  in_season: "Season running",
  rollover: "Rosters carried over",
  cut_resign: "Cut & re-sign window",
  order_set: "Rookie draft order set",
  rookie_draft: "Rookie draft",
  preseason: "Preseason — free agency open",
};

export const STAGE_HINTS: Record<OffseasonStage, string> = {
  in_season: "Nothing to do yet. The offseason opens once the final week is scored.",
  rollover: "Rosters carried over and contracts ticked down. Review your keeps.",
  cut_resign: "Get under the roster limit. Released players hit free agency.",
  order_set: "Order is locked in and picks are bound to their owners.",
  rookie_draft: "The rookie draft is open in the draft room.",
  preseason: "Waivers and free agency are open again. Start the new season when ready.",
};

export interface DynastyRules {
  /** Rounds in the yearly rookie draft. */
  rookieRounds: number;
  rookieSecondsPerPick: number;
  orderRule: RookieOrderRule;
  /** Odds weight for the worst team in a lottery, 1 = flat odds. */
  lotteryWeight: number;
  /** How many future seasons of picks exist and can be traded. */
  pickYears: number;
  taxiEnabled: boolean;
  taxiSize: number;
  /** Max NFL experience (in years) a player can have to sit on the taxi squad. */
  taxiMaxYears: number;
  taxiLocksInSeason: boolean;
  contractsEnabled: boolean;
  capTotal: number;
  maxContractYears: number;
  /** Percent of remaining salary that sticks to you when you cut a player. */
  deadCapPct: number;
  /** Keeper leagues only — how many players carry over. */
  keeperCount: number;
  /** Keeper leagues only — what a keeper costs (see keepers.ts). Defaults to the round he was drafted. */
  keeperCost?: "round" | "round_minus_one" | "free";
}

export const DEFAULT_DYNASTY: DynastyRules = {
  rookieRounds: 4,
  rookieSecondsPerPick: 14400,
  orderRule: "reverse",
  lotteryWeight: 3,
  pickYears: 3,
  taxiEnabled: true,
  taxiSize: 4,
  taxiMaxYears: 1,
  taxiLocksInSeason: false,
  contractsEnabled: false,
  capTotal: 200,
  maxContractYears: 4,
  deadCapPct: 50,
  keeperCount: 3,
};

export function normalizeDynasty(json: unknown): DynastyRules {
  const raw = (typeof json === "object" && json ? json : {}) as Partial<DynastyRules>;
  return { ...DEFAULT_DYNASTY, ...raw };
}

export function normalizeFormat(json: unknown, fallback?: string | null): LeagueFormat {
  const raw = (typeof json === "object" && json ? json : {}) as { format?: string };
  const value = raw.format ?? fallback ?? "redraft";
  return value === "dynasty" || value === "keeper" || value === "knockout" ? value : "redraft";
}

export function clampDynasty(rules: DynastyRules): DynastyRules {
  const int = (n: number, lo: number, hi: number, dflt: number) =>
    Math.min(hi, Math.max(lo, Math.floor(Number(n)) || dflt));
  return {
    ...rules,
    rookieRounds: int(rules.rookieRounds, 1, 8, 4),
    rookieSecondsPerPick: int(rules.rookieSecondsPerPick, 30, 172800, 14400),
    lotteryWeight: int(rules.lotteryWeight, 1, 10, 3),
    pickYears: int(rules.pickYears, 1, 4, 3),
    taxiSize: int(rules.taxiSize, 0, 10, 4),
    taxiMaxYears: int(rules.taxiMaxYears, 1, 3, 1),
    capTotal: int(rules.capTotal, 0, 10000, 200),
    maxContractYears: int(rules.maxContractYears, 1, 10, 4),
    deadCapPct: int(rules.deadCapPct, 0, 100, 50),
    keeperCount: int(rules.keeperCount, 0, 20, 3),
  };
}

/* ---------------- Pick labels and values ---------------- */

export function roundLabel(round: number) {
  const s = ["th", "st", "nd", "rd"];
  const v = round % 100;
  return `${round}${s[(v - 20) % 10] ?? s[v] ?? "th"}`;
}

export function pickLabel(pick: { season: number; round: number; slot?: number | null }) {
  if (pick.slot) return `${pick.season} ${pick.round}.${String(pick.slot).padStart(2, "0")}`;
  return `${pick.season} ${roundLabel(pick.round)}`;
}

/**
 * Value of a draft pick on the same 0–10,000 scale as dynasty player values.
 * An early first is elite, value decays fast through round one and slowly
 * after that. `slotPct` is 0 (first pick of the round) to 1 (last).
 */
export function pickValue(round: number, slotPct: number | null, seasonsOut: number) {
  const pct = slotPct === null ? 0.5 : Math.min(1, Math.max(0, slotPct));
  const base = 7200 * Math.pow(0.52, round - 1);
  const withinRound = base * (1 - 0.55 * pct);
  // A pick two years out is worth less than the same pick this spring.
  const discount = Math.pow(0.86, Math.max(0, seasonsOut));
  return Math.round(withinRound * discount);
}

/** How confident we are in a future pick's slot — used to draw the range bar. */
export function pickRange(round: number, slotPct: number | null, seasonsOut: number) {
  const mid = pickValue(round, slotPct, seasonsOut);
  if (slotPct !== null) return { low: mid, mid, high: mid };
  return {
    low: pickValue(round, 0.95, seasonsOut),
    mid,
    high: pickValue(round, 0.05, seasonsOut),
  };
}

/* ---------------- Team window ---------------- */

export type Window = "contend" | "compete" | "retool" | "rebuild";

export const WINDOW_LABELS: Record<Window, string> = {
  contend: "Win now",
  compete: "Competing",
  retool: "Retooling",
  rebuild: "Rebuilding",
};

export const WINDOW_TONES: Record<Window, string> = {
  contend: "text-primary",
  compete: "text-foreground",
  retool: "text-warning",
  rebuild: "text-muted-foreground",
};

/**
 * Window read from three inputs, each already scaled 0–1:
 * starter strength now, youth of the roster, and pick capital.
 */
export function teamWindow(strength: number, youth: number, capital: number): { window: Window; score: number } {
  const now = strength * 100;
  const future = (youth * 0.6 + capital * 0.4) * 100;
  const score = Math.round(now - future);
  if (score >= 18) return { window: "contend", score };
  if (score >= 0) return { window: "compete", score };
  if (score >= -18) return { window: "retool", score };
  return { window: "rebuild", score };
}

/** Age curve weight — how much of a player's value is still ahead of them. */
export function ageFactor(position: string, age: number | null) {
  if (!age) return 0.6;
  const peak = position === "QB" ? 29 : position === "RB" ? 25 : position === "TE" ? 27 : 26;
  const cliff = position === "QB" ? 37 : position === "RB" ? 29 : 32;
  if (age <= peak) return 1;
  const past = (age - peak) / Math.max(1, cliff - peak);
  return Math.max(0.15, 1 - past * 0.8);
}
