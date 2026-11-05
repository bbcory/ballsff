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
}) {
  if (input.onBye || /^(O|OUT|INACTIVE|IR|D|DOUBTFUL|PUP|NFI|SUS|SUSP|SUSPENDED|DNR)$/i.test((input.injury ?? "").trim())) return 0;
  if ((input.appPoints ?? 0) > 0) return input.appPoints ?? 0;
  const feed = scoreProjection(input.feedStats, input.position, input.scoring);
  if (feed > 0) return feed;
  return projectionFallback(input.position, input.prior ?? []).points;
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