/**
 * Pure rules for followed-game alerts (live-alerts.server.ts): when a game is
 * "close late", which play earned a first down, red-zone trips, lead changes,
 * overtime, and how period ends are worded. Tested in tests/game-alert-rules.test.ts.
 */
import { isBaseball, isHoops } from "@/lib/sports-config";

export interface RuleGame {
  sport: string;
  status: string;
  period: number;
  clock: string;
  status_detail: string;
  home_score: number;
  away_score: number;
}

/** "1:42" → 102 seconds, "0:08.4" → 8, "82'" or "" → null. */
export function clockSeconds(clock: string): number | null {
  const m = /^(\d{1,2}):(\d{2})(?:\.\d+)?$/.exec((clock ?? "").trim());
  if (!m) return null;
  return Number(m[1]) * 60 + Number(m[2]);
}

/** Soccer minute from "82'", "90'+3'" or the status detail; null when unknown. */
export function soccerMinute(clock: string, detail: string): number | null {
  const m = /(\d{1,3})'/.exec(clock || "") ?? /(\d{1,3})'/.exec(detail || "");
  return m ? Number(m[1]) : null;
}

function regulationPeriods(sport: string) {
  if (sport === "ncaam") return 2;
  if (isBaseball(sport)) return 9;
  if (sport === "nhl") return 3;
  if (sport === "soccer") return 2;
  return 4;
}

/** Overtime / extra innings / extra time has started. */
export function inOvertime(g: RuleGame) {
  if (g.status !== "in") return false;
  if (g.sport === "soccer") return /extra time|\bET\b|AET/i.test(g.status_detail) || g.period > 2;
  return g.period > regulationPeriods(g.sport);
}

/**
 * Close and late, per sport — the moment people want a nudge to tune in:
 * football within 8 / basketball within 5 in the final period under 2:00 (or OT),
 * hockey within 1 in the 3rd under 5:00, baseball within 1 from the 8th, soccer level or within 1 from 80'.
 */
export function isCloseLate(g: RuleGame) {
  if (g.status !== "in") return false;
  const margin = Math.abs(g.home_score - g.away_score);
  const reg = regulationPeriods(g.sport);
  if (inOvertime(g)) return g.sport === "soccer" || isBaseball(g.sport) ? margin <= 1 : margin <= (isHoops(g.sport) ? 5 : 8);
  const secs = clockSeconds(g.clock);
  if (g.sport === "nfl" || g.sport === "ncaaf") return g.period === reg && secs !== null && secs <= 120 && margin <= 8;
  if (isHoops(g.sport)) return g.period === reg && secs !== null && secs <= 120 && margin <= 5;
  if (g.sport === "nhl") return g.period === reg && secs !== null && secs <= 300 && margin <= 1;
  if (isBaseball(g.sport)) return g.period >= reg - 1 && margin <= 1;
  if (g.sport === "soccer") {
    const min = soccerMinute(g.clock, g.status_detail);
    return min !== null && min >= 80 && margin <= 1;
  }
  return false;
}

/** The play that actually earned a first down (not the snap that starts at 1st & 10). */
export function earnedFirstDown(p: { play_type?: string | null; text?: string | null; is_scoring?: boolean | null; is_turnover?: boolean | null }) {
  if (p.is_scoring || p.is_turnover) return false;
  const result = `${p.play_type ?? ""} ${p.text ?? ""}`;
  if (/kickoff|punt|extra point|field goal|two-point|2-pt/i.test(result)) return false;
  if (/no play|nullified|overturned|short of (?:the )?(?:first down|line to gain)|(?:no|not a) first down/i.test(result)) return false;
  return /\b(?:first[ -]down|1st[ -]down)\b/i.test(result);
}

/**
 * The offense is inside the opponent's 20. `yardLine` is the feed's possession
 * text ("KC 18"): the team named is the side of the field the ball is on.
 */
export function inRedZone(yardLine: string | null | undefined, offense: string | null | undefined) {
  const m = /^([A-Za-z.&]+)\s+(\d{1,2})$/.exec((yardLine ?? "").trim());
  if (!m || !offense) return false;
  const side = m[1]!.toUpperCase();
  const yards = Number(m[2]);
  return side !== offense.toUpperCase() && yards > 0 && yards <= 20;
}

/** Leader flipped between two scores (ties don't count as a new leader). */
export function leadChanged(prev: { home: number; away: number } | null, next: { home: number; away: number }) {
  const sign = (s: { home: number; away: number }) => Math.sign(s.home - s.away);
  const now = sign(next);
  if (now === 0) return false;
  if (!prev) return false;
  const before = sign(prev);
  return before !== 0 && before !== now;
}

function ordinal(n: number) {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] ?? s[v] ?? s[0]}`;
}

/**
 * Title for "period N just ended", or null when that break isn't worth a push
 * (baseball only after the 5th and 7th — not after every inning).
 */
export function periodEndTitle(sport: string, ended: number): string | null {
  if (ended < 1) return null;
  if (sport === "soccer") return ended === 1 ? "Halftime" : null;
  if (sport === "ncaam") return ended === 1 ? "Halftime" : null;
  if (isBaseball(sport)) return ended === 5 || ended === 7 ? `End of the ${ordinal(ended)}` : null;
  if (sport === "nhl") return ended <= 3 ? `End of the ${ordinal(ended)} period` : null;
  if (ended === 2) return "Halftime";
  return ended <= 4 ? `End of the ${ordinal(ended)} quarter` : null;
}

export function overtimeTitle(sport: string) {
  if (sport === "soccer") return "Extra time";
  if (isBaseball(sport)) return "Extra innings";
  return "Overtime";
}
