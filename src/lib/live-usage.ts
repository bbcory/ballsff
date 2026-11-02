/**
 * Merges our own live/official box-score rows (player_stats) into the
 * nflverse-based usage weeks. The public nflverse feed publishes a week days
 * after it ends, so on a Monday the current week's games would otherwise be
 * missing from recaps. A merged week is never overwritten and is reported
 * back so the UI can label it as still in progress.
 */
import { pointsFor, type LabScoring } from "./lab";
import type { UsageWeek } from "./lab-boards";
import type { StatLine } from "./scoring";

export interface LiveUsageRow {
  player_id: string;
  week: number;
  /** Standard-scoring base points stored with the row. */
  pts_std: number | null;
  stats_json: unknown;
}

/** True when the line shows real usage — a bare active-game flag is not a game played. */
export function playedLine(s: StatLine): boolean {
  const skill = (s["pass_att"] ?? 0) + (s["rush_att"] ?? 0) + (s["rec_tgt"] ?? 0) + (s["rec"] ?? 0) > 0;
  const kicking = (s["fgm_0_19"] ?? 0) + (s["fgm_20_29"] ?? 0) + (s["fgm_30_39"] ?? 0) + (s["fgm_40_49"] ?? 0) + (s["fgm_50_59"] ?? 0) + (s["fgm_60p"] ?? 0) + (s["xpm"] ?? 0) > 0;
  return skill || kicking || "pts_allow" in s;
}

/**
 * Adds live rows as usage weeks where the slow feed has none yet, scored with
 * the same pointsFor engine the rest of the Lab uses. Returns the week
 * numbers that were merged, ascending. Existing (feed-backed) weeks for a
 * player are always kept over the live row for that same week.
 */
export function mergeLiveUsage(
  usage: Record<string, UsageWeek[]>,
  rows: LiveUsageRow[],
  posById: Map<string, string>,
  scoring: LabScoring,
): number[] {
  const merged = new Set<number>();
  for (const r of rows) {
    const s = (r.stats_json ?? {}) as StatLine;
    if (!playedLine(s)) continue;
    const list = (usage[r.player_id] ??= []);
    if (list.some((u) => u.w === r.week)) continue;
    const pos = posById.get(r.player_id) ?? "RB";
    list.push({
      w: r.week,
      tgt: s["rec_tgt"] ?? null,
      tgtShare: null,
      air: null,
      car: s["rush_att"] ?? 0,
      carShare: null,
      ppr: Math.round(pointsFor(r.pts_std ?? 0, s, pos, scoring) * 10) / 10,
      rec: s["rec"] ?? null,
      recYd: s["rec_yd"] ?? null,
      rushYd: s["rush_yd"] ?? null,
      att: s["pass_att"] ?? null,
      tds: (s["rush_td"] ?? 0) + (s["rec_td"] ?? 0),
    });
    list.sort((a, b) => a.w - b.w);
    merged.add(r.week);
  }
  return [...merged].sort((a, b) => a - b);
}
