/**
 * Rebuild — what time of year it is, in one place. Pure.
 *
 * Why this exists (Dec 21, 2026, Cory: a "2027 offseason" save showed "Cap space · 2026" and said
 * trading reopens "after the season" when the season was already over): `save.season` only moves to
 * the next year when the re-sign window opens (offseason.ts rollYear), three steps into the offseason.
 * From the Super Bowl until then the save is in the WRAP-UP: the season number is still last year's,
 * but every decision the user makes is about next year. Screens that printed `save.season` got the
 * wrong year for the cap, contracts and messages.
 *
 * Rules every screen and message follows:
 *  - `played`     the season whose games are (or were just) played: records, stats, standings, awards.
 *  - `leagueYear` the year money belongs to: cap, cap hits, contract years, "next year" math.
 *                 Same as `played` during the season; `played + 1` from the Super Bowl on.
 *  - Never print `save.season` or "this season / next season" for money: print the year.
 *  - Never decide "is it the offseason" from `save.week` alone: use `kind`.
 */
import { isPlayed, isUserGame, SEASON_OVER, STAGES, STAGE_LABEL, weekLabel, type RebuildSave, type Stage } from "./season";

export type PhaseKind =
  /** Week 1 not played yet (a new season after an offseason). */
  | "preseason"
  /** Regular season, weeks 1–18. */
  | "season"
  /** Weeks 19–22. */
  | "playoffs"
  /** Super Bowl played, offseason not opened, or its first three steps (recap, retirements, progression). */
  | "wrapup"
  /** The new league year: re-sign window through cut-down day. */
  | "offseason";

export interface Phase {
  kind: PhaseKind;
  /** Season whose games are being played or were just played. */
  played: number;
  /** Year the cap, cap hits and contracts on screen belong to. */
  leagueYear: number;
  /** Offseason step in progress, if any. */
  stage: Stage | null;
  /** True from the end of the Super Bowl until the league year turns over. */
  wrap: boolean;
  /** Steps left before the league year turns over (recap 3, retirements 2, progression 1; 4 when the offseason isn't opened). 0 otherwise. */
  stepsToNewYear: number;
  /** The user's team is still playing (false once eliminated or after missing the playoffs). */
  alive: boolean;
  /** Top-bar line: "2026 · Week 12", "2027 offseason · Progression". */
  label: string;
  /** Short name of the moment: "Week 12", "Wild Card", "Progression". */
  short: string;
}

// A function, not a constant: season.ts, trade.ts and this file import each other, so nothing here may run at load.
const newYearAt = () => STAGES.indexOf("resign");

export function phaseOf(save: RebuildSave): Phase {
  const stage = save.off?.stage ?? null;
  const over = save.week >= SEASON_OVER;
  const rolled = !!save.off && save.week <= 0;
  const wrap = over && !rolled;
  let kind: PhaseKind;
  if (rolled) kind = "offseason";
  else if (wrap) kind = "wrapup";
  else if (save.week >= 19) kind = "playoffs";
  else kind = save.week <= 1 && !save.schedule.some(isPlayed) ? "preseason" : "season";
  // After rollYear `save.season` already is the new league year and the games played were last year's.
  const played = rolled ? save.season - 1 : save.season;
  const leagueYear = rolled ? save.season : wrap ? save.season + 1 : save.season;
  const stepsToNewYear = !wrap ? 0 : stage ? Math.max(0, newYearAt() - STAGES.indexOf(stage)) : newYearAt() + 1;
  const alive = kind === "preseason" || kind === "season" || (kind === "playoffs" && save.schedule.some((g) => isUserGame(save, g) && !isPlayed(g)));
  const short = stage ? STAGE_LABEL[stage] : wrap ? "Season over" : weekLabel(save.week);
  const label = stage || wrap ? `${leagueYear} offseason · ${stage ? STAGE_LABEL[stage] : `${played} season over`}` : `${save.season} · ${weekLabel(save.week)}`;
  return { kind, played, leagueYear, stage, wrap, stepsToNewYear, alive, label, short };
}

/** The year the cap and contracts on screen belong to. */
export const leagueYearOf = (save: RebuildSave) => phaseOf(save).leagueYear;

export { capSheetNow } from "./office";

export interface TradeStatus {
  open: boolean;
  /** One or two sentences: why, and exactly when it changes. */
  text: string;
  /** Short chip: "Open", "Open · 3 wks left", "Closed", "Opens in 2 steps". */
  chip: string;
}

const steps = (n: number) => `${n} step${n === 1 ? "" : "s"}`;

/** Is trading open, and what to tell the user about it. The lock itself is trade.ts tradeWindowOpen. */
export function tradeStatus(save: RebuildSave): TradeStatus {
  const ph = phaseOf(save);
  const opens = `when the ${ph.wrap ? ph.leagueYear : ph.played + 1} league year starts at the re-sign window`;
  if (ph.kind === "offseason") {
    return { open: true, chip: "Open", text: `Trades are open all offseason. The ${ph.leagueYear} deadline is after Week 9 of the season.` };
  }
  if (ph.wrap) {
    const first = !ph.stage ? "Open the offseason, then it's " : "That's ";
    const away = ph.stepsToNewYear <= 1 ? "the next step" : `${steps(ph.stepsToNewYear)} away`;
    return {
      open: false,
      chip: ph.stepsToNewYear <= 1 ? "Opens next step" : `Opens in ${steps(ph.stepsToNewYear)}`,
      text: `The ${ph.played} season is over. Trading opens ${opens}. ${first}${away}${ph.stage ? ` (after ${STAGE_LABEL[ph.stage].toLowerCase()})` : ""}.`,
    };
  }
  if (save.week <= save.deadline) {
    const left = save.deadline - save.week + 1;
    return { open: true, chip: left <= 3 ? `Open · ${left} wk${left === 1 ? "" : "s"} left` : "Open", text: `Trades are open through ${weekLabel(save.deadline)}. The deadline passes when that week is played.` };
  }
  return { open: false, chip: "Closed", text: `The ${ph.played} trade deadline passed after ${weekLabel(save.deadline)}. Trading opens again ${opens}, three steps into the offseason.` };
}
