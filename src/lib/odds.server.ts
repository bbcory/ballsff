/**
 * Betting lines per game, cached into game_odds.
 *
 * The total and the spread give each team an implied point total, which is the
 * single strongest public signal for how many fantasy points an offence will
 * produce. Without a key the projection model simply runs without this input.
 */

import { canonicalTeamCode } from "./nfl-team-codes";
import { fetchWithTimeout } from "./http-timeout.server";

const ODDS_URL = "https://api.the-odds-api.com/v4/sports/americanfootball_nfl/odds";

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

interface OddsOutcome {
  name: string;
  price?: number;
  point?: number;
}
interface OddsMarket {
  key: string;
  outcomes?: OddsOutcome[];
}
interface OddsGame {
  commence_time: string;
  home_team: string;
  away_team: string;
  bookmakers?: Array<{ key: string; markets?: OddsMarket[] }>;
}

/** The odds feed uses full club names; map them to our codes. */
const NAME_TO_CODE: Record<string, string> = {
  "arizona cardinals": "ARI",
  "atlanta falcons": "ATL",
  "baltimore ravens": "BAL",
  "buffalo bills": "BUF",
  "carolina panthers": "CAR",
  "chicago bears": "CHI",
  "cincinnati bengals": "CIN",
  "cleveland browns": "CLE",
  "dallas cowboys": "DAL",
  "denver broncos": "DEN",
  "detroit lions": "DET",
  "green bay packers": "GB",
  "houston texans": "HOU",
  "indianapolis colts": "IND",
  "jacksonville jaguars": "JAX",
  "kansas city chiefs": "KC",
  "las vegas raiders": "LV",
  "los angeles chargers": "LAC",
  "los angeles rams": "LAR",
  "miami dolphins": "MIA",
  "minnesota vikings": "MIN",
  "new england patriots": "NE",
  "new orleans saints": "NO",
  "new york giants": "NYG",
  "new york jets": "NYJ",
  "philadelphia eagles": "PHI",
  "pittsburgh steelers": "PIT",
  "san francisco 49ers": "SF",
  "seattle seahawks": "SEA",
  "tampa bay buccaneers": "TB",
  "tennessee titans": "TEN",
  "washington commanders": "WAS",
};

function codeFor(name: string) {
  return NAME_TO_CODE[name.toLowerCase().trim()] ?? canonicalTeamCode(name) ?? "";
}

function median(values: number[]) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

export interface OddsSyncResult {
  synced: number;
  skipped: boolean;
  reason?: string;
}

/**
 * Pull current NFL lines and store one row per game for the requested week.
 * We take the median line across books so one outlier cannot move a projection.
 */
export async function syncOdds(season: number, week: number): Promise<OddsSyncResult> {
  const key = process.env["ODDS_API_KEY"];
  if (!key) return { synced: 0, skipped: true, reason: "No odds key configured." };

  const url = `${ODDS_URL}?regions=us&markets=h2h,spreads,totals&oddsFormat=american&apiKey=${key}`;
  let games: OddsGame[];
  try {
    const res = await fetchWithTimeout(url, { headers: { accept: "application/json" } });
    if (!res.ok) return { synced: 0, skipped: true, reason: `Odds feed returned ${res.status}` };
    games = (await res.json()) as OddsGame[];
  } catch {
    return { synced: 0, skipped: true, reason: "Odds feed unreachable" };
  }

  const db = await admin();
  const now = new Date().toISOString();
  const rows: Array<Record<string, unknown>> = [];

  for (const game of games) {
    const home = codeFor(game.home_team);
    const away = codeFor(game.away_team);
    if (!home || !away) continue;

    const totals: number[] = [];
    const spreads: number[] = [];
    for (const book of game.bookmakers ?? []) {
      for (const market of book.markets ?? []) {
        if (market.key === "totals") {
          const point = market.outcomes?.[0]?.point;
          if (typeof point === "number") totals.push(point);
        }
        if (market.key === "spreads") {
          const homeSide = market.outcomes?.find((o) => codeFor(o.name) === home);
          if (typeof homeSide?.point === "number") spreads.push(homeSide.point);
        }
      }
    }

    const total = median(totals);
    const spreadHome = median(spreads);
    const impliedHome = total !== null && spreadHome !== null ? total / 2 - spreadHome / 2 : null;
    const impliedAway = total !== null && spreadHome !== null ? total / 2 + spreadHome / 2 : null;

    rows.push({
      season,
      week,
      home_team: home,
      away_team: away,
      kickoff: game.commence_time,
      total,
      spread_home: spreadHome,
      implied_home: impliedHome,
      implied_away: impliedAway,
      source: "odds_api",
      fetched_at: now,
    });
  }

  if (rows.length) await db.from("game_odds").upsert(rows as never, { onConflict: "season,week,home_team" });
  return { synced: rows.length, skipped: false };
}

export interface TeamOdds {
  implied: number | null;
  spread: number | null;
  total: number | null;
}

/** Implied total and spread for every team playing in a week. */
export async function oddsByTeam(season: number, week: number): Promise<Map<string, TeamOdds>> {
  const db = await admin();
  const { data } = await db
    .from("game_odds")
    .select("home_team, away_team, total, spread_home, implied_home, implied_away")
    .eq("season", season)
    .eq("week", week);

  const map = new Map<string, TeamOdds>();
  for (const row of data ?? []) {
    const total = row.total === null ? null : Number(row.total);
    const spreadHome = row.spread_home === null ? null : Number(row.spread_home);
    map.set(row.home_team, {
      implied: row.implied_home === null ? null : Number(row.implied_home),
      spread: spreadHome,
      total,
    });
    map.set(row.away_team, {
      implied: row.implied_away === null ? null : Number(row.implied_away),
      spread: spreadHome === null ? null : -spreadHome,
      total,
    });
  }
  return map;
}
