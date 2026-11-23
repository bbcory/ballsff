/**
 * Season games for "What you need to win" (win-need.ts). Loaded only when the
 * strip is opened, so the matchup copy stays as small and fast as it was.
 */
import type { StatLine } from "./scoring";
import { scoreStatLine } from "./scoring";
import type { ScoringRules } from "./league-settings";

async function admin() {
  return (await import("@/integrations/supabase/client.server")).supabaseAdmin;
}

export interface WinNeedDetail {
  scoring: ScoringRules;
  /** Per player: this season's earlier games, oldest first (stat line + league points). */
  games: Record<string, { week: number; stats: StatLine; points: number }[]>;
}

const memo = new Map<string, { at: number; value: WinNeedDetail }>();

export async function winNeedDetail(leagueId: string, week: number, playerIds: string[]): Promise<WinNeedDetail> {
  const ids = [...new Set(playerIds)].slice(0, 12).sort();
  const key = `${leagueId}:${week}:${ids.join(",")}`;
  const hit = memo.get(key);
  if (hit && Date.now() - hit.at < 10 * 60_000) return hit.value;

  const [{ leagueNow }, { scoringFor }] = await Promise.all([import("./lineup.server"), import("./matchup-grade.server")]);
  const db = await admin();
  const [{ season }, scoring, players] = await Promise.all([
    leagueNow(leagueId),
    scoringFor(leagueId),
    db.from("nfl_players").select("id, position").in("id", ids).then((r) => r.data ?? []),
  ]);
  const pos = new Map(players.map((p) => [p.id as string, String(p.position ?? "")]));
  const games: WinNeedDetail["games"] = {};
  for (const id of ids) games[id] = [];
  if (ids.length && week > 1) {
    // Regular-season weeks only (playoff weeks 19+ are their own thing).
    const { data } = await db.from("player_stats").select("player_id, week, stats_json").eq("season", season).lt("week", Math.min(week, 19)).in("player_id", ids);
    for (const r of (data ?? []) as { player_id: string; week: number; stats_json: StatLine | null }[]) {
      const stats = (r.stats_json ?? {}) as StatLine;
      if (!Object.keys(stats).length) continue;
      games[r.player_id]?.push({ week: r.week, stats, points: scoreStatLine(stats, pos.get(r.player_id) ?? "", scoring) });
    }
    for (const id of ids) games[id]?.sort((a, b) => a.week - b.week);
  }
  const value = { scoring, games };
  memo.set(key, { at: Date.now(), value });
  if (memo.size > 200) memo.delete(memo.keys().next().value!);
  return value;
}
