/**
 * League rules sheet — pure content (tested in tests/league-rules-sheet.test.ts).
 *
 * Turns a football league's settings into the header and sections that
 * league-rules-card.ts draws as shareable phone-screen images. Nothing here
 * touches the DOM, so the same content can be checked in tests.
 */
import { FORMAT_LABELS, ORDER_RULE_LABELS, type LeagueFormat, type RookieOrderRule } from "./dynasty";
import { draftTimeLabel } from "./draft-schedule";
import { lateClockOf } from "./draft-rules";
import { IR_RULE_OPTIONS, irRuleWords, normalizeIrRule } from "./ir-rules";
import { isSuperflexSlots, minDraftRounds, type LeagueSettings, type ScoringRules, type SlotDef } from "./league-settings";

export interface RulesRow {
  label: string;
  value: string;
  /** Optional small line under the label. */
  note?: string | undefined;
}

export type RulesSection =
  | { kind: "lineup"; title: string; chips: { label: string; sub: string }[]; extras: { label: string; value: string }[] }
  | { kind: "rows"; title: string; rows: RulesRow[]; columns: 1 | 2 }
  | { kind: "teams"; title: string; teams: { name: string; manager: string; badge?: string }[] };

export interface RulesSheet {
  name: string;
  /** e.g. "12-Team Superflex Dynasty" */
  title: string;
  /** e.g. "Full PPR · TE Premium +0.5 · 2026 season" */
  subtitle: string;
  /** Plain-language description of how the format works. */
  about: string;
  badges: string[];
  tiles: { label: string; value: string }[];
  sections: RulesSection[];
}

export interface RulesInput {
  name: string;
  season: number | null;
  settings: LeagueSettings;
  teams?: { name: string; manager: string | null }[];
  commissioners?: string[];
  draft?: { status: string | null; kind: string | null; completedAt: string | null; rounds: number | null } | null;
}

const BENCHISH = new Set(["BN", "IR", "IL", "TAXI"]);
const SLOT_SUB: Record<string, string> = {
  QB: "Quarterback", RB: "Running back", WR: "Wide receiver", TE: "Tight end", K: "Kicker", DEF: "Defense / ST",
  FLEX: "RB / WR / TE", SUPERFLEX: "QB / RB / WR / TE", OP: "QB / RB / WR / TE", WRRB: "RB / WR", RBWR: "RB / WR", WRTE: "WR / TE",
};
const SLOT_SHORT: Record<string, string> = { SUPERFLEX: "SF", OP: "OP", DEF: "D/ST", WRRB: "W/R", RBWR: "W/R", WRTE: "W/T" };
const count = (slots: SlotDef[], slot: string) => slots.filter((s) => s.slot === slot).reduce((n, s) => n + s.count, 0);

/** "+4", "−2", "0.5" style point values. */
export function pts(v: number) {
  const r = Math.round(v * 100) / 100;
  if (r === 0) return "0";
  return `${r > 0 ? "+" : "−"}${Math.abs(r)}`;
}

/** Per-yard scoring in the form people use: "1 pt / 25 yds". */
export function perYard(v: number) {
  if (!v) return "0";
  const per = 1 / Math.abs(v);
  if (Math.abs(per - Math.round(per)) < 0.01) return `${v < 0 ? "−" : ""}1 pt / ${Math.round(per)} yds`;
  return `${pts(v)} per yd`;
}

export function scoringLabel(s: ScoringRules) {
  if (s.preset === "ppr") return "Full PPR";
  if (s.preset === "half_ppr") return "Half PPR";
  if (s.preset === "standard") return "Standard (no PPR)";
  if (s.rec === 1) return "PPR (custom)";
  if (s.rec === 0.5) return "Half PPR (custom)";
  if (!s.rec) return "Non-PPR (custom)";
  return `${s.rec} PPR (custom)`;
}

function weeks(list: number[]) {
  if (!list.length) return "—";
  const a = Math.min(...list), b = Math.max(...list);
  return a === b ? `Week ${a}` : `Weeks ${a}–${b}`;
}

/** Playoff byes: teams that skip round one when the field isn't a power of two. */
export function playoffByes(teams: number) {
  if (teams <= 1) return 0;
  let size = 1;
  while (size < teams) size *= 2;
  return size - teams;
}

function clock(sec: number) {
  if (sec < 60) return `${sec} sec`;
  if (sec < 3600) return `${Math.round(sec / 60)} min`;
  const h = sec / 3600;
  return `${Math.round(h * 10) / 10} hr${h === 1 ? "" : "s"}`;
}

function time12(hhmm: string) {
  const [h = 0, m = 0] = hhmm.split(":").map(Number);
  const ap = h >= 12 ? "PM" : "AM";
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${ap} ET`;
}

const DAY: Record<string, string> = { sun: "Sunday", mon: "Monday", tue: "Tuesday", wed: "Wednesday", thu: "Thursday", fri: "Friday", sat: "Saturday" };

function about(format: LeagueFormat, s: LeagueSettings) {
  const d = s.dynasty;
  if (format === "dynasty") {
    const taxi = d.taxiEnabled ? ` A ${d.taxiSize}-spot taxi squad stashes ${d.taxiMaxYears <= 1 ? "rookies" : `players in their first ${d.taxiMaxYears} seasons`} without using a roster spot.` : "";
    return `Rosters carry over every season: you keep your whole team. New talent comes from a ${d.rookieRounds}-round rookie draft each year, and rookie picks up to ${d.pickYears} season${d.pickYears === 1 ? "" : "s"} out can be traded.${taxi}`;
  }
  if (format === "keeper") {
    const cost = d.keeperCost === "free" ? "costs nothing" : d.keeperCost === "round_minus_one" ? "costs a pick one round earlier than where he was drafted" : "costs the pick in the round where he was drafted";
    return `Everyone redrafts each season, but each team can keep up to ${d.keeperCount} player${d.keeperCount === 1 ? "" : "s"}. A keeper ${cost}.`;
  }
  if (format === "knockout") {
    const k = s.knockout;
    return `Guillotine: the lowest-scoring team each week is knocked out and its players go to waivers. ${k.graceWeeks ? `No cuts in the first ${k.graceWeeks} week${k.graceWeeks === 1 ? "" : "s"}. ` : ""}The last ${k.finalists} teams play for the title in Week ${k.finalWeek}.`;
  }
  if (format === "playoff") return "A new draft from the 14 NFL playoff teams only, then a head-to-head bracket from Wild Card weekend to the Super Bowl. The final adds the Conference round and the Super Bowl. Knocked-out NFL players score 0; waivers open between rounds.";
  return "One season. Every team drafts a brand-new roster each year.";
}

export function buildRulesSheet(input: RulesInput): RulesSheet {
  const s = input.settings;
  const format = (s.format ?? "redraft") as LeagueFormat;
  const sf = isSuperflexSlots(s.slots);
  const twoQb = count(s.slots, "QB") >= 2 && !count(s.slots, "SUPERFLEX") && !count(s.slots, "OP");
  const qbTag = twoQb ? "2QB " : sf ? "Superflex " : "";
  const sc = s.scoring;
  const starters = s.slots.filter((x) => !BENCHISH.has(x.slot)).reduce((n, x) => n + x.count, 0);
  const bench = count(s.slots, "BN");
  const ir = count(s.slots, "IR") + count(s.slots, "IL");
  const taxi = format === "dynasty" && s.dynasty.taxiEnabled ? s.dynasty.taxiSize : 0;
  const hasK = count(s.slots, "K") > 0, hasDef = count(s.slots, "DEF") > 0;

  const badges = [
    FORMAT_LABELS[format],
    sf ? (twoQb ? "2QB" : "Superflex") : "1QB",
    scoringLabel(sc),
    ...(sc.rec_te_bonus ? [`TE Premium ${pts(sc.rec_te_bonus)}`] : []),
    ...(sc.pass_td >= 6 ? ["6-pt passing TDs"] : []),
    ...(s.schedule.best_ball ? ["Best ball"] : []),
    ...(!hasK && !hasDef ? ["No K / DST"] : !hasK ? ["No kickers"] : !hasDef ? ["No DST"] : []),
  ];

  const subtitle = [scoringLabel(sc), sc.rec_te_bonus ? `TE Premium ${pts(sc.rec_te_bonus)}` : null, input.season ? `${input.season} season` : null]
    .filter(Boolean)
    .join(" · ");

  const tiles = [
    { label: "Teams", value: String(s.teamCount) },
    { label: "Starters", value: String(starters) },
    { label: "Roster spots", value: String(starters + bench) },
    { label: "Playoff teams", value: String(s.schedule.playoff_teams) },
  ];

  const sections: RulesSection[] = [];

  // Roster
  const chips: { label: string; sub: string }[] = [];
  for (const slot of s.slots) {
    if (BENCHISH.has(slot.slot)) continue;
    for (let i = 0; i < slot.count; i++) chips.push({ label: SLOT_SHORT[slot.slot] ?? slot.slot, sub: SLOT_SUB[slot.slot] ?? slot.slot });
  }
  sections.push({
    kind: "lineup",
    title: "Starting lineup",
    chips,
    extras: [
      { label: "Bench", value: String(bench) },
      { label: "IR", value: String(ir) },
      ...(taxi ? [{ label: "Taxi", value: String(taxi) }] : []),
      { label: "Total", value: String(starters + bench + ir + taxi) },
    ],
  });

  // Season & playoffs
  const byes = playoffByes(s.schedule.playoff_teams);
  const lock = s.lockLineupsAt === "nfl_game_start" ? "At each player's kickoff" : s.lockLineupsAt === "first_kickoff" ? "Whole lineup at the week's first kickoff" : s.lockLineupsAt === "weekly" ? "Once a week" : "Weekly lock time";
  sections.push({
    kind: "rows",
    title: "Season & playoffs",
    columns: 1,
    rows: [
      { label: "Regular season", value: `Weeks ${Math.min(s.schedule.regular_season_weeks, Math.max(1, s.schedule.first_week ?? 1))}–${s.schedule.regular_season_weeks}`, ...((s.schedule.first_week ?? 1) > 1 ? { note: "Started mid-season: earlier weeks don't count" } : {}) },
      { label: "Playoffs", value: `${s.schedule.playoff_teams} teams · ${weeks(s.schedule.playoff_weeks)}` },
      ...(byes > 0 && s.schedule.playoff_teams > 1 ? [{ label: "First-round byes", value: `Top ${byes} seed${byes === 1 ? "" : "s"}` }] : []),
      ...((s.schedule.points_wildcards ?? 0) > 0 ? [{ label: "Points wildcard", value: `Last ${s.schedule.points_wildcards === 1 ? "spot" : `${s.schedule.points_wildcards} spots`} by points`, note: "Most points among teams that missed on record; wildcards take the lowest seeds" }] : []),
      ...(s.schedule.median_game ? [{ label: "League median game", value: "On", note: "Every week each team also plays the median score: top half wins, bottom half loses" }] : []),
      { label: "Tiebreaker", value: s.schedule.tiebreaker === "points_for" ? "Points scored" : s.schedule.tiebreaker === "head_to_head" ? "Head-to-head" : "Points against" },
      { label: "Lineups lock", value: s.schedule.best_ball ? "Best ball: top scorers start automatically" : lock },
      ...(s.schedule.auto_sub && !s.schedule.best_ball ? [{ label: "Auto-sub", value: "Allowed", note: "A manager can have a ruled-out starter replaced by his best healthy bench player before kickoff" }] : []),
      ...(s.schedule.rivalry?.enabled ? [{ label: "Rivalry week", value: `Week ${s.schedule.rivalry.week}` }] : []),
    ],
  });

  // Scoring
  const passing: RulesRow[] = [
    { label: "Passing yards", value: perYard(sc.pass_yd) },
    { label: "Passing TD", value: pts(sc.pass_td) },
    { label: "Interception", value: pts(sc.pass_int) },
    { label: "2-pt pass", value: pts(sc.pass_2pt) },
  ];
  const rushing: RulesRow[] = [
    { label: "Rushing yards", value: perYard(sc.rush_yd) },
    { label: "Rushing TD", value: pts(sc.rush_td) },
  ];
  const receiving: RulesRow[] = [
    { label: "Reception", value: pts(sc.rec) },
    ...(sc.rec_te_bonus ? [{ label: "TE reception bonus", value: pts(sc.rec_te_bonus) }] : []),
    { label: "Receiving yards", value: perYard(sc.rec_yd) },
    { label: "Receiving TD", value: pts(sc.rec_td) },
  ];
  const misc: RulesRow[] = [
    { label: "Fumble lost", value: pts(sc.fum_lost) },
    { label: "2-pt run / catch", value: pts(sc.rush_rec_2pt) },
  ];
  const extra = (key: keyof ScoringRules, label: string, list: RulesRow[], fmt: (v: number) => string = pts) => {
    const v = Number(sc[key] ?? 0);
    if (v) list.push({ label, value: fmt(v) });
  };
  extra("pass_fd", "Passing 1st down", passing);
  extra("bonus_pass_300", "300+ yd game", passing);
  extra("bonus_pass_400", "400+ yd game", passing);
  extra("pass_td_40", "40+ yd TD bonus", passing);
  extra("pass_td_50", "50+ yd TD bonus", passing);
  extra("rush_fd", "Rushing 1st down", rushing);
  extra("bonus_rush_100", "100+ yd game", rushing);
  extra("bonus_rush_200", "200+ yd game", rushing);
  extra("rush_td_40", "40+ yd TD bonus", rushing);
  extra("rush_td_50", "50+ yd TD bonus", rushing);
  extra("rec_fd", "Receiving 1st down", receiving);
  extra("bonus_rec_100", "100+ yd game", receiving);
  extra("bonus_rec_200", "200+ yd game", receiving);
  extra("rec_td_40", "40+ yd TD bonus", receiving);
  extra("rec_td_50", "50+ yd TD bonus", receiving);
  extra("fum", "Any fumble", misc);
  extra("ret_yd", "Return yards", misc, perYard);
  extra("st_td", "Return TD", misc);
  sections.push({ kind: "rows", title: `Scoring · Passing`, columns: 2, rows: passing });
  sections.push({ kind: "rows", title: `Scoring · Rushing, receiving & other`, columns: 2, rows: [...rushing, ...receiving, ...misc] });
  if (hasK) {
    const k: RulesRow[] = [
      { label: "FG 0–39", value: pts(sc.fg_0_39) },
      { label: "FG 40–49", value: pts(sc.fg_40_49) },
      { label: "FG 50+", value: pts(sc.fg_50_plus) },
      { label: "Missed FG", value: pts(sc.fg_miss) },
      { label: "Extra point", value: pts(sc.xp) },
    ];
    extra("xp_miss", "Missed XP", k);
    sections.push({ kind: "rows", title: "Scoring · Kicking", columns: 2, rows: k });
  }
  if (hasDef) {
    const split = sc.def_pa_22_27 != null;
    const pa: [string, number][] = [
      ["0", sc.def_pa_0], ["1–6", sc.def_pa_1_6], ["7–13", sc.def_pa_7_13], ["14–17", sc.def_pa_14_17],
      ...(split ? ([["18–21", sc.def_pa_18_27], ["22–27", sc.def_pa_22_27 ?? 0]] as [string, number][]) : ([["18–27", sc.def_pa_18_27]] as [string, number][])),
      ["28–34", sc.def_pa_28_34], ["35–45", sc.def_pa_35_45], ["46+", sc.def_pa_46_plus],
    ];
    const d: RulesRow[] = [
      { label: "Sack", value: pts(sc.def_sack) },
      { label: "Interception", value: pts(sc.def_int) },
      { label: "Fumble recovery", value: pts(sc.def_fum_rec) },
      { label: "Defensive TD", value: pts(sc.def_td) },
      { label: "Safety", value: pts(sc.def_safety) },
      { label: "Blocked kick", value: pts(sc.def_block_kick) },
      ...pa.map(([band, v]) => ({ label: `${band} pts allowed`, value: pts(v) })),
    ];
    const ya: [string, keyof ScoringRules][] = [["0–99", "def_ya_0_99"], ["100–199", "def_ya_100_199"], ["200–299", "def_ya_200_299"], ["300–349", "def_ya_300_349"], ["350–399", "def_ya_350_399"], ["400–449", "def_ya_400_449"], ["450–499", "def_ya_450_499"], ["500–549", "def_ya_500_549"], ["550+", "def_ya_550_plus"]];
    if (ya.some(([, k]) => Number(sc[k] ?? 0))) for (const [band, k] of ya) d.push({ label: `${band} yds allowed`, value: pts(Number(sc[k] ?? 0)) });
    sections.push({ kind: "rows", title: "Scoring · Defense / ST", columns: 2, rows: d });
  }

  // Draft
  const dr = input.draft;
  const draftStatus = !dr?.status
    ? "Not started"
    : dr.status === "complete"
      ? `Done${dr.completedAt ? ` · ${new Date(dr.completedAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}` : ""}`
      : dr.status === "live" ? "In progress" : dr.status === "paused" ? "Paused" : dr.status;
  sections.push({
    kind: "rows",
    title: format === "dynasty" ? "Startup draft" : "Draft",
    columns: 1,
    rows: [
      { label: "Type", value: s.draft.type === "linear" ? "Linear (same order every round)" : "Snake" },
      { label: "Rounds", value: String(Math.max(minDraftRounds(s.slots), s.draft.rounds)), note: "One for every starter and bench spot" },
      (() => {
        const rounds = Math.max(minDraftRounds(s.slots), s.draft.rounds);
        const late = lateClockOf(s.draft.late_clock);
        if (!late || late.from_round > rounds) return { label: "Pick clock", value: clock(s.draft.seconds_per_pick) };
        const first = late.from_round - 1;
        const last = late.from_round === rounds ? `Round ${rounds}` : `Rounds ${late.from_round}–${rounds}`;
        return { label: "Pick clock", value: `${first === 1 ? "Round 1" : `Rounds 1–${first}`}: ${clock(s.draft.seconds_per_pick)} · ${last}: ${clock(late.seconds)}` };
      })(),
      { label: "Order", value: s.draft.order === "random" ? "Random draw" : "Set by the commissioner" },
      { label: "Status", value: draftStatus },
      ...(s.draft.scheduled_at && !["live", "paused", "complete"].includes(String(dr?.status ?? "")) ? [{ label: "Starts", value: `${draftTimeLabel(s.draft.scheduled_at, "America/New_York")} ET`, ...(s.draft.auto_start ? { note: "Starts automatically" } : {}) }] : []),
    ],
  });

  // Format-specific
  if (format === "dynasty") {
    const d = s.dynasty;
    sections.push({
      kind: "rows",
      title: "Dynasty",
      columns: 1,
      rows: [
        { label: "Rookie draft", value: `${d.rookieRounds} round${d.rookieRounds === 1 ? "" : "s"} a year` },
        { label: "Rookie pick clock", value: clock(d.rookieSecondsPerPick) },
        { label: "Rookie draft order", value: ORDER_RULE_LABELS[d.orderRule as RookieOrderRule] ?? String(d.orderRule), note: d.orderRule === "manual" ? undefined : "Playoff teams pick after non-playoff teams; champion picks last" },
        ...(d.orderRule === "lottery" ? [{ label: "Lottery odds", value: d.lotteryWeight <= 1 ? "Equal for everyone" : `Worst team ${d.lotteryWeight}× the best non-playoff team` }] : []),
        { label: "Tradable future picks", value: `${d.pickYears} season${d.pickYears === 1 ? "" : "s"} out` },
        ...(d.taxiEnabled
          ? [
              { label: "Taxi squad", value: `${d.taxiSize} spot${d.taxiSize === 1 ? "" : "s"}`, note: "Don't count toward the roster; taxi players can't start" },
              { label: "Taxi eligibility", value: d.taxiMaxYears <= 1 ? "Rookies only" : d.taxiMaxYears === 2 ? "1st & 2nd-year players" : `First ${d.taxiMaxYears} seasons` },
              ...(d.taxiDeadlineWeek ? [{ label: "Taxi stash deadline", value: `After Week ${d.taxiDeadlineWeek}` }] : []),
              ...(d.taxiLocksInSeason ? [{ label: "Taxi in season", value: "Locked until the season ends" }] : d.taxiMovesPerSeason > 0 ? [{ label: "Taxi in season", value: `${d.taxiMovesPerSeason} move${d.taxiMovesPerSeason === 1 ? "" : "s"} per team`, note: "A swap counts as one; the offseason is free" }] : []),
              ...(d.taxiNoReturn ? [{ label: "Back to taxi", value: "Not allowed", note: "A player moved up can't go back on that team's taxi" }] : []),
            ]
          : [{ label: "Taxi squad", value: "Off" }]),
        ...(d.contractsEnabled
          ? [
              { label: "Salary cap", value: `$${d.capTotal} hard cap`, note: "Adds, claims, trades, re-signs and tags that would go over are refused" },
              { label: "Contracts", value: `Up to ${d.maxContractYears} seasons · $${d.minSalary ?? 1} minimum`, note: "Waiver pickups cost the winning bid for 1 season; free agents the minimum" },
              { label: "Rookie deals", value: `${d.rookieContractYears ?? 3} seasons by draft slot` },
              { label: "Dead money on cuts", value: `${d.deadCapPct}% of what's left` },
              { label: "Expiring deals", value: `Re-sign at value${(d.resignPremiumPct ?? 10) ? ` +${d.resignPremiumPct ?? 10}%` : ""}${d.franchiseTag !== false ? ", tag one a year" : ""}, or let go`, note: "Undecided players walk when the rookie draft starts" },
            ]
          : []),
      ],
    });
  } else if (format === "keeper") {
    const d = s.dynasty;
    sections.push({
      kind: "rows",
      title: "Keepers",
      columns: 1,
      rows: [
        { label: "Keepers per team", value: String(d.keeperCount) },
        { label: "Keeper cost", value: d.keeperCost === "free" ? "Free" : d.keeperCost === "round_minus_one" ? "One round earlier than drafted" : "Round he was drafted" },
      ],
    });
  } else if (format === "knockout") {
    const k = s.knockout;
    sections.push({
      kind: "rows",
      title: "Knockout",
      columns: 1,
      rows: [
        { label: "Cut", value: "Lowest score each week" },
        { label: "Grace weeks", value: k.graceWeeks ? `First ${k.graceWeeks}` : "None" },
        { label: "Final", value: `${k.finalists} teams · Week ${k.finalWeek}` },
        { label: "Trades", value: k.tradesAllowed ? "Allowed" : "Off" },
        { label: "$0 waiver bids", value: k.zeroBids ? "Allowed" : "Not allowed" },
      ],
    });
  }

  // Waivers
  const w = s.waivers;
  sections.push({
    kind: "rows",
    title: "Waivers & free agents",
    columns: 1,
    rows: [
      { label: "Type", value: w.type === "faab" ? `FAAB · $${w.faab_budget} budget` : w.type === "rolling" ? "Rolling priority" : "None: first come, first served" },
      ...(w.type !== "none" ? [{ label: "Waiver period", value: `${w.waiver_days} day${w.waiver_days === 1 ? "" : "s"} after a drop` }] : []),
      ...(w.type !== "none" ? [{ label: "Claims run", value: `Daily at ${time12(w.process_time || "06:00")}` }] : []),
      ...(w.type !== "none" ? [{ label: "Played players clear", value: `${DAY[w.clear_day ?? "wed"] ?? "Wed"} 6:00 AM` }] : []),
      { label: "Pickup limit", value: w.max_acquisitions_per_week ? `${w.max_acquisitions_per_week} a week` : "No limit" },
      ...(ir > 0 ? [{ label: "IR eligibility", value: IR_RULE_OPTIONS.find((o) => o.value === normalizeIrRule(w.ir_rule))?.label ?? "Out or worse", note: `Players have to be listed ${irRuleWords(w.ir_rule)}` }] : []),
      ...(ir > 0 && w.ir_healthy_lock ? [{ label: "Healthy players on IR", value: "Must move off", note: "No adds or claims until a player who no longer qualifies leaves IR" }] : []),
    ],
  });

  // Trades
  const t = s.trades;
  const tradesOff = format === "knockout" && !s.knockout.tradesAllowed;
  sections.push({
    kind: "rows",
    title: "Trades",
    columns: 1,
    rows: tradesOff
      ? [{ label: "Trades", value: "Off in this league" }]
      : [
          {
            label: "Review",
            value: t.review === "none" ? "None: trades go through right away" : t.review === "commissioner" ? `Approved after ${t.review_hours} hr unless the commissioner vetoes it` : `League vote · ${t.votes_to_veto} vetoes block it`,
            note: t.review === "league_vote" ? `${t.review_hours} hours to vote` : undefined,
          },
          { label: "Trade deadline", value: t.deadline_week ? `After Week ${t.deadline_week}` : "None" },
          ...(t.eliminated_trading ? [{ label: "After the deadline", value: "Teams whose season is over can trade with each other" }] : []),
          { label: "Offers expire", value: (t.offer_hours ?? 48) > 0 ? ((t.offer_hours ?? 48) % 24 === 0 ? `After ${(t.offer_hours ?? 48) / 24} ${(t.offer_hours ?? 48) === 24 ? "day" : "days"}` : `After ${t.offer_hours} hours`) : "Never" },
          ...(format === "dynasty" ? [{ label: "Offseason", value: "Trading stays open" }] : []),
        ],
  });

  // Teams
  if (input.teams?.length) {
    sections.push({
      kind: "teams",
      title: input.commissioners?.length ? `Teams · Commish: ${input.commissioners.join(", ")}` : "Teams",
      teams: input.teams.map((tm) => ({ name: tm.name, manager: tm.manager ?? "Open", ...(input.commissioners?.includes(tm.manager ?? "") ? { badge: "C" } : {}) })),
    });
  }

  return {
    name: input.name,
    title: `${s.teamCount}-Team ${qbTag}${FORMAT_LABELS[format]}`,
    subtitle,
    about: about(format, s),
    badges,
    tiles,
    sections,
  };
}
