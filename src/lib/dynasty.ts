/**
 * Dynasty format rules, shared by the create wizard, commissioner settings,
 * the rookie draft room and every dynasty screen.
 */

/** "playoff" = a Playoff League spun off a regular league after its season (playoff-league.ts). */
export type LeagueFormat = "redraft" | "keeper" | "dynasty" | "knockout" | "playoff";

/** Formats whose rosters carry over (keeper/dynasty) — knockout is a one-season redraft variant. */
export function isDynastyFormat(f: string | null | undefined) {
  return f === "dynasty" || f === "keeper";
}

export const FORMAT_LABELS: Record<LeagueFormat, string> = {
  redraft: "Redraft",
  keeper: "Keeper",
  dynasty: "Dynasty",
  knockout: "Knockout",
  playoff: "Playoff League",
};

export type RookieOrderRule = "max_pf" | "points" | "reverse" | "lottery" | "toilet_bowl" | "manual";

export const ORDER_RULE_LABELS: Record<RookieOrderRule, string> = {
  max_pf: "Reverse max potential points",
  points: "Reverse total points (full lineup rule)",
  reverse: "Reverse standings",
  lottery: "Lottery for non-playoff teams",
  toilet_bowl: "Toilet bowl: the consolation bracket winner gets the 1.01",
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
  rollover: "Offseason open",
  cut_resign: "Trades & roster moves",
  order_set: "Rookie draft order set",
  rookie_draft: "Rookie draft",
  preseason: "Preseason",
};

export const STAGE_HINTS: Record<OffseasonStage, string> = {
  in_season: "Nothing to do yet. The offseason opens once the championship is decided.",
  rollover: "Last season is saved in History. Rosters carried over, scores and schedule are cleared, and a new year of picks is on the board.",
  cut_resign: "Trade players and picks, and drop anyone you're done with. Rookies can't be added until the rookie draft is over.",
  order_set: "The rookie draft order is locked in. Traded picks follow their owners.",
  rookie_draft: "The rookie draft is open in the draft room.",
  preseason: "The rookie draft is done and free agency is open. Get down to the roster limit — the commissioner starts the season when everyone is set.",
};

/** What pressing Next does from each stage, shown to the commissioner before it runs. */
export const STAGE_NEXT: Record<OffseasonStage, { label: string; confirm: string; final?: boolean }> = {
  in_season: { label: "Start the offseason", confirm: "This closes the season: results, box scores, the draft and trades are saved to History, then scores, lineups and the schedule are cleared and the league moves to the next year. It can't be undone.", final: true },
  rollover: { label: "Open trades & roster moves", confirm: "Opens the trade and roster-move window before the rookie draft." },
  cut_resign: { label: "Set the rookie draft order", confirm: "Works out the rookie draft order from last season's results and locks every pick to its slot." },
  order_set: { label: "Open the rookie draft", confirm: "Starts the rookie draft now. The first team goes on the clock right away." },
  rookie_draft: { label: "Finish the rookie draft", confirm: "Moves to preseason. Only do this when the rookie draft is over." },
  preseason: { label: "Start the season", confirm: "Makes the new schedule and opens the season. Every team must be at or under the roster limit.", final: true },
};

/**
 * The rookie class the league drafts next. While a season runs (and in the
 * preseason after the rookie draft) the class of the league's own year is
 * already on rosters — through the startup draft or that year's rookie draft —
 * so the next one is a year out. During the offseason the league year has
 * already moved on, and its own class is the one about to be drafted.
 */
export function nextDraftClass(seasonYear: number, stage: OffseasonStage) {
  return stage === "in_season" || stage === "preseason" ? seasonYear + 1 : seasonYear;
}

/** Seasons whose rookie picks exist and can be traded right now. */
export function openPickSeasons(seasonYear: number, stage: OffseasonStage, pickYears: number) {
  const first = nextDraftClass(seasonYear, stage);
  return Array.from({ length: Math.max(1, pickYears) }, (_, i) => first + i);
}

/**
 * Rookie draft order before any lottery, first pick first. Teams that missed
 * the playoffs go worst record first (or, under the consolation rule, most
 * points in the playoff weeks first); playoff teams follow, worst regular
 * season first, with the runner-up second to last and the champion last.
 */
export function rookieOrderBasis(opts: {
  /** Regular-season standings, best team first. */
  standings: string[];
  playoffTeamIds: string[];
  championId?: string | null;
  runnerUpId?: string | null;
  /** Points each non-playoff team scored during the playoff weeks (consolation rule). */
  consolation?: Record<string, number> | null;
}) {
  const worstFirst = [...opts.standings].reverse();
  const inPlayoffs = new Set(opts.playoffTeamIds);
  let missed = worstFirst.filter((id) => !inPlayoffs.has(id));
  if (opts.consolation) {
    const c = opts.consolation;
    const rank = new Map(missed.map((id, i) => [id, i]));
    missed = [...missed].sort((a, b) => (c[b] ?? 0) - (c[a] ?? 0) || rank.get(a)! - rank.get(b)!);
  }
  const last = [opts.runnerUpId, opts.championId].filter((id): id is string => Boolean(id) && inPlayoffs.has(id as string));
  const made = worstFirst.filter((id) => inPlayoffs.has(id) && !last.includes(id));
  return [...missed, ...made, ...last];
}

/** Lottery odds weights for the teams that missed the playoffs (worst team first gets the most). */
export function lotteryWeights(missed: string[], topWeight: number) {
  const n = missed.length;
  return missed.map((teamId, i) => ({ teamId, weight: n <= 1 ? 1 : 1 + (n - 1 - i) * ((topWeight - 1) / (n - 1)) }));
}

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
  /** Last week players can be stashed on the taxi squad (0 = no deadline). Promoting is always allowed. */
  taxiDeadlineWeek: number;
  /** Taxi moves each team gets during the season (0 = no limit). A swap is one move; the offseason is free. See taxi-moves.ts. */
  taxiMovesPerSeason: number;
  /** A player a team moved up from taxi can't go back on that team's taxi. See taxi-moves.ts. */
  taxiNoReturn: boolean;
  contractsEnabled: boolean;
  capTotal: number;
  maxContractYears: number;
  /** Percent of remaining salary that sticks to you when you cut a player. */
  deadCapPct: number;
  /** Contracts (contracts.ts): the cheapest contract, rookie deal length, the premium on re-signing, and the franchise tag. */
  minSalary?: number;
  rookieContractYears?: number;
  resignPremiumPct?: number;
  franchiseTag?: boolean;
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
  taxiDeadlineWeek: 0,
  taxiMovesPerSeason: 0,
  taxiNoReturn: false,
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
  return value === "dynasty" || value === "keeper" || value === "knockout" || value === "playoff" ? value : "redraft";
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
    taxiDeadlineWeek: Math.min(18, Math.max(0, Math.floor(Number(rules.taxiDeadlineWeek)) || 0)),
    taxiMovesPerSeason: Math.min(20, Math.max(0, Math.floor(Number(rules.taxiMovesPerSeason)) || 0)),
    taxiNoReturn: Boolean(rules.taxiNoReturn),
    capTotal: int(rules.capTotal, 0, 10000, 200),
    maxContractYears: int(rules.maxContractYears, 1, 10, 4),
    deadCapPct: int(rules.deadCapPct, 0, 100, 50),
    minSalary: int(rules.minSalary ?? 1, 0, 500, 1),
    rookieContractYears: int(rules.rookieContractYears ?? 3, 1, 5, 3),
    resignPremiumPct: int(rules.resignPremiumPct ?? 10, 0, 100, 10),
    franchiseTag: rules.franchiseTag !== false,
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
 * The old fixed chart: every class the same, a straight line inside a round, 14% off per
 * year out. Live pick values no longer come from here (Dec 2026): they come from
 * pick-values.ts class curves through dynasty.server listPickAssets. This stays for the
 * taxi grade's reference scale, past-trade records and the no-market fallback.
 */
export function pickValue(round: number, slotPct: number | null, seasonsOut: number) {
  const pct = slotPct === null ? 0.5 : Math.min(1, Math.max(0, slotPct));
  const base = 7200 * Math.pow(0.52, round - 1);
  const withinRound = base * (1 - 0.55 * pct);
  // A pick two years out is worth less than the same pick this spring.
  const discount = Math.pow(0.86, Math.max(0, seasonsOut));
  return Math.round(withinRound * discount);
}

/**
 * Where an unslotted pick in the next rookie draft is likely to land, 0 (first
 * pick) to 1 (last), from the original team's place in the standings (worst
 * first). Early in a season it stays near the middle; it leans fully on the
 * standings once the regular season is over.
 */
export function projectedSlotPct(worstFirstIndex: number, teamCount: number, gamesPlayed: number, regularWeeks: number) {
  if (teamCount < 2 || worstFirstIndex < 0) return null;
  const raw = worstFirstIndex / (teamCount - 1);
  const sure = Math.min(1, Math.max(0, gamesPlayed / Math.max(1, regularWeeks)));
  return Math.round((0.5 + (raw - 0.5) * sure) * 1000) / 1000;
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

/* ---------------- Buy / sell plan ---------------- */

/** Age a player's dynasty value starts to slide, by position. */
export const SELL_AGE: Record<string, number> = { QB: 32, RB: 26, WR: 28, TE: 29 };

export function pastPrime(position: string, age: number | null | undefined) {
  const limit = SELL_AGE[position];
  return Boolean(limit && age && age >= limit);
}

export interface PlanPlayer { id: string; name: string; position: string; age: number | null; value: number }
export interface PlanMove extends PlanPlayer { teamId: string }
export interface TeamPlan { advice: string; sell: PlanMove[]; buy: PlanMove[] }

/**
 * Simple, concrete buy/sell plan from each team's window. Rebuilding teams
 * should sell their most valuable players who are past their prime for youth
 * and picks; contenders should buy exactly those players, since rebuilding
 * teams are the likeliest sellers. Only players worth a starter's value
 * (minValue) are named.
 */
export function windowPlans(
  teams: { teamId: string; window: Window; players: PlanPlayer[] }[],
  minValue = 2500,
  /** Other sports pass their own "past prime" test (football's SELL_AGE by default). */
  isPastPrime: (position: string, age: number | null | undefined) => boolean = pastPrime,
): Map<string, TeamPlan> {
  const sellersOf = (t: { teamId: string; players: PlanPlayer[] }) =>
    t.players.filter((p) => p.value >= minValue && isPastPrime(p.position, p.age)).sort((a, b) => b.value - a.value).map((p) => ({ ...p, teamId: t.teamId }));
  const market = teams.filter((t) => t.window === "rebuild" || t.window === "retool").flatMap(sellersOf).sort((a, b) => b.value - a.value);
  const out = new Map<string, TeamPlan>();
  for (const t of teams) {
    if (t.window === "rebuild" || t.window === "retool") {
      const sell = sellersOf(t).slice(0, 3);
      out.set(t.teamId, {
        advice: t.window === "rebuild"
          ? "Rebuilding: turn older starters into young players and picks before their value drops."
          : "Retooling: keep your young core, and move older starters for younger players or picks at fair prices.",
        sell,
        buy: [],
      });
    } else {
      const buy = market.filter((p) => p.teamId !== t.teamId).slice(0, 3);
      out.set(t.teamId, {
        advice: t.window === "contend"
          ? "Win now: use picks and young bench players to add proven starters from rebuilding teams."
          : "Competing: add a starter where you're thin, but don't give up your best young players.",
        sell: [],
        buy,
      });
    }
  }
  return out;
}
