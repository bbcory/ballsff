/**
 * Setting changes a league vote can carry (Dec 11, 2026). A proposal may name one of these; if
 * the vote passes the setting is changed right then, with no commissioner step. Pure, tested in
 * tests/rule-change.test.ts. Only simple, safe settings are on the list: nothing that reshapes
 * rosters, the schedule already played, or scoring for weeks already final.
 */
import type { LeagueSettings } from "./league-settings";

export interface RuleChange { key: string; value: string }
interface Def {
  key: string;
  label: string;
  /** Football only, or dynasty only. */
  only?: "nfl" | "dynasty";
  options: (s: LeagueSettings) => { value: string; label: string }[];
  current: (s: LeagueSettings) => string;
  apply: (s: LeagueSettings, value: string) => LeagueSettings;
}
const onOff = [{ value: "on", label: "On" }, { value: "off", label: "Off" }];
const range = (from: number, to: number, label: (n: number) => string) => Array.from({ length: to - from + 1 }, (_, i) => ({ value: String(from + i), label: label(from + i) }));

export const RULE_CHANGES: Def[] = [
  { key: "median_game", label: "League median game", only: "nfl", options: () => onOff, current: (s) => (s.schedule.median_game ? "on" : "off"), apply: (s, v) => ({ ...s, schedule: { ...s.schedule, median_game: v === "on" } }) },
  { key: "points_wildcards", label: "Points wildcard spots", only: "nfl", options: (s) => range(0, Math.min(2, s.schedule.playoff_teams - 1), (n) => (n === 0 ? "Off" : `Last ${n === 1 ? "spot" : "2 spots"} by points`)), current: (s) => String(s.schedule.points_wildcards ?? 0), apply: (s, v) => ({ ...s, schedule: { ...s.schedule, points_wildcards: Number(v) } }) },
  { key: "playoff_teams", label: "Playoff teams", options: (s) => range(2, Math.min(s.teamCount, 8), (n) => `${n} teams`), current: (s) => String(s.schedule.playoff_teams), apply: (s, v) => ({ ...s, schedule: { ...s.schedule, playoff_teams: Number(v), points_wildcards: Math.min(s.schedule.points_wildcards ?? 0, Number(v) - 1) } }) },
  { key: "auto_sub", label: "Allow auto-sub", only: "nfl", options: () => onOff, current: (s) => (s.schedule.auto_sub ? "on" : "off"), apply: (s, v) => ({ ...s, schedule: { ...s.schedule, auto_sub: v === "on" } }) },
  { key: "trade_deadline", label: "Trade deadline week", options: () => range(6, 16, (n) => `Week ${n}`), current: (s) => String(s.trades.deadline_week), apply: (s, v) => ({ ...s, trades: { ...s.trades, deadline_week: Number(v) } }) },
  { key: "ir_rule", label: "Who can go on IR", options: () => [{ value: "ir_only", label: "IR only" }, { value: "out", label: "Out or worse" }, { value: "doubtful", label: "Doubtful or worse" }, { value: "questionable", label: "Any injury tag" }], current: (s) => s.waivers.ir_rule ?? "out", apply: (s, v) => ({ ...s, waivers: { ...s.waivers, ir_rule: v as never } }) },
  { key: "ir_healthy_lock", label: "Healthy players must leave IR", only: "nfl", options: () => onOff, current: (s) => (s.waivers.ir_healthy_lock ? "on" : "off"), apply: (s, v) => ({ ...s, waivers: { ...s.waivers, ir_healthy_lock: v === "on" } }) },
  { key: "weekly_adds", label: "Weekly pickup limit", options: () => [{ value: "0", label: "No limit" }, ...range(1, 10, (n) => `${n} a week`)], current: (s) => String(s.waivers.max_acquisitions_per_week ?? 0), apply: (s, v) => ({ ...s, waivers: { ...s.waivers, max_acquisitions_per_week: Number(v) || null } }) },
  { key: "taxi_size", label: "Taxi squad spots", only: "dynasty", options: () => range(1, 10, (n) => `${n}`), current: (s) => String(s.dynasty.taxiSize), apply: (s, v) => ({ ...s, dynasty: { ...s.dynasty, taxiEnabled: true, taxiSize: Number(v) } }) },
  { key: "taxi_years", label: "Who can go on taxi", only: "dynasty", options: () => [{ value: "1", label: "Rookies" }, { value: "2", label: "1st & 2nd year" }, { value: "3", label: "First 3 years" }], current: (s) => String(s.dynasty.taxiMaxYears), apply: (s, v) => ({ ...s, dynasty: { ...s.dynasty, taxiMaxYears: Number(v) } }) },
  { key: "taxi_moves", label: "Taxi moves per season", only: "dynasty", options: () => [{ value: "0", label: "No limit" }, ...range(1, 10, (n) => `${n}`)], current: (s) => String(s.dynasty.taxiMovesPerSeason ?? 0), apply: (s, v) => ({ ...s, dynasty: { ...s.dynasty, taxiMovesPerSeason: Number(v), taxiLocksInSeason: false } }) },
  { key: "rookie_rounds", label: "Rookie draft rounds", only: "dynasty", options: () => range(2, 6, (n) => `${n} rounds`), current: (s) => String(s.dynasty.rookieRounds), apply: (s, v) => ({ ...s, dynasty: { ...s.dynasty, rookieRounds: Number(v) } }) },
];

/** The changes a league can vote on, with their choices and what's set now. */
export function ruleChangeMenu(s: LeagueSettings, sport: string) {
  const dynasty = s.format === "dynasty" || s.format === "keeper";
  return RULE_CHANGES.filter((d) => (d.only !== "nfl" || sport === "nfl") && (d.only !== "dynasty" || dynasty)).map((d) => ({ key: d.key, label: d.label, current: d.current(s), options: d.options(s) }));
}

/** The settings with the change made, or the reason it can't be (unknown setting, value not offered, already set). */
export function applyRuleChange(s: LeagueSettings, sport: string, c: RuleChange): { ok: true; settings: LeagueSettings; line: string } | { ok: false; error: string } {
  const item = ruleChangeMenu(s, sport).find((d) => d.key === c.key);
  const def = RULE_CHANGES.find((d) => d.key === c.key);
  if (!item || !def) return { ok: false, error: "That setting can't be changed by a vote in this league." };
  const opt = item.options.find((o) => o.value === c.value);
  if (!opt) return { ok: false, error: "That choice isn't available for this league anymore." };
  if (item.current === c.value) return { ok: false, error: `${item.label} is already set to ${opt.label}.` };
  return { ok: true, settings: def.apply(s, c.value), line: `${item.label}: ${opt.label}` };
}

/** "League median game: On" for a stored change, or null when it no longer maps to anything. */
export function ruleChangeLine(s: LeagueSettings, sport: string, c: RuleChange | null | undefined): string | null {
  if (!c) return null;
  const item = ruleChangeMenu(s, sport).find((d) => d.key === c.key);
  const opt = item?.options.find((o) => o.value === c.value);
  return item && opt ? `${item.label}: ${opt.label}` : null;
}
