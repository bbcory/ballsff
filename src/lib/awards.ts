import type { EspnMatchup } from "./espn.server";

export type AwardKind = "crown" | "hammer" | "toilet" | "photo_finish" | "commish";

export const AWARD_KINDS: AwardKind[] = ["crown", "hammer", "toilet", "photo_finish", "commish"];

export const AWARD_META: Record<
  AwardKind,
  { label: string; blurb: string; icon: string; tone: string }
> = {
  crown: {
    label: "Crown",
    blurb: "Highest score of the week",
    icon: "crown",
    tone: "border-amber-500/40 bg-amber-500/10 text-amber-300",
  },
  hammer: {
    label: "Hammer",
    blurb: "Biggest blowout of the week",
    icon: "hammer",
    tone: "border-violet-500/40 bg-violet-500/10 text-violet-300",
  },
  toilet: {
    label: "Toilet",
    blurb: "Lowest score of the week",
    icon: "toilet",
    tone: "border-rose-500/40 bg-rose-500/10 text-rose-300",
  },
  photo_finish: {
    label: "Photo Finish",
    blurb: "Won the closest matchup",
    icon: "zap",
    tone: "border-sky-500/40 bg-sky-500/10 text-sky-300",
  },
  commish: {
    label: "Commissioner's Pick",
    blurb: "Handed out by the commissioner",
    icon: "star",
    tone: "border-emerald-500/40 bg-emerald-500/10 text-emerald-300",
  },
};

export interface WeeklyAwardRow {
  id?: string;
  season: number;
  week: number;
  kind: string;
  espn_team_id: number | null;
  team_name: string;
  value: number;
  detail: string;
  is_override?: boolean;
}

export interface BadgeDefinition {
  slug: string;
  name: string;
  description: string;
  icon: string;
  color: string;
  tier: string;
  sort_order: number;
  active: boolean;
}

export interface TeamBadge {
  id: string;
  team_id: string;
  badge_slug: string;
  season: number | null;
  note: string;
  source: string;
  created_at: string;
}

function round(n: number) {
  return Math.round(n * 10) / 10;
}

/** Are all of this week's games final? */
export function weekIsFinal(games: EspnMatchup[]) {
  return games.length > 0 && games.every((g) => g.winner !== "UNDECIDED");
}

/**
 * The four automatic weekly awards, computed from ESPN scores.
 * Returns an empty list when the week has no usable scores.
 */
export function computeWeeklyAwards(
  season: number,
  week: number,
  games: EspnMatchup[],
  teamName: (id: number | null) => string,
): WeeklyAwardRow[] {
  const sides: { teamId: number; score: number; oppId: number | null; margin: number; won: boolean }[] =
    [];

  for (const g of games) {
    if (g.awayTeamId === null) continue;
    const margin = g.homeScore - g.awayScore;
    sides.push({
      teamId: g.homeTeamId,
      score: g.homeScore,
      oppId: g.awayTeamId,
      margin,
      won: margin > 0,
    });
    sides.push({
      teamId: g.awayTeamId,
      score: g.awayScore,
      oppId: g.homeTeamId,
      margin: -margin,
      won: margin < 0,
    });
  }

  if (sides.length === 0 || sides.every((s) => s.score === 0)) return [];

  const base = { season, week };
  const rows: WeeklyAwardRow[] = [];

  const high = [...sides].sort((a, b) => b.score - a.score)[0];
  if (high) {
    rows.push({
      ...base,
      kind: "crown",
      espn_team_id: high.teamId,
      team_name: teamName(high.teamId),
      value: round(high.score),
      detail: `${round(high.score)} pts vs ${teamName(high.oppId)}`,
    });
  }

  const low = [...sides].sort((a, b) => a.score - b.score)[0];
  if (low) {
    rows.push({
      ...base,
      kind: "toilet",
      espn_team_id: low.teamId,
      team_name: teamName(low.teamId),
      value: round(low.score),
      detail: `${round(low.score)} pts vs ${teamName(low.oppId)}`,
    });
  }

  const winners = sides.filter((s) => s.won);
  const blowout = [...winners].sort((a, b) => b.margin - a.margin)[0];
  if (blowout) {
    rows.push({
      ...base,
      kind: "hammer",
      espn_team_id: blowout.teamId,
      team_name: teamName(blowout.teamId),
      value: round(blowout.margin),
      detail: `Beat ${teamName(blowout.oppId)} by ${round(blowout.margin)}`,
    });
  }

  const close = [...winners].sort((a, b) => a.margin - b.margin)[0];
  if (close) {
    rows.push({
      ...base,
      kind: "photo_finish",
      espn_team_id: close.teamId,
      team_name: teamName(close.teamId),
      value: round(close.margin),
      detail: `Edged ${teamName(close.oppId)} by ${round(close.margin)}`,
    });
  }

  return rows;
}

/** Weekly award kinds that stack into a season badge, and how many it takes. */
export const STREAK_BADGES: { kind: string; slug: string; needed: number }[] = [
  { kind: "crown", slug: "scoreboard_king", needed: 3 },
  { kind: "hammer", slug: "sledgehammer", needed: 3 },
  { kind: "toilet", slug: "toilet_seat", needed: 3 },
];
