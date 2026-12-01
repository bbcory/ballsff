/**
 * Daily Pick 5.
 *
 * Every day, in every league that has games, you pick five players you think
 * will go off. Each pick locks the moment that player's game starts, and your
 * day's score is the sum of the five BB Scores.
 */

import { pagedQuery } from "@/lib/paged-read";
import { hasBBScore } from "./bb-score";
import { sportConfig, type SportKey } from "./sports-config";
import { listGames, type SportGame } from "./sports-scores.server";

const BASE = "https://site.api.espn.com/apis/site/v2/sports";
export const PICK_LIMIT = 5;

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

export interface Candidate {
  athleteId: string;
  name: string;
  team: string;
  position: string;
  gameId: string;
  startTime: string | null;
  matchup: string;
  locked: boolean;
  averageScore: number | null;
  /** Fantasy board rank (1 = best). Null when we have no ranking for them. */
  rank: number | null;
  headshot: string;
}

export interface Selection {
  athleteId: string;
  name: string;
  team: string;
  position: string;
  gameId: string;
  startTime: string | null;
  score: number | null;
}

export interface Entry {
  date: string;
  sport: SportKey;
  total: number;
  scoredAt: string | null;
  selections: Selection[];
}

function headshotFor(sport: SportKey, athleteId: string) {
  const league = sportConfig(sport).path.split("/")[1];
  return `https://a.espncdn.com/i/headshots/${league}/players/full/${athleteId}.png`;
}

function started(game: SportGame) {
  if (game.status !== "pre") return true;
  if (!game.startTime) return false;
  return new Date(game.startTime).getTime() <= Date.now();
}

/* -------------------------------------------------------------- candidates */

interface LeaderAthlete {
  athlete?: { id?: string; shortName?: string; displayName?: string; position?: { abbreviation?: string } };
}

interface RosterAthlete {
  id?: string;
  shortName?: string;
  displayName?: string;
  fullName?: string;
  position?: { abbreviation?: string };
  status?: { type?: string };
}

function rosterAthletes(input: unknown): RosterAthlete[] {
  if (!Array.isArray(input)) return [];
  return input.flatMap((row) => {
    const item = row as RosterAthlete & { items?: RosterAthlete[] };
    return Array.isArray(item.items) ? item.items : [item];
  });
}

function canRecordScore(sport: SportKey, position: string | undefined) {
  if (sport !== "nfl" && sport !== "ncaaf") return true;
  return !["C", "G", "OG", "OL", "OT", "LS", "P"].includes((position ?? "").toUpperCase());
}

async function fetchRoster(sport: SportKey, team: string): Promise<RosterAthlete[]> {
  const path = `${sportConfig(sport).path}/teams/${encodeURIComponent(team)}/roster`;
  // The main site host intermittently rejects server-side roster requests with
  // a 403. The web mirror serves the same payload and is the dependable source.
  const urls = [
    `https://site.web.api.espn.com/apis/site/v2/sports/${path}`,
    `${BASE}/${path}`,
  ];
  for (const url of urls) {
    try {
      const res = await fetch(url, {
        headers: { accept: "application/json", "user-agent": "curl/8.5.0" },
        signal: AbortSignal.timeout(7_000),
      });
      if (!res.ok) continue;
      const json = (await res.json()) as { athletes?: unknown };
      const athletes = rosterAthletes(json.athletes);
      if (athletes.length) return athletes;
    } catch {
      // Try the other public mirror before giving up on this team.
    }
  }
  return [];
}

/** Players worth picking today: feed leaders plus our own recent top graders. */
export async function listCandidates(sport: SportKey, date: string): Promise<Candidate[]> {
  if (!hasBBScore(sport)) return [];
  const games = await listGames(sport, date);
  if (!games.length) return [];

  const byTeam = new Map<string, SportGame>();
  for (const game of games) {
    byTeam.set(game.home.code, game);
    byTeam.set(game.away.code, game);
  }
  const matchupOf = (game: SportGame) => `${game.away.code} @ ${game.home.code}`;

  const out = new Map<string, Candidate>();
  const add = (
    athleteId: string,
    name: string,
    team: string,
    position: string,
    game: SportGame,
  ) => {
    if (!athleteId || !name || out.has(athleteId)) return;
    out.set(athleteId, {
      athleteId,
      name,
      team,
      position,
      gameId: game.externalId,
      startTime: game.startTime,
      matchup: matchupOf(game),
      locked: started(game),
      averageScore: null,
      rank: null,
      headshot: headshotFor(sport, athleteId),
    });
  };

  // 1. Season leaders the feed already attaches to each matchup.
  try {
    const { espnFetch } = await import("./espn-http.server");
    const res = await espnFetch(
      `${BASE}/${sportConfig(sport).path}/scoreboard?dates=${date.replace(/-/g, "")}`,
    );
    if (res?.ok) {
      const json = (await res.json()) as {
        events?: Array<{
          id?: string;
          competitions?: Array<{
            competitors?: Array<{
              team?: { abbreviation?: string };
              leaders?: Array<{ leaders?: LeaderAthlete[] }>;
            }>;
          }>;
        }>;
      };
      for (const event of json.events ?? []) {
        const game = games.find((g) => g.externalId === String(event.id));
        if (!game) continue;
        for (const competitor of event.competitions?.[0]?.competitors ?? []) {
          const code = competitor.team?.abbreviation ?? "";
          for (const group of competitor.leaders ?? []) {
            for (const leader of group.leaders ?? []) {
              add(
                String(leader.athlete?.id ?? ""),
                leader.athlete?.shortName ?? leader.athlete?.displayName ?? "",
                code,
                leader.athlete?.position?.abbreviation ?? "",
                game,
              );
            }
          }
        }
      }
    }
  } catch {
    // Leaders are a nicety; our own history below is the reliable half.
  }

  // 2. Anyone who has graded well for these teams lately.
  const db = await admin();
  const since = new Date(Date.now() - 21 * 86_400_000).toISOString().slice(0, 10);
  const { data } = await db
    .from("player_game_scores")
    .select("athlete_id, athlete_name, team_code, position, bb_score")
    .eq("sport", sport)
    .gte("game_date", since)
    .in("team_code", [...byTeam.keys()])
    .order("bb_score", { ascending: false })
    .limit(600);

  const totals = new Map<string, { sum: number; n: number }>();
  for (const row of data ?? []) {
    const id = String(row["athlete_id"]);
    const team = String(row["team_code"]);
    const game = byTeam.get(team);
    if (!game) continue;
    add(id, String(row["athlete_name"]), team, String(row["position"] ?? ""), game);
    const t = totals.get(id) ?? { sum: 0, n: 0 };
    t.sum += Number(row["bb_score"] ?? 0);
    t.n += 1;
    totals.set(id, t);
  }
  for (const candidate of out.values()) {
    const t = totals.get(candidate.athleteId);
    if (t?.n) candidate.averageScore = Math.round((t.sum / t.n) * 10) / 10;
  }


  // 3. Scoreboard leaders are intentionally small and can disappear entirely
  // between seasons. Fill the pool from the participating teams' current
  // rosters so every scheduled player remains selectable.
  const rosters = await Promise.all(
    [...byTeam.entries()].map(async ([team, game]) => ({ team, game, athletes: await fetchRoster(sport, team) })),
  );
  for (const { team, game, athletes } of rosters) {
    for (const athlete of athletes) {
      const status = athlete.status?.type?.toLowerCase() ?? "";
      if (status === "inactive") continue;
      if (!canRecordScore(sport, athlete.position?.abbreviation)) continue;
      add(
        String(athlete.id ?? ""),
        athlete.shortName ?? athlete.displayName ?? athlete.fullName ?? "",
        team,
        athlete.position?.abbreviation ?? "",
        game,
      );
    }
  }

  await applyFantasyRanks(sport, [...out.values()]);

  return [...out.values()].sort(compareCandidates);
}

/** Best players first: ranked board order, then recent BB Score, locked last. */
export function compareCandidates(a: Candidate, b: Candidate) {
  if (a.locked !== b.locked) return a.locked ? 1 : -1;
  if (a.rank != null || b.rank != null) {
    if (a.rank == null) return 1;
    if (b.rank == null) return -1;
    if (a.rank !== b.rank) return a.rank - b.rank;
  }
  return (b.averageScore ?? -1) - (a.averageScore ?? -1);
}

function nameKey(name: string) {
  const parts = name
    .toLowerCase()
    .replace(/[^a-z .]/g, "")
    .replace(/\b(jr|sr|ii|iii|iv|v)\b\.?/g, "")
    .split(/[ .]+/)
    .filter(Boolean);
  if (parts.length < 2) return parts.join("");
  return `${parts[0]![0]}|${parts.at(-1)}`;
}

/**
 * Football candidates get their order from the site ranking board (which
 * covers defenses too), falling back to projected PPR rank.
 */
async function applyFantasyRanks(sport: SportKey, candidates: Candidate[]) {
  if (sport !== "nfl" || !candidates.length) return;
  try {
    const { canonicalTeamCode } = await import("./nfl-team-codes");
    const db = await admin();
    const [players, board] = await Promise.all([
      db
        .from("nfl_players")
        .select("id, full_name, nfl_team, position, ppr_rank")
        .eq("is_active", true)
        .not("ppr_rank", "is", null)
        .order("ppr_rank", { ascending: true })
        .limit(1200),
      db.from("ranking_board_entries").select("player_id, overall_rank"),
    ]);

    const boardRank = new Map(
      (board.data ?? []).map((r) => [String(r["player_id"]), Number(r["overall_rank"])]),
    );
    const byKey = new Map<string, number>();
    for (const row of players.data ?? []) {
      const rank = boardRank.get(String(row["id"])) ?? Number(row["ppr_rank"]);
      if (!Number.isFinite(rank)) continue;
      const team = canonicalTeamCode(String(row["nfl_team"] ?? ""));
      const key = nameKey(String(row["full_name"] ?? ""));
      // Team + name only: a name-only fallback let a same-named player on another team borrow a rank.
      for (const k of [`${team}|${key}`]) {
        const existing = byKey.get(k);
        if (existing == null || rank < existing) byKey.set(k, rank);
      }
    }

    for (const candidate of candidates) {
      const key = nameKey(candidate.name);
      const team = canonicalTeamCode(candidate.team);
      candidate.rank = byKey.get(`${team}|${key}`) ?? null;
    }
  } catch {
    // Ranks are ordering polish only; the pool stays usable without them.
  }
}

/* ------------------------------------------------------------------ entries */

export async function getEntry(userId: string, sport: SportKey, date: string): Promise<Entry> {
  const db = await admin();
  const { data: entry } = await db
    .from("daily_pick_entries")
    .select("id, total_score, scored_at")
    .eq("user_id", userId)
    .eq("sport", sport)
    .eq("game_date", date)
    .maybeSingle();

  if (!entry) return { date, sport, total: 0, scoredAt: null, selections: [] };

  const { data: rows } = await db
    .from("daily_pick_selections")
    .select("athlete_id, athlete_name, team_code, position, external_game_id, start_time, bb_score")
    .eq("entry_id", entry.id);

  return {
    date,
    sport,
    total: Number(entry.total_score ?? 0),
    scoredAt: entry.scored_at ?? null,
    selections: (rows ?? []).map((r) => ({
      athleteId: String(r["athlete_id"]),
      name: String(r["athlete_name"]),
      team: String(r["team_code"] ?? ""),
      position: String(r["position"] ?? ""),
      gameId: String(r["external_game_id"]),
      startTime: (r["start_time"] as string | null) ?? null,
      score: r["bb_score"] == null ? null : Number(r["bb_score"]),
    })),
  };
}

export interface PickInput {
  athleteId: string;
  name: string;
  team: string;
  position: string;
  gameId: string;
}

/** Replace today's five picks. Locked players are kept exactly as they were. */
export async function savePicks(
  userId: string,
  sport: SportKey,
  date: string,
  picks: PickInput[],
): Promise<{ ok: boolean; message?: string; entry: Entry }> {
  if (!hasBBScore(sport)) {
    return { ok: false, message: "This league isn't graded.", entry: await getEntry(userId, sport, date) };
  }
  const unique = new Map(picks.map((p) => [p.athleteId, p]));
  if (unique.size > PICK_LIMIT) {
    return {
      ok: false,
      message: `Pick at most ${PICK_LIMIT} players.`,
      entry: await getEntry(userId, sport, date),
    };
  }

  const [games, current] = await Promise.all([listGames(sport, date), getEntry(userId, sport, date)]);
  const gameById = new Map(games.map((g) => [g.externalId, g]));
  const lockedNow = new Set(
    current.selections.filter((s) => {
      const game = gameById.get(s.gameId);
      return game ? started(game) : false;
    }).map((s) => s.athleteId),
  );

  for (const pick of unique.values()) {
    const game = gameById.get(pick.gameId);
    if (!game) {
      return { ok: false, message: "That game isn't on today's slate.", entry: current };
    }
    if (started(game) && !lockedNow.has(pick.athleteId)) {
      return { ok: false, message: `${pick.name}'s game already started.`, entry: current };
    }
  }
  for (const athleteId of lockedNow) {
    if (!unique.has(athleteId)) {
      const kept = current.selections.find((s) => s.athleteId === athleteId);
      return { ok: false, message: `${kept?.name ?? "That player"} is locked in.`, entry: current };
    }
  }

  const db = await admin();
  const { data: entry, error } = await db
    .from("daily_pick_entries")
    .upsert(
      { user_id: userId, sport, game_date: date, updated_at: new Date().toISOString() },
      { onConflict: "user_id,sport,game_date" },
    )
    .select("id")
    .single();
  if (error || !entry) throw error;

  const currentIds = new Set(current.selections.map((selection) => selection.athleteId));
  const removed = current.selections.filter((selection) => !unique.has(selection.athleteId));
  const added = [...unique.values()].filter((pick) => !currentIds.has(pick.athleteId));
  if (removed.length) {
    const { error: deleteError } = await db
      .from("daily_pick_selections")
      .delete()
      .eq("entry_id", entry.id)
      .in("athlete_id", removed.map((selection) => selection.athleteId));
    if (deleteError) throw deleteError;
  }
  if (added.length) {
    const rows = added.map((p) => ({
      entry_id: entry.id,
      athlete_id: p.athleteId,
      athlete_name: p.name,
      team_code: p.team,
      position: p.position,
      external_game_id: p.gameId,
      start_time: gameById.get(p.gameId)?.startTime ?? null,
    }));
    const { error: insertError } = await db.from("daily_pick_selections").insert(rows);
    if (insertError) throw insertError;
  }

  const scoreByAthlete = new Map(current.selections.map((selection) => [selection.athleteId, selection.score]));
  return {
    ok: true,
    entry: {
      date,
      sport,
      total: current.total,
      scoredAt: current.scoredAt,
      selections: [...unique.values()].map((pick) => ({
        ...pick,
        startTime: gameById.get(pick.gameId)?.startTime ?? null,
        score: scoreByAthlete.get(pick.athleteId) ?? null,
      })),
    },
  };
}

/* ------------------------------------------------------------------ scoring */

async function scoreEntry(entryId: string, sport: SportKey) {
  const db = await admin();
  const { data: rows } = await db
    .from("daily_pick_selections")
    .select("id, athlete_id, external_game_id")
    .eq("entry_id", entryId);
  if (!rows?.length) {
    await db.from("daily_pick_entries").update({ total_score: 0 }).eq("id", entryId);
    return;
  }

  const { data: grades } = await db
    .from("player_game_scores")
    .select("athlete_id, external_game_id, bb_score, is_final")
    .eq("sport", sport)
    .in("athlete_id", rows.map((r) => String(r["athlete_id"])));

  const gradeOf = new Map(
    (grades ?? []).map((g) => [`${g["athlete_id"]}:${g["external_game_id"]}`, g]),
  );

  let total = 0;
  let allFinal = true;
  let best: { athleteId: string; score: number } | null = null;
  for (const row of rows) {
    const grade = gradeOf.get(`${row["athlete_id"]}:${row["external_game_id"]}`);
    const score = grade ? Number(grade["bb_score"] ?? 0) : null;
    if (!grade || !grade["is_final"]) allFinal = false;
    total += score ?? 0;
    if (score !== null && (!best || score > best.score)) {
      best = { athleteId: String(row["athlete_id"]), score };
    }
    await db.from("daily_pick_selections").update({ bb_score: score }).eq("id", row["id"] as string);
  }

  await db
    .from("daily_pick_entries")
    .update({
      total_score: Math.round(total * 10) / 10,
      scored_at: allFinal ? new Date().toISOString() : null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", entryId);

  if (allFinal) await announceEntryResult(entryId, sport, total, best).catch(() => null);
}

/** Once everything a player picked is final, tell them how the day went. */
async function announceEntryResult(
  entryId: string,
  sport: SportKey,
  total: number,
  best: { athleteId: string; score: number } | null,
) {
  const db = await admin();
  const { data: entry } = await db
    .from("daily_pick_entries")
    .select("user_id, game_date")
    .eq("id", entryId)
    .maybeSingle();
  if (!entry?.user_id) return;

  const { data: slate } = await db
    .from("daily_pick_entries")
    .select("id, total_score")
    .eq("sport", sport)
    .eq("game_date", entry.game_date as string)
    .order("total_score", { ascending: false })
    .limit(500);
  const rank = (slate ?? []).findIndex((r) => r.id === entryId) + 1;

  let bestPlayer: { name: string; score: number } | null = null;
  if (best) {
    const { data: grade } = await db
      .from("player_game_scores")
      .select("athlete_name")
      .eq("sport", sport)
      .eq("athlete_id", best.athleteId)
      .limit(1)
      .maybeSingle();
    if (grade?.athlete_name) {
      bestPlayer = { name: grade.athlete_name as string, score: best.score };
    }
  }

  const { notifyDailyPicksResult } = await import("./notify.server");
  await notifyDailyPicksResult({
    userId: entry.user_id as string,
    sport,
    date: entry.game_date as string,
    total,
    rank: rank > 0 ? rank : null,
    entries: slate?.length ?? null,
    bestPlayer,
  });
}

/** Re-score every entry for a slate. Called after grades are harvested. */
export async function scoreSlate(sport: SportKey, date: string) {
  const db = await admin();
  const { data } = await db
    .from("daily_pick_entries")
    .select("id")
    .eq("sport", sport)
    .eq("game_date", date)
    .limit(500);
  for (const row of data ?? []) {
    try {
      await scoreEntry(row.id as string, sport);
    } catch {
      // One bad entry shouldn't stop the slate.
    }
  }
  return { entries: data?.length ?? 0 };
}

/* -------------------------------------------------------------- leaderboard */

export interface BoardRow {
  userId: string;
  name: string;
  total: number;
  days: number;
  best: number;
}

export type BoardRange = "day" | "week" | "season";

export async function getBoard(
  sport: SportKey | null,
  range: BoardRange,
  date: string,
): Promise<BoardRow[]> {
  const db = await admin();
  let query = db.from("daily_pick_entries").select("user_id, total_score, game_date");
  if (sport) query = query.eq("sport", sport);
  if (range === "day") query = query.eq("game_date", date);
  else if (range === "week") {
    const from = new Date(`${date}T00:00:00Z`);
    from.setUTCDate(from.getUTCDate() - 6);
    query = query.gte("game_date", from.toISOString().slice(0, 10)).lte("game_date", date);
  }
  const { data } = await pagedQuery(query, 5000);

  const totals = new Map<string, { total: number; days: number; best: number }>();
  for (const row of data ?? []) {
    const id = String(row["user_id"]);
    const score = Number(row["total_score"] ?? 0);
    const t = totals.get(id) ?? { total: 0, days: 0, best: 0 };
    t.total += score;
    t.days += 1;
    t.best = Math.max(t.best, score);
    totals.set(id, t);
  }
  if (!totals.size) return [];

  const ids = [...totals.keys()];
  const { data: profiles } = await db
    .from("profiles")
    .select("user_id, display_name, username")
    .in("user_id", ids);
  const nameOf = new Map(
    (profiles ?? []).map((p) => [
      String(p["user_id"]),
      String(p["display_name"] ?? p["username"] ?? "Player"),
    ]),
  );

  return ids
    .map((id) => ({
      userId: id,
      name: nameOf.get(id) ?? "Player",
      total: Math.round((totals.get(id)?.total ?? 0) * 10) / 10,
      days: totals.get(id)?.days ?? 0,
      best: Math.round((totals.get(id)?.best ?? 0) * 10) / 10,
    }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 50);
}
