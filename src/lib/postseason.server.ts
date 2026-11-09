/**
 * Postseason engine.
 *
 * One shape for every league: a list of rounds, each holding either single
 * games (football, college basketball) or best-of series (NBA, NHL, MLB).
 * Everything is read from the public sports feed and cached in the database so
 * the phone only ever reads one row.
 */

import { espnJsonAny } from "./espn-http.server";
import { hasPostseason, postseasonTitle } from "./postseason-labels";
import type {
  PostseasonBracket,
  PostseasonGame,
  PostseasonMatchup,
  PostseasonRound,
  PostseasonTeam,
} from "./postseason-types";
import { sportConfig, type SportKey } from "./sports-config";


/* ---------------------------------------------------------------- rounds */

const ROUND_ORDER: Record<string, string[]> = {
  nfl: ["Wild Card", "Divisional", "Conference Championship", "Super Bowl"],
  ncaaf: ["First Round", "Quarterfinal", "Semifinal", "National Championship", "Bowls"],
  nba: ["Play-In", "1st Round", "Conf. Semifinals", "Conf. Finals", "NBA Finals"],
  nhl: ["1st Round", "2nd Round", "Conf. Finals", "Stanley Cup Final"],
  mlb: ["Wild Card", "Division Series", "Championship Series", "World Series"],
  ncaam: ["First Four", "1st Round", "2nd Round", "Sweet 16", "Elite 8", "Final Four", "National Championship"],
  ncaaw: ["First Four", "1st Round", "2nd Round", "Sweet 16", "Elite 8", "Final Four", "National Championship"],
};

/** Map a feed headline onto one of our round names. */
function roundName(sport: SportKey, headline: string): string | null {
  const h = headline.toLowerCase();
  if (sport === "nfl") {
    if (h.includes("super bowl")) return "Super Bowl";
    if (h.includes("championship")) return "Conference Championship";
    if (h.includes("divisional")) return "Divisional";
    if (h.includes("wild card")) return "Wild Card";
    return null;
  }
  if (sport === "ncaaf") {
    if (h.includes("national championship")) return "National Championship";
    if (h.includes("semifinal")) return "Semifinal";
    if (h.includes("quarterfinal")) return "Quarterfinal";
    if (h.includes("first round")) return "First Round";
    return "Bowls";
  }
  if (sport === "ncaam" || sport === "ncaaw") {
    if (h.includes("first four")) return "First Four";
    if (h.includes("national championship") || h.includes("championship game")) return "National Championship";
    if (h.includes("final four") || h.includes("semifinal")) return "Final Four";
    if (h.includes("regional final") || h.includes("elite")) return "Elite 8";
    if (h.includes("regional semifinal") || h.includes("sweet")) return "Sweet 16";
    if (h.includes("2nd round") || h.includes("second round")) return "2nd Round";
    if (h.includes("1st round") || h.includes("first round")) return "1st Round";
    return null;
  }
  const conference = /(^|\s)(east|west|eastern|western)/i.test(headline);
  if (sport === "nba") {
    if (h.includes("play-in") || h.includes("play in")) return "Play-In";
    if (h.includes("semifinal")) return "Conf. Semifinals";
    if (h.includes("final") && conference) return "Conf. Finals";
    if (h.includes("final")) return "NBA Finals";
    if (h.includes("1st round") || h.includes("first round")) return "1st Round";
    return null;
  }
  if (sport === "nhl") {
    if (h.includes("stanley cup")) return "Stanley Cup Final";
    if (h.includes("2nd round") || h.includes("second round")) return "2nd Round";
    if (h.includes("1st round") || h.includes("first round")) return "1st Round";
    if (h.includes("final")) return "Conf. Finals";
    return null;
  }
  if (sport === "mlb") {
    if (h.includes("world series")) return "World Series";
    if (h.includes("championship series") || h.includes("alcs") || h.includes("nlcs")) return "Championship Series";
    if (h.includes("division series") || h.includes("alds") || h.includes("nlds")) return "Division Series";
    if (h.includes("wild card") || h.includes("alwc") || h.includes("nlwc")) return "Wild Card";
    return null;
  }
  return null;
}

/** "East Region", "AFC", "West" — whatever the headline carries. */
function regionOf(headline: string): string {
  if (/^(al[dcw]s|al wild card)/i.test(headline.trim())) return "American";
  if (/^(nl[dcw]s|nl wild card)/i.test(headline.trim())) return "National";
  const m = /(east|west|south|midwest|afc|nfc|american|national|eastern|western)/i.exec(headline);
  if (!m) return "";
  const w = m[1]!.toLowerCase();
  if (w === "afc") return "AFC";
  if (w === "nfc") return "NFC";
  return w.charAt(0).toUpperCase() + w.slice(1);
}

/* ------------------------------------------------------------ feed shapes */

interface FeedCompetitor {
  homeAway?: string;
  winner?: boolean;
  score?: string | number | { value?: number; displayValue?: string };
  curatedRank?: { current?: number };
  team?: {
    abbreviation?: string;
    displayName?: string;
    shortDisplayName?: string;
    logo?: string;
    logos?: Array<{ href?: string }>;
  };
}

interface FeedEvent {
  id?: string;
  date?: string;
  competitions?: Array<{
    notes?: Array<{ headline?: string }>;
    competitors?: FeedCompetitor[];
    status?: { type?: { state?: string; shortDetail?: string; detail?: string } };
    series?: Array<{ competitors?: Array<{ id?: string; wins?: number; team?: { abbreviation?: string } }> }>;
  }>;
  status?: { type?: { state?: string; shortDetail?: string } };
}

function scoreOf(c: FeedCompetitor): number | null {
  const s = c.score;
  if (typeof s === "number") return s;
  if (typeof s === "string" && s !== "") return Number(s);
  if (s && typeof s === "object" && typeof s.value === "number") return s.value;
  return null;
}

function teamOf(c: FeedCompetitor | undefined, seriesWins: Map<string, number>): PostseasonTeam {
  const code = c?.team?.abbreviation ?? c?.team?.shortDisplayName ?? "TBD";
  return {
    code,
    name: c?.team?.shortDisplayName ?? c?.team?.displayName ?? code,
    logo: c?.team?.logo ?? c?.team?.logos?.[0]?.href ?? "",
    seed: c?.curatedRank?.current && c.curatedRank.current < 30 ? c.curatedRank.current : null,
    score: scoreOf(c ?? {}),
    winner: Boolean(c?.winner),
    wins: seriesWins.get(code) ?? null,
  };
}

/* ------------------------------------------------------------- collection */

async function scoreboard(path: string, query: string): Promise<FeedEvent[]> {
  const json = await espnJsonAny<{ events?: FeedEvent[] }>([
    `https://site.api.espn.com/apis/site/v2/sports/${path}/scoreboard?${query}`,
    `https://site.web.api.espn.com/apis/site/v2/sports/${path}/scoreboard?${query}`,
  ]).catch(() => null);
  return Array.isArray(json?.events) ? json.events : [];
}

/** Every postseason event for one league and season. */
async function collect(sport: SportKey, season: number): Promise<FeedEvent[]> {
  const path = sportConfig(sport).path;

  if (sport === "nfl") {
    const weeks = await Promise.all(
      [1, 2, 3, 4, 5].map((w) => scoreboard(path, `dates=${season}&seasontype=3&week=${w}&limit=50`)),
    );
    return weeks.flat();
  }
  if (sport === "ncaaf") {
    return await scoreboard(path, `dates=${season}&seasontype=3&limit=200`);
  }
  if (sport === "ncaam" || sport === "ncaaw") {
    // The tournament runs across March and early April; both months are asked
    // for by the NCAA tournament group.
    const months = await Promise.all(
      [`${season}03`, `${season}04`].map((m) => scoreboard(path, `dates=${m}&groups=100&limit=300`)),
    );
    return months.flat();
  }

  // NBA / NHL / MLB: the scoreboard ignores season type, so the postseason
  // window is read from the core feed and then swept day by day.
  const league = path.split("/")[1];
  const group = path.split("/")[0];
  const window = await espnJsonAny<{ startDate?: string; endDate?: string }>([
    `https://sports.core.api.espn.com/v2/sports/${group}/leagues/${league}/seasons/${season}/types/3`,
  ]).catch(() => null);
  if (!window?.startDate || !window?.endDate) return [];

  const start = new Date(window.startDate);
  const end = new Date(window.endDate);
  const days: string[] = [];
  for (let d = new Date(start); d <= end && days.length < 120; d.setUTCDate(d.getUTCDate() + 1)) {
    days.push(d.toISOString().slice(0, 10).replace(/-/g, ""));
  }

  const out: FeedEvent[] = [];
  for (let i = 0; i < days.length; i += 10) {
    const batch = await Promise.all(
      days.slice(i, i + 10).map((day) => scoreboard(path, `dates=${day}&limit=50`)),
    );
    for (const events of batch) out.push(...events);
  }
  return out;
}


/**
 * Core-feed events carry competitor team references rather than inline teams,
 * so anything missing a usable team is dropped rather than shown as TBD.
 */
function usable(ev: FeedEvent) {
  const comp = ev.competitions?.[0];
  const teams = comp?.competitors ?? [];
  // Placeholder fixtures before a field is set carry no real team, so they are
  // left out rather than shown as "TBD vs TBD".
  return teams.some((c) => {
    const code = (c.team?.abbreviation ?? c.team?.displayName ?? "").toUpperCase();
    return code !== "" && code !== "TBD";
  });
}

export async function buildPostseason(sport: SportKey, season: number): Promise<PostseasonBracket> {
  const events = (await collect(sport, season)).filter(usable);
  const order = ROUND_ORDER[sport] ?? [];
  const rounds = new Map<string, Map<string, PostseasonMatchup>>();
  const regions = new Set<string>();

  for (const ev of events) {
    const comp = ev.competitions?.[0];
    if (!comp) continue;
    const headline = comp.notes?.[0]?.headline ?? "";
    const name = roundName(sport, headline);
    if (!name) continue;
    const region = regionOf(headline);
    if (region) regions.add(region);

    const wins = new Map<string, number>();
    for (const s of Array.isArray(comp.series) ? comp.series : []) {
      for (const c of Array.isArray(s.competitors) ? s.competitors : []) {

        const code = c.team?.abbreviation;
        if (code && typeof c.wins === "number") wins.set(code, c.wins);
      }
    }

    const home = teamOf(comp.competitors?.find((c) => c.homeAway === "home") ?? comp.competitors?.[0], wins);
    const away = teamOf(comp.competitors?.find((c) => c.homeAway === "away") ?? comp.competitors?.[1], wins);
    const state = comp.status?.type?.state ?? ev.status?.type?.state ?? "pre";
    const game: PostseasonGame = {
      id: String(ev.id ?? ""),
      date: ev.date ?? "",
      status: state === "in" ? "in" : state === "post" ? "post" : "pre",
      detail: comp.status?.type?.shortDetail ?? ev.status?.type?.shortDetail ?? "",
      note: headline,
      home,
      away,
    };

    const pair = [home.code, away.code].sort().join("-");
    const key = `${region}|${pair}`;
    const byKey = rounds.get(name) ?? new Map<string, PostseasonMatchup>();
    const existing = byKey.get(key);
    if (existing) existing.games.push(game);
    else byKey.set(key, { key, region, seriesNote: "", games: [game] });
    rounds.set(name, byKey);
  }

  const list: PostseasonRound[] = [...rounds.entries()]
    .map(([name, byKey]) => ({
      name,
      order: order.indexOf(name) >= 0 ? order.indexOf(name) : 99,
      matchups: [...byKey.values()]
        .map((m) => {
          m.games.sort((a, b) => a.date.localeCompare(b.date));
          const first = m.games[0]!;
          if (m.games.length > 1) {
            const h = first.home.code;
            const a = first.away.code;
            const hw = m.games.filter((g) => (g.home.code === h ? g.home.winner : g.away.winner)).length;
            const aw = m.games.filter((g) => (g.home.code === a ? g.home.winner : g.away.winner)).length;
            m.seriesNote = `${a} ${aw} - ${hw} ${h}`;
          }
          return m;
        })
        .sort((x, y) => (x.games[0]?.date ?? "").localeCompare(y.games[0]?.date ?? "")),
    }))
    .sort((a, b) => a.order - b.order);

  return {
    sport,
    season,
    title: postseasonTitle(sport),
    regions: [...regions].sort(),
    rounds: list,
    updatedAt: new Date().toISOString(),
  };
}

/** The season a league's postseason belongs to right now. */
export function postseasonSeason(sport: SportKey, at = new Date()): number {
  const year = at.getUTCFullYear();
  const month = at.getUTCMonth() + 1;
  // Leagues that finish in the new calendar year are labelled by their start year.
  if (sport === "nfl" || sport === "ncaaf") return month <= 6 ? year - 1 : year;
  if (sport === "nba" || sport === "nhl" || sport === "ncaam" || sport === "ncaaw") return month >= 8 ? year + 1 : year;
  return year;
}

/* ------------------------------------------------------------------ cache */

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

const FRESH_MS = 3 * 60 * 1000;

/** Cached bracket, rebuilt when the stored copy has gone stale. */
export async function getPostseason(sport: SportKey, season?: number): Promise<PostseasonBracket | null> {
  if (!hasPostseason(sport)) return null;
  const year = season ?? postseasonSeason(sport);
  const db = await admin();
  const { data } = await db
    .from("postseason_cache")
    .select("payload, updated_at")
    .eq("sport", sport)
    .eq("season", year)
    .maybeSingle();

  const cached = data?.payload as unknown as PostseasonBracket | undefined;
  const age = data?.updated_at ? Date.now() - new Date(data.updated_at as string).getTime() : Infinity;
  if (cached && age < FRESH_MS) return cached;

  try {
    const built = await buildPostseason(sport, year);
    if (built.rounds.length === 0 && cached) return cached;
    await db
      .from("postseason_cache")
      .upsert(
        { sport, season: year, payload: built as never, updated_at: new Date().toISOString() },
        { onConflict: "sport,season" },
      );
    return built;
  } catch (err) {
    console.error("[postseason] build failed", sport, year, err instanceof Error ? err.message : err);
    return cached ?? null;
  }
}
