/**
 * Extra intel for the private Fantasy HQ (admin-only): NFL opponents for every
 * remaining week (incl. fantasy playoffs), defense-vs-position grades, the
 * league schedule, waiver budgets, kickoff times and player news.
 */
import type { LabBoard } from "./trade-lab";
import { canonicalTeamCode } from "./nfl-team-codes";
import type { HqExtras, NflSlot } from "./fantasy-hq";

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

const espnCache = new Map<string, { at: number; games: { home: string; away: string; kickoff: string }[] }>();

/** ESPN schedule fallback for weeks our game table hasn't synced yet. */
async function espnWeek(season: number, week: number) {
  const key = `${season}:${week}`;
  const hit = espnCache.get(key);
  if (hit && Date.now() - hit.at < 6 * 3600_000) return hit.games;
  try {
    const res = await fetch(`https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard?seasontype=2&week=${week}&dates=${season}`, { headers: { accept: "application/json", "user-agent": "Mozilla/5.0 (compatible; BBSports/1.0)" } });
    if (!res.ok) return [];
    const body = (await res.json()) as { events?: { date: string; competitions?: { competitors?: { homeAway: string; team?: { abbreviation?: string } }[] }[] }[] };
    const games = (body.events ?? []).flatMap((e) => {
      const c = e.competitions?.[0]?.competitors ?? [];
      const home = canonicalTeamCode(c.find((x) => x.homeAway === "home")?.team?.abbreviation);
      const away = canonicalTeamCode(c.find((x) => x.homeAway === "away")?.team?.abbreviation);
      return home && away ? [{ home, away, kickoff: e.date }] : [];
    });
    espnCache.set(key, { at: Date.now(), games });
    return games;
  } catch {
    return [];
  }
}

export async function buildHqExtras(board: LabBoard, userId: string): Promise<HqExtras> {
  const db = await admin();
  const season = board.season ?? new Date().getFullYear();
  const lastWeek = Math.max(board.week, ...board.playoffWeeks, board.regularWeeks ?? 14);
  const weeks: number[] = [];
  for (let w = board.week; w <= lastWeek; w++) weeks.push(w);

  const [{ data: games }, { data: matchups }, { data: teamRows }, { getGradeTable, scoringFor }] = await Promise.all([
    db.from("nfl_games").select("week, home_team, away_team, kickoff").eq("season", season).gte("week", board.week),
    db.from("schedule_matchups").select("week, home_team_id, away_team_id, is_playoff").eq("league_id", board.leagueId).gte("week", board.week).order("week"),
    db.from("teams_v2").select("id, owner_user_id, waiver_priority, faab_balance").eq("league_id", board.leagueId),
    import("./matchup-grade.server"),
  ]);

  // NFL opponents by team and week.
  const nfl: Record<string, Record<number, NflSlot>> = {};
  const put = (week: number, home: string, away: string, kickoff: string | null) => {
    const h = canonicalTeamCode(home), a = canonicalTeamCode(away);
    if (!h || !a) return;
    (nfl[h] ??= {})[week] = { opp: a, home: true, kickoff };
    (nfl[a] ??= {})[week] = { opp: h, home: false, kickoff };
  };
  const synced = new Set<number>();
  for (const g of games ?? []) { put(g.week, g.home_team, g.away_team, g.kickoff); synced.add(g.week); }
  const missing = weeks.filter((w) => !synced.has(w));
  const fetched = await Promise.all(missing.map((w) => espnWeek(season, w).then((gs) => ({ w, gs }))));
  for (const { w, gs } of fetched) for (const g of gs) put(w, g.home, g.away, g.kickoff);

  // Defense-vs-position grade (1 easy – 10 hard) for every opponent we might face.
  const scoring = await scoringFor(board.leagueId).catch(() => undefined);
  const table = await getGradeTable(season, scoring, board.week).catch(() => null);
  const grades: Record<string, number> = {};
  if (table) {
    const opps = new Set<string>();
    for (const t of Object.values(nfl)) for (const s of Object.values(t)) opps.add(s.opp);
    for (const opp of opps) for (const pos of ["QB", "RB", "WR", "TE", "K", "DEF"]) {
      const g = table.grade(opp, pos);
      if (g !== null) grades[`${opp}:${pos}`] = g;
    }
  }

  const mine = (teamRows ?? []).find((t) => t.owner_user_id === userId);
  const myIds = board.assets.filter((a) => a.teamId === mine?.id && a.kind === "player").map((a) => a.id);
  const { data: news } = myIds.length
    ? await db.from("news_items").select("headline, url, published_at, player_ids, severity").overlaps("player_ids", myIds).order("published_at", { ascending: false }).limit(20)
    : { data: [] as never[] };

  return {
    myTeamId: mine?.id ?? board.teams[0]?.id ?? null,
    weeks,
    nfl,
    grades,
    schedule: (matchups ?? []).map((m) => ({ week: m.week, home: m.home_team_id, away: m.away_team_id, playoff: Boolean(m.is_playoff) })),
    waiver: Object.fromEntries((teamRows ?? []).map((t) => [t.id, { priority: t.waiver_priority ?? null, faab: Number(t.faab_balance ?? 0) }])),
    news: (news ?? []).map((n: any) => ({ headline: n.headline, url: n.url, at: n.published_at, playerIds: n.player_ids ?? [], severity: n.severity ?? null })),
  };
}
