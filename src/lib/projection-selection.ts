import { DEFAULT_SCORING, type ScoringRules } from "./league-settings";
import { scoreStatLine, type StatLine, scoreProjection } from "./scoring";

/** Keep every NFL weekly display on the same source and fallback policy. */
export function selectWeeklyProjection(input: {
  position: string;
  injury?: string | null;
  onBye?: boolean;
  appPoints?: number | undefined;
  feedStats?: StatLine | null | undefined;
  scoring: ScoringRules;
  prior?: number[] | undefined;
  /** Our model has a row for him this week (even a near-zero one, e.g. a backup QB). */
  appKnown?: boolean | undefined;
  /** His NFL team. Pass it: "" / "FA" means he's unsigned (cut), so he projects 0 until a team signs him. */
  team?: string | null | undefined;
}) {
  if (input.team !== undefined && isUnsigned(input.team)) return 0;
  if (input.onBye || /^(O|OUT|INACTIVE|IR|D|DOUBTFUL|PUP|NFI|SUS|SUSP|SUSPENDED|DNR)$/i.test((input.injury ?? "").trim())) return 0;
  if ((input.appPoints ?? 0) > 0) return input.appPoints ?? 0;
  // A model row of ~0 is an answer (he isn't playing), not a gap: never swap in recent form,
  // which once gave a backup QB his one big start back as a projection.
  if (input.appKnown) return Math.max(0, input.appPoints ?? 0);
  const feed = scoreProjection(input.feedStats, input.position, input.scoring);
  if (feed > 0) return feed;
  return projectionFallback(input.position, input.prior ?? []).points;
}

/**
 * A quarterback our model had down as the backup who is in fact playing the game.
 *
 * Saved projections are final once a team's game kicks off, so a wrong call on the starter
 * can't be corrected by a rebuild after that (Dec 6, 2026: Brock Purdy stayed at 1.5 for a
 * game he started; the fix shipped two minutes before kickoff). Once he has thrown five
 * passes in this week's game he is the quarterback, so he gets a starter's number: the feed's
 * if it has one, never below a typical starter's floor. Display only, nothing is saved; every
 * screen that shows a weekly projection must run it (My Team, matchups, the player card).
 */
export const QB_BACKUP_MAX = 8, QB_PLAYING_ATTEMPTS = 5, QB_STARTER_FLOOR = 14.5;
export function playingQbProjection(input: { position: string; projected: number; feedPoints: number; passAttempts: number }): number {
  if (input.position !== "QB" || input.projected >= QB_BACKUP_MAX || !(input.passAttempts >= QB_PLAYING_ATTEMPTS)) return input.projected;
  return Math.round(Math.max(input.feedPoints, QB_STARTER_FLOOR) * 100) / 100;
}

/** No NFL team (released, unsigned): nothing to project until he signs somewhere. */
export function isUnsigned(team: string | null | undefined) {
  const t = String(team ?? "").trim().toUpperCase();
  return !t || t === "FA" || t === "NONE";
}

const POSITION_BASELINE: Record<string, number> = { QB: 17, RB: 10, WR: 9, TE: 7, K: 7, DEF: 7 };
export function projectionFallback(position: string, prior: number[]) {
  const baseline = POSITION_BASELINE[position] ?? 6;
  if (!prior.length) return { points: baseline, source: "baseline" as const };
  const recent = prior.slice(-4);
  const weighted = recent.reduce((sum, value, index) => sum + value * (index + 1), 0) /
    recent.reduce((sum, _value, index) => sum + index + 1, 0);
  return { points: Math.round((weighted * 0.72 + baseline * 0.28) * 10) / 10, source: "recent_form" as const };
}

export function labProjectionRules(scoring: { rec: number; tePrem: number; passTd: number }, leagueRules?: Partial<ScoringRules> | null): ScoringRules {
  return leagueRules ? { ...DEFAULT_SCORING, ...leagueRules } : {
    ...DEFAULT_SCORING, preset: "custom", rec: scoring.rec, rec_te_bonus: scoring.tePrem, pass_td: scoring.passTd,
  };
}