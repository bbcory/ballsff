import { isHoops, isBaseball } from "@/lib/sports-config";
/**
 * Expected player lines.
 *
 * We build the numbers ourselves from our cached per-game stat lines rather
 * than borrowing whoever happened to lead a stat in the last game. The stat a
 * player can hold is decided by their position (a quarterback never holds a
 * rushing line), the number is a recency-weighted expectation over their recent
 * games, and every stat has a sane floor and ceiling so a single monster game
 * can't post a ridiculous line.
 */

import type { SportKey } from "./sports-config";

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

export interface PlayerLine {
  athleteId: string;
  name: string;
  team: string;
  position: string;
  /** Key inside our stored stat_line (used by the Predict board grading). */
  statKey: string;
  /** Key the box-score grader understands (used by the game screen). */
  boxKey: string;
  label: string;
  line: number;
  games: number;
  basis: string;
}

interface StatRule {
  statKey: string;
  boxKey: string;
  label: string;
  min: number;
  max: number;
  minGames: number;
  /** Rank order when a team has more candidates than slots. */
  priority: number;
  /**
   * Games that don't clear this aren't counted at all — a preseason cameo or a
   * mop-up appearance shouldn't drag a starter's expected number down.
   */
  counts?: (g: Record<string, number>) => boolean;
}

const FOOTBALL: Record<string, StatRule> = {
  QB: { statKey: "pass_yd", boxKey: "passingyards", label: "Passing Yards", min: 120, max: 340, minGames: 2, priority: 1, counts: (g) => (g["pass_att"] ?? 0) >= 15 },
  RB: { statKey: "rush_yd", boxKey: "rushingyards", label: "Rushing Yards", min: 25, max: 140, minGames: 2, priority: 2, counts: (g) => (g["rush_att"] ?? 0) >= 6 },
  WR: { statKey: "rec_yd", boxKey: "receivingyards", label: "Receiving Yards", min: 20, max: 125, minGames: 2, priority: 3, counts: (g) => (g["rec"] ?? 0) >= 2 },
  TE: { statKey: "rec_yd", boxKey: "receivingyards", label: "Receiving Yards", min: 20, max: 95, minGames: 2, priority: 4, counts: (g) => (g["rec"] ?? 0) >= 2 },
};

const HOOPS: StatRule = {
  statKey: "pts",
  boxKey: "points",
  label: "Points",
  min: 8,
  max: 40,
  minGames: 3,
  priority: 1,
  counts: (g) => (g["minutes"] ?? 0) >= 18,
};

const SKATER: StatRule = {
  statKey: "sog",
  boxKey: "shots",
  label: "Shots on Goal",
  min: 1.5,
  max: 6,
  minGames: 3,
  priority: 1,
};

const PITCHER: StatRule = {
  statKey: "k",
  boxKey: "strikeouts",
  label: "Strikeouts",
  min: 2,
  max: 10,
  minGames: 2,
  priority: 1,
  counts: (g) => (g["ip"] ?? 0) >= 4,
};

const BATTER: StatRule = {
  statKey: "h",
  boxKey: "hits",
  label: "Hits",
  min: 0.5,
  max: 2,
  minGames: 4,
  priority: 2,
  counts: (g) => (g["ab"] ?? 0) >= 2 && (g["ab"] ?? 0) <= 7,
};


/** The one stat this player is allowed to hold a line on, by position. */
function ruleFor(sport: SportKey, position: string): StatRule | null {
  const pos = (position || "").toUpperCase();
  if (sport === "nfl" || sport === "ncaaf") {
    if (pos === "QB") return FOOTBALL["QB"] ?? null;
    if (pos === "RB" || pos === "FB") return FOOTBALL["RB"] ?? null;
    if (pos === "WR") return FOOTBALL["WR"] ?? null;
    if (pos === "TE") return FOOTBALL["TE"] ?? null;
    return null;
  }
  if (isHoops(sport)) {
    if (!pos || pos === "G" || pos === "F" || pos === "C" || ["PG", "SG", "SF", "PF"].includes(pos)) return HOOPS;
    return null;
  }
  if (sport === "nhl") {
    if (pos === "G") return null;
    return SKATER;
  }
  if (isBaseball(sport)) {
    if (pos === "SP" || pos === "P") return PITCHER;
    if (pos === "RP") return null;
    return BATTER;
  }
  return null;
}

function half(n: number) {
  return Math.round(n * 2) / 2;
}

const LOOKBACK_GAMES = 8;
const DECAY = 0.85;
/** How fast an older game loses its say, in days. */
const HALF_LIFE_DAYS = 30;
/** A normal outing for the role, and how hard thin history is pulled to it. */
const TYPICAL: Record<string, number> = {
  pass_yd: 225,
  rush_yd: 55,
  rec_yd: 45,
  pts: 13,
  sog: 2.2,
  k: 5,
  h: 0.8,
};
const PRIOR_WEIGHT = 1.6;


interface Bucket {
  name: string;
  team: string;
  position: string;
  score: number;
  scored: number;
  games: Array<{ stats: Record<string, number>; date: string }>;
}


/** Statuses that mean the player won't be out there — never post their line. */
const UNAVAILABLE = /out|suspend|injured reserve|\bir\b|doubtful|pup|non.?football|inactive|day.to.day\s*-\s*out/i;

const normName = (s: string) => s.toLowerCase().replace(/[^a-z ]/g, "").trim();

/**
 * Who is actually available for this team right now, per ESPN's live roster and
 * injury report. Historical stat rows still carry the team a player was on at
 * the time, so without this a traded player keeps holding a line for his old
 * team, and a suspended starter keeps holding one for his current team.
 */
async function eligibleByTeam(sport: SportKey, teams: string[]) {
  const { getTeamRoster, getTeamInjuries } = await import("./sports-teams.server");
  const out = new Map<string, Map<string, string>>();
  await Promise.all(
    teams.map(async (code) => {
      try {
        const [groups, injuries] = await Promise.all([
          getTeamRoster(sport, code),
          getTeamInjuries(sport, code, code).catch(() => []),
        ]);
        // Match the report by ESPN athlete id; a name is used only for rows the report didn't link to an id.
        const unavailable = injuries.filter((i) => UNAVAILABLE.test(i.status ?? ""));
        const sidelinedIds = new Set(unavailable.flatMap((i) => (i.athleteId ? [i.athleteId] : [])));
        const sidelined = new Set(unavailable.filter((i) => !i.athleteId).map((i) => normName(i.player)));
        // Position comes from the live roster, not the old stat row.
        const ids = new Map<string, string>();
        for (const g of groups) {
          for (const p of g.players) {
            if (!p.id) continue;
            if (UNAVAILABLE.test(p.injury ?? "")) continue;
            if (sidelinedIds.has(String(p.id)) || sidelined.has(normName(p.name))) continue;
            ids.set(p.id, (p.position || "").toUpperCase());
          }
        }
        if (ids.size) out.set(code, ids);
      } catch {
        /* no roster -> we simply don't post lines for that team */
      }
    }),
  );
  return out;
}


/**
 * Up to `perTeam` lines for each team code, most recent games weighted heaviest.
 */
export async function buildPlayerLines(
  sport: SportKey,
  codes: string[],
  perTeam = 2,
): Promise<PlayerLine[]> {
  const teams = codes.filter(Boolean).map((c) => c.toUpperCase());
  if (!teams.length) return [];

  const db = await admin();
  // A season and a bit: recent games dominate, older ones only fill in when a
  // player hasn't played much yet this year.
  const since = new Date(Date.now() - 400 * 86_400_000).toISOString().slice(0, 10);
  const [eligible, { data }] = await Promise.all([
    eligibleByTeam(sport, teams),
    db
      .from("player_game_scores")
      .select("athlete_id, athlete_name, team_code, position, bb_score, stat_line, game_date")
      .eq("sport", sport)
      .in("team_code", teams)
      .gte("game_date", since)
      .not("position", "in", '("DEF","K","ST")')
      .order("game_date", { ascending: false })
      .limit(2500),
  ]);
  if (eligible.size === 0) return [];


  const byPlayer = new Map<string, Bucket>();
  for (const row of data ?? []) {
    const id = row.athlete_id;
    if (!id) continue;
    const bucket =
      byPlayer.get(id) ??
      {
        name: row.athlete_name ?? "",
        team: (row.team_code ?? "").toUpperCase(),
        position: row.position ?? "",
        score: 0,
        scored: 0,
        games: [] as Bucket["games"],
      };
    if (bucket.games.length < 24) {
      bucket.games.push({
        stats: (row.stat_line ?? {}) as Record<string, number>,
        date: String(row.game_date ?? ""),
      });
      bucket.score += Number(row.bb_score ?? 0);
      bucket.scored += 1;
    }
    byPlayer.set(id, bucket);
  }

  const today = Date.now();
  const daysAgo = (d: string) => {
    const t = Date.parse(d);
    return Number.isFinite(t) ? Math.max(0, (today - t) / 86_400_000) : 400;
  };

  // How recently they must have filled the role: a week-to-week sport gives a
  // wider window than one that plays most nights.
  const recentDays = sport === "nfl" || sport === "ncaaf" ? 17 : 12;

  const candidates: Array<PlayerLine & { rank: number }> = [];

  for (const [athleteId, b] of byPlayer) {
    // On the roster today and not ruled out — otherwise no line, full stop.
    const roster = eligible.get(b.team);
    const rosterPos = roster?.get(athleteId);
    if (rosterPos === undefined) continue;
    const rule = ruleFor(sport, rosterPos || b.position);
    if (!rule) continue;

    // Only the games where they actually played that role, newest first.
    const used = (rule.counts ? b.games.filter((g) => rule.counts!(g.stats)) : b.games).slice(0, LOOKBACK_GAMES);
    if (!used.length) continue;
    // Must be in the role right now: a back who last carried the ball in
    // August isn't the guy, however many preseason snaps he piled up.
    const last = daysAgo(used[0]!.date);
    if (last > recentDays) continue;
    if (used.length < rule.minGames && last > recentDays / 2) continue;


    // Weighted by both order and calendar age, so a run of August snaps never
    // outweighs what a player is doing right now.
    let weightSum = 0;
    let total = 0;
    let recent = 0;
    used.forEach((g, i) => {
      const w = Math.pow(DECAY, i) * Math.pow(0.5, daysAgo(g.date) / HALF_LIFE_DAYS);
      const n = Number(g.stats[rule.statKey] ?? 0);
      weightSum += w;
      total += (Number.isFinite(n) ? n : 0) * w;
      recent += w;
    });
    if (weightSum <= 0) continue;

    // Thin history gets pulled toward a normal number for the role, so one
    // 170-yard afternoon doesn't become the line.
    const prior = TYPICAL[rule.statKey] ?? (rule.min + rule.max) / 2;
    const raw = (total + prior * PRIOR_WEIGHT) / (weightSum + PRIOR_WEIGHT);
    if (raw < rule.min) continue;

    const line = half(Math.min(rule.max, raw));
    if (!Number.isFinite(line) || line <= 0) continue;

    candidates.push({
      athleteId,
      name: b.name,
      team: b.team,
      position: rosterPos || (b.position || "").toUpperCase(),
      statKey: rule.statKey,
      boxKey: rule.boxKey,
      label: rule.label,
      line,
      games: used.length,
      basis: `last ${used.length} game${used.length === 1 ? "" : "s"}`,
      // Within a stat: whoever has been doing it lately, at the bigger number.
      rank: rule.priority * 100000 - recent * 1000 - line,
    });
  }


  const out: PlayerLine[] = [];
  for (const team of teams) {
    const mine = candidates.filter((c) => c.team === team).sort((a, b) => a.rank - b.rank);
    const used = new Set<string>();
    for (const c of mine) {
      if (used.has(c.statKey)) continue; // one line per stat category per team
      used.add(c.statKey);
      const { rank: _rank, ...line } = c;
      out.push(line);
      if (used.size >= perTeam) break;
    }
  }
  return out;
}
