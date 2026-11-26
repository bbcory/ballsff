/**
 * Team profiles and league statistics.
 *
 * Everything here reads the same public sports feeds the scoreboard already
 * uses. Nothing is written to the database: these views are read-only and the
 * client caches them, so a straight read keeps the data honest and current.
 */
import { sportConfig, type SportKey } from "./sports-config";
import { espnJson } from "./espn-http.server";
import { normalizeCompetition } from "./college-divisions";

const HOST_FAILED: Record<string, number> = {};

async function getJson<T>(url: string, timeoutMs = 9_000): Promise<T | null> {
  // Quarantine one failing endpoint, not an entire provider host. A bad sort
  // key must never suppress the remaining stat categories sharing that host.
  const requestKey = new URL(url).pathname + new URL(url).search;
  const failedAt = HOST_FAILED[requestKey];
  if (failedAt && Date.now() - failedAt < 60_000) return null;
  const json = await espnJson<T>(url, { timeoutMs });
  if (json) {
    delete HOST_FAILED[requestKey];
    return json;
  }
  HOST_FAILED[requestKey] = Date.now();
  return null;
}

async function getJsonAny<T>(urls: string[]): Promise<T | null> {
  for (const url of urls) {
    const json = await getJson<T>(url);
    if (json) return json;
  }
  return null;
}

function site(path: string, query = "") {
  return [
    `https://site.api.espn.com/apis/site/v2/sports/${path}${query ? `?${query}` : ""}`,
    `https://site.web.api.espn.com/apis/site/v2/sports/${path}${query ? `?${query}` : ""}`,
  ];
}

function common(path: string, query = "") {
  // site.web refuses data-centre requests (403) from the published app, so the
  // plain host goes first; a third mirror covers both refusing.
  return [
    `https://site.api.espn.com/apis/common/v3/sports/${path}${query ? `?${query}` : ""}`,
    `https://site.web.api.espn.com/apis/common/v3/sports/${path}${query ? `?${query}` : ""}`,
    `https://site.web.api.espn.com/apis/common/v3/sports/${path}${query ? `?${query}&region=us&lang=en` : "?region=us&lang=en"}`,
  ];
}

/** Every sport we cover now carries full rosters, stat leaders and player pages. */
export function sportHasDeepTeamStats(_sport: SportKey) {
  return true;
}


export type TeamIdentity = {
  id: string;
  code: string;
  name: string;
  shortName: string;
  location: string;
  logo: string;
  color: string;
  altColor: string;
};

export type TeamProfile = TeamIdentity & {
  record: string;
  homeRecord: string;
  awayRecord: string;
  streak: string;
  standingSummary: string;
  pointsFor: string;
  pointsAgainst: string;
  nextGame: { id: string; name: string; date: string; shortName: string } | null;
};

type EspnTeam = {
  id?: string;
  abbreviation?: string;
  displayName?: string;
  shortDisplayName?: string;
  location?: string;
  color?: string;
  alternateColor?: string;
  logos?: Array<{ href?: string; rel?: string[] }>;
  standingSummary?: string;
  record?: {
    items?: Array<{
      type?: string;
      summary?: string;
      stats?: Array<{ name?: string; value?: number }>;
    }>;
  };
  nextEvent?: Array<{ id?: string; name?: string; shortName?: string; date?: string }>;
};

function identity(team: EspnTeam): TeamIdentity {
  const logo =
    team.logos?.find((l) => (l.rel ?? []).includes("default"))?.href ?? team.logos?.[0]?.href ?? "";
  return {
    id: team.id ?? "",
    code: team.abbreviation ?? "",
    name: team.displayName ?? "",
    shortName: team.shortDisplayName ?? team.displayName ?? "",
    location: team.location ?? "",
    logo,
    color: team.color ? `#${team.color}` : "",
    altColor: team.alternateColor ? `#${team.alternateColor}` : "",
  };
}

/** One team, looked up by its code (KC) or numeric feed id. */
export async function getTeamProfile(sport: SportKey, teamId: string): Promise<TeamProfile | null> {
  const cfg = sportConfig(sport);
  const json = await getJsonAny<{ team?: EspnTeam }>(
    site(`${cfg.path}/teams/${encodeURIComponent(teamId)}`),
  );
  const team = json?.team;
  if (!team) return null;

  const items = team.record?.items ?? [];
  const total = items.find((i) => i.type === "total");
  const stat = (name: string) =>
    total?.stats?.find((s) => s.name === name)?.value ?? undefined;
  const streakValue = stat("streak");

  const next = team.nextEvent?.[0];
  return {
    ...identity(team),
    record: total?.summary ?? "",
    homeRecord: items.find((i) => i.type === "home")?.summary ?? "",
    awayRecord: items.find((i) => i.type === "road" || i.type === "away")?.summary ?? "",
    streak:
      streakValue == null || streakValue === 0
        ? ""
        : `${streakValue > 0 ? "W" : "L"}${Math.abs(streakValue)}`,
    standingSummary: team.standingSummary ?? "",
    pointsFor: stat("pointsFor") != null ? String(stat("pointsFor")) : "",
    pointsAgainst: stat("pointsAgainst") != null ? String(stat("pointsAgainst")) : "",
    nextGame: next?.id
      ? {
          id: next.id,
          name: next.name ?? "",
          shortName: next.shortName ?? "",
          date: next.date ?? "",
        }
      : null,
  };
}

export type RosterPlayer = {
  id: string;
  name: string;
  jersey: string;
  position: string;
  height: string;
  weight: string;
  age: string;
  experience: string;
  headshot: string;
  injury: string;
};

export type RosterGroup = { group: string; players: RosterPlayer[] };

type EspnAthlete = {
  id?: string;
  displayName?: string;
  jersey?: string;
  position?: { abbreviation?: string; displayName?: string };
  displayHeight?: string;
  displayWeight?: string;
  age?: number;
  experience?: { years?: number };
  headshot?: { href?: string };
  injuries?: Array<{ status?: string }>;
};

function toRosterPlayer(a: EspnAthlete): RosterPlayer {
  return {
    id: a.id ?? "",
    name: a.displayName ?? "",
    jersey: a.jersey ?? "",
    position: a.position?.abbreviation ?? "",
    height: a.displayHeight ?? "",
    weight: a.displayWeight ?? "",
    age: a.age != null ? String(a.age) : "",
    experience: a.experience?.years != null ? `${a.experience.years} yr` : "",
    headshot: a.headshot?.href ?? "",
    injury: a.injuries?.[0]?.status ?? "",
  };
}

/** The current roster, grouped the way the league groups it. */
export async function getTeamRoster(sport: SportKey, teamId: string): Promise<RosterGroup[]> {
  const cfg = sportConfig(sport);
  const json = await getJsonAny<{
    athletes?: Array<EspnAthlete | { position?: string; items?: EspnAthlete[] }>;
  }>(site(`${cfg.path}/teams/${encodeURIComponent(teamId)}/roster`));
  const list = json?.athletes ?? [];
  if (list.length === 0) return [];

  const grouped = list.filter(
    (x): x is { position?: string; items?: EspnAthlete[] } => Array.isArray((x as { items?: unknown }).items),
  );
  if (grouped.length > 0) {
    return grouped
      .map((g) => ({
        group: (g.position ?? "Players").replace(/^\w/, (c) => c.toUpperCase()),
        players: (g.items ?? []).map(toRosterPlayer).filter((p) => p.name),
      }))
      .filter((g) => g.players.length > 0);
  }

  const players = (list as EspnAthlete[]).map(toRosterPlayer).filter((p) => p.name);
  return players.length ? [{ group: "Roster", players }] : [];
}

export type TeamScheduleGame = {
  id: string;
  date: string;
  name: string;
  home: boolean;
  opponent: string;
  opponentCode: string;
  opponentLogo: string;
  result: string;
  score: string;
  status: "pre" | "in" | "post";
  competition: string;
};

/** The team's full season, played and upcoming. */
export async function getTeamSchedule(sport: SportKey, teamId: string, competition = "", season?: number): Promise<TeamScheduleGame[]> {
  const cfg = sportConfig(sport);
  const json = await getJsonAny<{
    team?: { id?: string };
    events?: Array<{
      id?: string;
      date?: string;
      name?: string;
      shortName?: string;
      competitions?: Array<{
        status?: { type?: { state?: string; shortDetail?: string } };
        competitors?: Array<{
          id?: string;
          homeAway?: string;
          winner?: boolean;
          score?: { displayValue?: string } | string;
          team?: { id?: string; abbreviation?: string; displayName?: string; logos?: Array<{ href?: string }> };
        }>;
      }>;
    }>;
  }>(site(`${cfg.path}/teams/${encodeURIComponent(teamId)}/schedule`, season ? `season=${season}` : ""));

  const selfId = json?.team?.id ?? "";
  return (json?.events ?? []).flatMap((e) => {
    const comp = e.competitions?.[0];
    const competitors = comp?.competitors ?? [];
    const me = competitors.find((c) => (c.team?.id ?? c.id) === selfId);
    const them = competitors.find((c) => (c.team?.id ?? c.id) !== selfId);
    if (!e.id || !them) return [];
    const scoreOf = (c: (typeof competitors)[number] | undefined) =>
      typeof c?.score === "string" ? c.score : (c?.score?.displayValue ?? "");
    const state = comp?.status?.type?.state ?? "pre";
    const status: "pre" | "in" | "post" = state === "post" ? "post" : state === "in" ? "in" : "pre";
    return [
      {
        id: e.id,
        date: e.date ?? "",
        name: e.shortName ?? e.name ?? "",
        home: me?.homeAway === "home",
        opponent: them.team?.displayName ?? "",
        opponentCode: them.team?.abbreviation ?? "",
        opponentLogo: them.team?.logos?.[0]?.href ?? "",
        result: status === "post" ? (me?.winner ? "W" : them.winner ? "L" : "T") : "",
        score: status === "pre" ? "" : `${scoreOf(me)}-${scoreOf(them)}`,
        status,
        competition: normalizeCompetition(sport, competition),
      },
    ];
  });
}

/** A past season's record, worked out from that season's games (regular season). */
export function seasonRecordFrom(games: TeamScheduleGame[]) {
  const done = games.filter((g) => g.status === "post");
  const count = (list: TeamScheduleGame[]) => {
    const w = list.filter((g) => g.result === "W").length, l = list.filter((g) => g.result === "L").length, t = list.filter((g) => g.result === "T").length;
    return t ? `${w}-${l}-${t}` : `${w}-${l}`;
  };
  let pf = 0, pa = 0;
  for (const g of done) {
    const [a, b] = g.score.split("-").map((n) => Number(n));
    if (Number.isFinite(a) && Number.isFinite(b)) { pf += a!; pa += b!; }
  }
  let streak = "";
  const last = done.at(-1)?.result;
  if (last && last !== "T") {
    let n = 0;
    for (let i = done.length - 1; i >= 0 && done[i]!.result === last; i -= 1) n += 1;
    streak = `${last}${n}`;
  }
  return {
    record: count(done),
    homeRecord: count(done.filter((g) => g.home)),
    awayRecord: count(done.filter((g) => !g.home)),
    streak,
    pointsFor: done.length ? String(pf) : "",
    pointsAgainst: done.length ? String(pa) : "",
  };
}

export type TeamNewsItem = { headline: string; description: string; link: string; published: string };

/** Recent stories about the team. */
export async function getTeamNews(sport: SportKey, teamId: string): Promise<TeamNewsItem[]> {
  const cfg = sportConfig(sport);
  const json = await getJsonAny<{
    articles?: Array<{
      headline?: string;
      description?: string;
      published?: string;
      links?: { web?: { href?: string } };
    }>;
  }>(site(`${cfg.path}/news`, `team=${encodeURIComponent(teamId)}&limit=12`));
  return (json?.articles ?? []).flatMap((a) =>
    a.headline
      ? [
          {
            headline: a.headline,
            description: a.description ?? "",
            link: a.links?.web?.href ?? "",
            published: a.published ?? "",
          },
        ]
      : [],
  );
}

export type TeamInjury = { player: string; position: string; status: string; detail: string; date: string; /** ESPN athlete id when the report links one. */ athleteId?: string };

/** The league injury report, narrowed to one team. */
export async function getTeamInjuries(sport: SportKey, teamId: string, teamCode: string): Promise<TeamInjury[]> {
  const cfg = sportConfig(sport);
  const json = await getJsonAny<{
    injuries?: Array<{
      id?: string;
      displayName?: string;
      injuries?: Array<{
        status?: string;
        shortComment?: string;
        longComment?: string;
        date?: string;
        athlete?: { id?: string; displayName?: string; position?: { abbreviation?: string }; links?: { href?: string }[]; headshot?: { href?: string } };
      }>;
    }>;
  }>(site(`${cfg.path}/injuries`));
  const { espnAthleteId } = await import("./injury-report");

  const team = (json?.injuries ?? []).find(
    (t) => t.id === teamId || (t.displayName ?? "").toUpperCase().includes(teamCode.toUpperCase()),
  );
  return (team?.injuries ?? []).flatMap((i) =>
    // "Active" rows are routine status notes, not an injury worth listing.
    i.athlete?.displayName && (i.status ?? "").toLowerCase() !== "active"
      ? [
          {
            player: i.athlete.displayName,
            position: i.athlete.position?.abbreviation ?? "",
            status: i.status ?? "",
            detail: i.shortComment ?? i.longComment ?? "",
            date: i.date ?? "",
            ...(espnAthleteId(i.athlete) ? { athleteId: espnAthleteId(i.athlete)! } : {}),
          },
        ]
      : [],
  );
}

export type StatCategory = {
  name: string;
  label: string;
  columns: string[];
  columnNames: string[];
  descriptions: string[];
};

export type StatRow = {
  id: string;
  name: string;
  detail: string;
  logo: string;
  teamCode: string;
  teamId?: string;
  values: Record<string, string[]>;
};

export type StatTable = {
  season: number;
  seasonLabel: string;
  isCurrentSeason: boolean;
  categories: StatCategory[];
  rows: StatRow[];
  page: number;
  pages: number;
};

type ByAthlete = {
  requestedSeason?: { year?: number; displayName?: string };
  currentSeason?: { year?: number };
  pagination?: { page?: number; pages?: number };
  categories?: Array<{ name?: string; displayName?: string; labels?: string[]; names?: string[]; descriptions?: string[] }>;
  athletes?: Array<{
    athlete?: {
      id?: string;
      displayName?: string;
      position?: { abbreviation?: string };
      teamShortName?: string;
      teamName?: string;
      teamId?: string;
      teamLogos?: Array<{ href?: string }>;
      headshot?: { href?: string };
      team?: { abbreviation?: string; logos?: Array<{ href?: string }> };
    };
    categories?: Array<{ name?: string; totals?: string[] }>;
  }>;
};

function mapCategories(json: { categories?: ByAthlete["categories"] }): StatCategory[] {
  return (json.categories ?? []).flatMap((c) =>
    c.name
      ? [
          {
            name: c.name,
            label: (c.displayName ?? c.name).replace(/^Own\s+/, ""),
            columns: c.labels ?? [],
            columnNames: c.names ?? [],
            descriptions: c.descriptions ?? [],
          },
        ]
      : [],
  );
}

function hasAnyNumbers(rows: StatRow[]) {
  return rows.some((r) =>
    Object.values(r.values).some((vals) => vals.some((v) => v && v !== "-" && v !== "0" && v !== "0.0")),
  );
}

function hasCompetitiveNumbers(table: StatTable) {
  const competitive = table.categories.filter((category) => category.name !== "general");
  return competitive.length === 0
    ? hasAnyNumbers(table.rows)
    : competitive.some((category) => table.rows.some((row) => hasMeaningfulValues(row.values[category.name])));
}

function hasMeaningfulValues(values: string[] | undefined) {
  return (values ?? []).some((value) => {
    const normalized = value.trim().toLowerCase();
    if (!normalized || normalized === "-" || normalized === "--" || normalized === "n/a") return false;
    const numeric = Number(normalized.replace(/,/g, "").replace(/%$/, ""));
    return Number.isFinite(numeric) ? numeric !== 0 : true;
  });
}

const CATEGORY_SORTS: Partial<Record<SportKey, Record<string, string>>> = {
  nfl: {
    general: "general.gamesPlayed:desc",
    passing: "passing.passingYards:desc",
    rushing: "rushing.rushingYards:desc",
    receiving: "receiving.receivingYards:desc",
    defensive: "defensive.totalTackles:desc",
    defensiveinterceptions: "defensiveInterceptions.interceptions:desc",
    scoring: "scoring.totalPoints:desc",
    returning: "returning.kickReturnYards:desc",
    kicking: "kicking.fieldGoalsMade:desc",
    punting: "punting.puntYards:desc",
  },
  ncaaf: {
    general: "general.gamesPlayed:desc",
    passing: "passing.passingYards:desc",
    rushing: "rushing.rushingYards:desc",
    receiving: "receiving.receivingYards:desc",
    defensive: "defensive.totalTackles:desc",
    defensiveinterceptions: "defensiveInterceptions.interceptions:desc",
    scoring: "scoring.totalPoints:desc",
    returning: "returning.kickReturnYards:desc",
    kicking: "kicking.fieldGoalsMade:desc",
    punting: "punting.puntYards:desc",
  },
  nba: {
    general: "general.gamesPlayed:desc",
    offensive: "offensive.avgPoints:desc",
    defensive: "defensive.avgSteals:desc",
  },
  mlb: {
    batting: "batting.homeRuns:desc",
    pitching: "pitching.ERA:asc",
    fielding: "fielding.putouts:desc",
  },
  nhl: {
    general: "general.gamesPlayed:desc",
    offensive: "offensive.points:desc",
    defensive: "defensive.saves:desc",
    penalties: "penalties.penaltyMinutes:desc",
  },
};

/* ------------------------------------------------ grouping the stat tabs */

/** Team tables arrive twice: the team's own line and what opponents did. */
const OPPONENT_PREFIX = "opp_";

type ColSpec = { from: string; stat: string; label: string };
type GroupSpec = { name: string; label: string; cols: ColSpec[] };

/** Kicking, punting and returning read as one Special Teams tab. */
const SPECIAL_TEAMS_COLS: ColSpec[] = [
  { from: "kicking", stat: "fieldGoalsMade", label: "FGM" },
  { from: "kicking", stat: "fieldGoalAttempts", label: "FGA" },
  { from: "kicking", stat: "fieldGoalPct", label: "FG%" },
  { from: "kicking", stat: "longFieldGoalMade", label: "FG LNG" },
  { from: "kicking", stat: "extraPointsMade", label: "XPM" },
  { from: "kicking", stat: "extraPointAttempts", label: "XPA" },
  { from: "punting", stat: "punts", label: "PUNTS" },
  { from: "punting", stat: "grossAvgPuntYards", label: "P AVG" },
  { from: "punting", stat: "netAvgPuntYards", label: "P NET" },
  { from: "punting", stat: "puntsInside20", label: "IN20" },
  { from: "punting", stat: "touchbacks", label: "TB" },
  { from: "returning", stat: "kickReturns", label: "KR" },
  { from: "returning", stat: "kickReturnYards", label: "KR YDS" },
  { from: "returning", stat: "yardsPerKickReturn", label: "KR AVG" },
  { from: "returning", stat: "kickReturnTouchdowns", label: "KR TD" },
  { from: "returning", stat: "puntReturns", label: "PR" },
  { from: "returning", stat: "puntReturnYards", label: "PR YDS" },
  { from: "returning", stat: "yardsPerPuntReturn", label: "PR AVG" },
  { from: "returning", stat: "puntReturnTouchdowns", label: "PR TD" },
];

/** Player defense: tackles and interceptions on one tab. */
const PLAYER_DEFENSE_COLS: ColSpec[] = [
  { from: "defensive", stat: "soloTackles", label: "SOLO" },
  { from: "defensive", stat: "assistTackles", label: "AST" },
  { from: "defensive", stat: "totalTackles", label: "TOT" },
  { from: "defensive", stat: "sacks", label: "SACK" },
  { from: "defensive", stat: "sackYards", label: "SCKYDS" },
  { from: "defensive", stat: "tacklesForLoss", label: "TFL" },
  { from: "defensive", stat: "passesDefended", label: "PD" },
  { from: "defensiveinterceptions", stat: "interceptions", label: "INT" },
  { from: "defensiveinterceptions", stat: "interceptionYards", label: "INT YDS" },
  { from: "defensiveinterceptions", stat: "interceptionTouchdowns", label: "INT TD" },
  { from: "general", stat: "fumblesForced", label: "FF" },
  { from: "general", stat: "fumblesRecovered", label: "FR" },
];

/** Team defense is what the opponent managed, plus the takeaways we forced. */
const TEAM_DEFENSE_COLS: ColSpec[] = [
  { from: `${OPPONENT_PREFIX}passing`, stat: "totalPointsPerGame", label: "PTS/G" },
  { from: `${OPPONENT_PREFIX}passing`, stat: "netYardsPerGame", label: "YDS/G" },
  { from: `${OPPONENT_PREFIX}passing`, stat: "passingYardsPerGame", label: "PYDS/G" },
  { from: `${OPPONENT_PREFIX}rushing`, stat: "rushingYardsPerGame", label: "RYDS/G" },
  { from: `${OPPONENT_PREFIX}passing`, stat: "passingTouchdowns", label: "PTD" },
  { from: `${OPPONENT_PREFIX}rushing`, stat: "rushingTouchdowns", label: "RTD" },
  { from: `${OPPONENT_PREFIX}passing`, stat: "sacks", label: "SACK" },
  { from: "defensiveinterceptions", stat: "interceptions", label: "INT" },
  { from: "general", stat: "fumblesRecovered", label: "FR" },
  { from: "miscellaneous", stat: "totalTakeaways", label: "TAKE" },
];

const FOOTBALL_SPORTS: SportKey[] = ["nfl", "ncaaf"];

function groupsFor(sport: SportKey, mode: "players" | "teams"): GroupSpec[] {
  if (!FOOTBALL_SPORTS.includes(sport)) return [];
  return mode === "players"
    ? [
        { name: "defensive", label: "Defense", cols: PLAYER_DEFENSE_COLS },
        { name: "special", label: "Special Teams", cols: SPECIAL_TEAMS_COLS },
      ]
    : [
        { name: "defensive", label: "Defense", cols: TEAM_DEFENSE_COLS },
        { name: "special", label: "Special Teams", cols: SPECIAL_TEAMS_COLS },
      ];
}

/**
 * Rebuilds the stat tabs the way people read a box score: interceptions live
 * with the rest of defense, kicking/punting/returning become Special Teams,
 * and the throwaway scoring tab goes away.
 */
function shapeStatTable(table: StatTable, sport: SportKey, mode: "players" | "teams"): StatTable {
  const groups = groupsFor(sport, mode);
  const byName = new Map(table.categories.map((c) => [c.name, c]));

  const built: StatCategory[] = [];
  const addedValues = table.rows.map(() => ({}) as Record<string, string[]>);

  for (const group of groups) {
    const cols = group.cols.filter((c) => byName.get(c.from)?.columnNames.includes(c.stat));
    if (!cols.length) continue;
    built.push({
      name: group.name,
      label: group.label,
      columns: cols.map((c) => c.label),
      columnNames: cols.map((c) => `${c.from}.${c.stat}`),
      descriptions: [],
    });
    table.rows.forEach((row, i) => {
      const values = cols.map((c) => {
        const index = byName.get(c.from)!.columnNames.indexOf(c.stat);
        return (row.values[c.from] ?? [])[index] ?? "-";
      });
      if (hasMeaningfulValues(values)) addedValues[i]![group.name] = values;
    });
  }

  const usedSources = new Set(groups.flatMap((g) => g.cols.map((c) => c.from)));
  const dropped = new Set<string>([...usedSources, "scoring"]);
  // "general" is the games-played anchor the per-game toggle needs.
  dropped.delete("general");
  for (const group of groups) dropped.add(group.name);

  const kept = table.categories.filter((c) => !dropped.has(c.name) && !c.name.startsWith(OPPONENT_PREFIX));

  return {
    ...table,
    categories: [...kept, ...built],
    rows: table.rows.map((row, i) => {
      const values: Record<string, string[]> = {};
      for (const c of kept) if (row.values[c.name]) values[c.name] = row.values[c.name]!;
      Object.assign(values, addedValues[i]);
      return { ...row, values };
    }),
  };
}

async function fetchAthleteStats(
  sport: SportKey,
  query: string,
): Promise<StatTable | null> {
  const cfg = sportConfig(sport);
  let json: ByAthlete | null = null;
  for (const url of common(`${cfg.path}/statistics/byathlete`, query)) {
    const candidate = await getJson<ByAthlete>(url);
    if (candidate && (candidate.athletes?.length ?? 0) > 0) { json = candidate; break; }
    if (candidate) console.error("[stats] empty athlete board", url, Object.keys(candidate as object).join(","));
    json = json ?? candidate;
  }
  if (!json) return null;
  const rows: StatRow[] = (json.athletes ?? []).flatMap((a) => {
    const name = a.athlete?.displayName;
    if (!name) return [];
    const values: Record<string, string[]> = {};
    for (const c of a.categories ?? []) if (c.name) values[c.name] = c.totals ?? [];
    return [
      {
        id: a.athlete?.id ?? name,
        name,
        detail: a.athlete?.position?.abbreviation ?? "",
        logo: a.athlete?.team?.logos?.[0]?.href ?? a.athlete?.teamLogos?.[0]?.href ?? a.athlete?.headshot?.href ?? "",
        teamCode: a.athlete?.team?.abbreviation ?? a.athlete?.teamShortName ?? "",
        teamId: a.athlete?.teamId ?? "",
        values,
      },
    ];
  });
  return {
    season: json.requestedSeason?.year ?? new Date().getFullYear(),
    seasonLabel: json.requestedSeason?.displayName ?? "",
    isCurrentSeason: (json.requestedSeason?.year ?? 0) === (json.currentSeason?.year ?? 0),
    categories: mapCategories(json),
    rows,
    page: json.pagination?.page ?? 1,
    pages: json.pagination?.pages ?? 1,
  };
}

/**
 * Player statistics, either league-wide or for one team.
 *
 * When the requested season has not produced any numbers yet, the previous
 * season is returned instead — so a player who just changed teams still shows
 * last year's line under his new team.
 */
export async function getPlayerStats(opts: {
  sport: SportKey;
  teamId?: string;
  season?: number;
  page?: number;
  limit?: number;
  sort?: string;
  playerId?: string;
}): Promise<StatTable> {
  const empty: StatTable = {
    season: opts.season ?? new Date().getFullYear(),
    seasonLabel: "",
    isCurrentSeason: true,
    categories: [],
    rows: [],
    page: 1,
    pages: 1,
  };

  const build = (season?: number, sort?: string) => {
    // ESPN currently ignores its team filter on this endpoint. Team pages use
    // the athlete's teamId below and request a wider category pool instead.
    const parts = [`limit=${opts.teamId ? 500 : (opts.limit ?? 50)}`, `page=${opts.teamId ? 1 : (opts.page ?? 1)}`];
    if (season) parts.push(`season=${season}`, "seasontype=2");
    if (sort) parts.push(`sort=${encodeURIComponent(sort)}`);
    return parts.join("&");
  };

  const first = await fetchAthleteStats(opts.sport, build(opts.season, opts.sort));
  if (!first) return empty;
  let base = first;
  // Preseason: the current year has no production yet, so fall back a season.
  if (!opts.season && first.rows.length > 0 && !hasCompetitiveNumbers(first)) {
    const prior = await fetchAthleteStats(opts.sport, build(first.season - 1, opts.sort));
    if (prior && hasCompetitiveNumbers(prior)) base = prior;
  }

  // "Take me to this player's spot": page through the board until he appears.
  if (opts.playerId && !opts.teamId && !base.rows.some((r) => r.id === opts.playerId)) {
    for (let page = 2; page <= Math.min(base.pages, 12); page++) {
      const next = await fetchAthleteStats(opts.sport, build(base.season, opts.sort).replace(/page=\d+/, `page=${page}`));
      if (!next || next.rows.length === 0) break;
      if (next.rows.some((r) => r.id === opts.playerId)) {
        base = { ...next, season: base.season, seasonLabel: base.seasonLabel, isCurrentSeason: base.isCurrentSeason };
        break;
      }
    }
  }

  const sorts = CATEGORY_SORTS[opts.sport] ?? {};
  const categoryTables = await Promise.all(
    base.categories.map(async (category) => {
      const sort = sorts[category.name];
      if (!sort || sort === opts.sort) return base;
      return (await fetchAthleteStats(opts.sport, build(base.season, sort))) ?? base;
    }),
  );

  const merged = new Map<string, StatRow & { teamId?: string }>();
  base.categories.forEach((category, index) => {
    const table = categoryTables[index] ?? base;
    for (const row of table.rows as Array<StatRow & { teamId?: string }>) {
      if (opts.teamId && row.teamId !== opts.teamId) continue;
      const values = row.values[category.name];
      if (!values || !hasMeaningfulValues(values)) continue;
      const current = merged.get(row.id);
      if (current) current.values[category.name] = values;
      else merged.set(row.id, { ...row, values: { [category.name]: values } });
    }
  });

  // College offense is blank in this feed; fall back to the leaders board.
  if (opts.sport === "ncaaf" && !opts.teamId) {
    const hasOffense = [...merged.values()].some((r) => r.values["passing"] || r.values["receiving"] || r.values["rushing"]);
    if (!hasOffense) {
      const { getCollegeLeaderTable } = await import("./college-leaders.server");
      const leaders = await getCollegeLeaderTable(base.season);
      if (leaders) return leaders;
    }
  }

  return shapeStatTable(
    {
      ...base,
      rows: [...merged.values()],
      page: opts.teamId ? 1 : base.page,
      pages: opts.teamId ? 1 : Math.max(...categoryTables.map((table) => table.pages), 1),
    },
    opts.sport,
    "players",
  );
}

/** Team statistics for the whole league, sortable on the client. */
export async function getLeagueTeamStats(sport: SportKey, season?: number): Promise<StatTable> {
  const cfg = sportConfig(sport);
  const query = [`limit=50`, season ? `season=${season}&seasontype=2` : ""].filter(Boolean).join("&");
  const json = await getJsonAny<{
    requestedSeason?: { year?: number; displayName?: string };
    currentSeason?: { year?: number };
    categories?: ByAthlete["categories"];
    teams?: Array<{
      team?: { id?: string; abbreviation?: string; displayName?: string; logos?: Array<{ href?: string }> };
      categories?: Array<{ name?: string; totals?: string[] }>;
    }>;
  }>(common(`${cfg.path}/statistics/byteam`, query));

  if (!json) {
    return {
      season: season ?? new Date().getFullYear(),
      seasonLabel: "",
      isCurrentSeason: true,
      categories: [],
      rows: [],
      page: 1,
      pages: 1,
    };
  }

  const rows: StatRow[] = (json.teams ?? []).flatMap((t) => {
    const name = t.team?.displayName;
    if (!name) return [];
    const values: Record<string, string[]> = {};
    for (const c of (t.categories ?? []) as Array<{ name?: string; displayName?: string; splitId?: string; totals?: string[] }>) {
      if (!c.name) continue;
      // Each group arrives twice: the team's own numbers and what they gave up.
      const opponent = c.splitId === "900" || /^opponent/i.test(c.displayName ?? "");
      values[opponent ? `${OPPONENT_PREFIX}${c.name}` : c.name] = c.totals ?? [];
    }
    return [
      {
        id: t.team?.id ?? name,
        name,
        detail: "",
        logo: t.team?.logos?.[0]?.href ?? "",
        teamCode: t.team?.abbreviation ?? "",
        values,
      },
    ];
  });

  const categories = mapCategories(json);
  const opponentCategories = categories.map((c) => ({ ...c, name: `${OPPONENT_PREFIX}${c.name}` }));

  return shapeStatTable(
    {
      season: json.requestedSeason?.year ?? season ?? new Date().getFullYear(),
      seasonLabel: json.requestedSeason?.displayName ?? "",
      isCurrentSeason: (json.requestedSeason?.year ?? 0) === (json.currentSeason?.year ?? 0),
      categories: [...categories, ...opponentCategories],
      rows,
      page: 1,
      pages: 1,
    },
    sport,
    "teams",
  );
}
