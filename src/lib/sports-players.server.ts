/**
 * Player profiles for the public Scores area.
 *
 * Same shape as team profiles: bio, season line, game log, upcoming game and
 * recent stories, read straight from the public sports feeds for every sport
 * we cover. Nothing is stored; the client caches the result.
 */
import { sportConfig, type SportKey } from "./sports-config";
import { espnJsonAny } from "./espn-http.server";
import type { PlayerAccolade } from "./player-honors";
import { careerTeamCode } from "./player-season-identity";

function athleteUrls(sport: SportKey, playerId: string, suffix = "") {
  const cfg = sportConfig(sport);
  const path = `sports/${cfg.path}/athletes/${encodeURIComponent(playerId)}${suffix}`;
  return [
    `https://site.web.api.espn.com/apis/common/v3/${path}`,
    `https://site.api.espn.com/apis/common/v3/${path}`,
  ];
}

export type PlayerProfile = {
  id: string;
  name: string;
  firstName: string;
  jersey: string;
  position: string;
  headshot: string;
  height: string;
  weight: string;
  age: string;
  experience: string;
  college: string;
  birthPlace: string;
  draft: string;
  status: string;
  team: { id: string; code: string; name: string; logo: string; color: string } | null;
};

export type PlayerStatLine = { labels: string[]; values: string[]; title: string };
export type PlayerCareerRow = { season: string; team: string; values: string[] };
export type PlayerCareer = { title: string; labels: string[]; rows: PlayerCareerRow[] };

export type PlayerGameRow = {
  gameId: string;
  date: string;
  week: string;
  homeAway: string;
  opponent: string;
  opponentLogo: string;
  result: string;
  score: string;
  values: string[];
};

export type PlayerGameLog = { labels: string[]; rows: PlayerGameRow[] };

export type PlayerNewsRow = { headline: string; description: string; link: string; published: string };

export type PlayerNextGame = { id: string; name: string; date: string } | null;

export type PlayerPage = {
  profile: PlayerProfile;
  season: PlayerStatLine | null;
  gameLog: PlayerGameLog;
  news: PlayerNewsRow[];
  nextGame: PlayerNextGame;
  accolades: PlayerAccolade[];
  career: PlayerCareer | null;
};

type RawAthlete = {
  id?: string;
  displayName?: string;
  firstName?: string;
  jersey?: string;
  position?: { abbreviation?: string; displayName?: string };
  headshot?: { href?: string };
  displayHeight?: string;
  displayWeight?: string;
  age?: number;
  displayExperience?: string;
  college?: { name?: string };
  displayBirthPlace?: string;
  displayDraft?: { text?: string };
  status?: { name?: string; type?: string };
  injuries?: Array<{ status?: string }>;
  team?: {
    id?: string;
    abbreviation?: string;
    displayName?: string;
    color?: string;
    logos?: Array<{ href?: string; rel?: string[] }>;
  };
};


function getHistoricalTeam(sport: string, teamId: string, code: string, season: string) {
  const year = parseInt(season.match(/\d{4}/)?.[0] ?? "0");
  let res = code;
  if (sport === "nba") {
    if (teamId === "25") res = year < 2008 ? "SEA" : "OKC";
    else if (teamId === "17") res = year < 2012 ? "NJN" : "BKN";
    else if (teamId === "3") res = year < 2002 ? "CHH" : year < 2013 ? "NOH" : "NOP";
    else if (teamId === "29") res = year < 2001 ? "VAN" : "MEM";
  } else if (sport === "nfl") {
    if (teamId === "10") res = year < 1997 ? "HOU" : "TEN";
    else if (teamId === "11") res = year < 1984 ? "BAL" : "IND";
    else if (teamId === "14") res = year < 1995 ? "RAM" : year <= 2015 ? "STL" : "LAR";
    else if (teamId === "24") res = year < 2017 ? "SDG" : "LAC";
  } else if (sport === "mlb") {
    if (teamId === "20") res = year < 2005 ? "MON" : "WSH";
  }
  return res || code;
}

function toProfile(a: RawAthlete, sport: SportKey): PlayerProfile {
  const team = a.team;
  const logo = team?.logos?.find((l) => (l.rel ?? []).includes("default"))?.href ?? team?.logos?.[0]?.href ?? "";
  const injury = a.injuries?.[0]?.status ?? "";
  return {
    id: a.id ?? "",
    name: a.displayName ?? "",
    firstName: a.firstName ?? "",
    jersey: a.jersey ?? "",
    position: a.position?.abbreviation ?? a.position?.displayName ?? "",
    headshot: a.headshot?.href || (a.id ? `https://a.espncdn.com/i/headshots/${sport.replace("ncaaf", "college-football")}/players/full/${a.id}.png` : ""),
    height: a.displayHeight ?? "",
    weight: a.displayWeight ?? "",
    age: a.age != null ? String(a.age) : "",
    experience: a.displayExperience ?? "",
    college: a.college?.name ?? "",
    birthPlace: a.displayBirthPlace ?? "",
    draft: a.displayDraft?.text ?? "",
    status: injury || (a.status?.name && a.status.name.toLowerCase() !== "active" ? a.status.name : ""),
    team: team?.id
      ? {
          id: team.id,
          code: team.abbreviation ?? "",
          name: team.displayName ?? "",
          logo,
          color: team.color ? `#${team.color}` : "",
        }
      : null,
  };
}

type Overview = {
  statistics?: { displayName?: string; labels?: string[]; splits?: Array<{ displayName?: string; stats?: string[] }> };
  news?: Array<{
    headline?: string;
    description?: string;
    published?: string;
    lastModified?: string;
    links?: { web?: { href?: string } };
  }>;
  nextGame?: { league?: { events?: Array<{ id?: string; shortName?: string; name?: string; date?: string }> } };
  awards?: Array<{ id?: string; name?: string; displayCount?: string; seasons?: Array<string | number> }>;
};

type CareerFeed = {
  teams?: Record<string, { id?: string; abbreviation?: string }>;
  categories?: Array<{
    name?: string;
    displayName?: string;
    labels?: string[];
    statistics?: Array<{ teamId?: string; teamSlug?: string; season?: { year?: number; displayName?: string }; stats?: string[] }>;
  }>;
};

type GameLogFeed = {
  labels?: string[];
  events?: Record<
    string,
    {
      id?: string;
      week?: number;
      atVs?: string;
      gameDate?: string;
      score?: string;
      gameResult?: string;
      opponent?: { abbreviation?: string; displayName?: string; logo?: string; logos?: Array<{ href?: string }> };
    }
  >;
  seasonTypes?: Array<{
    displayName?: string;
    categories?: Array<{ events?: Array<{ eventId?: string; stats?: string[] }> }>;
  }>;
};

/** Everything the player screen shows, for any sport we cover. */
export async function getPlayerPage(sport: SportKey, playerId: string): Promise<PlayerPage | null> {
  const base = await espnJsonAny<{ athlete?: RawAthlete }>(athleteUrls(sport, playerId));
  const athlete = base?.athlete;
  if (!athlete?.displayName) return null;

  const [overview, log, careerFeed] = await Promise.all([
    espnJsonAny<Overview>(athleteUrls(sport, playerId, "/overview")).catch(() => null),
    espnJsonAny<GameLogFeed>(athleteUrls(sport, playerId, "/gamelog")).catch(() => null),
    espnJsonAny<CareerFeed>(athleteUrls(sport, playerId, "/stats")).catch(() => null),
  ]);

  const split = overview?.statistics?.splits?.[0];
  const season: PlayerStatLine | null =
    split?.stats && (overview?.statistics?.labels ?? []).length > 0
      ? {
          title: overview?.statistics?.displayName ?? "This season",
          labels: overview?.statistics?.labels ?? [],
          values: split.stats,
        }
      : null;

  const statsByEvent = new Map<string, string[]>();
  for (const type of log?.seasonTypes ?? []) {
    for (const category of type.categories ?? []) {
      for (const event of category.events ?? []) {
        if (event.eventId && event.stats) statsByEvent.set(event.eventId, event.stats);
      }
    }
  }

  const rows: PlayerGameRow[] = Object.values(log?.events ?? {})
    .flatMap((e) => {
      if (!e.id) return [];
      return [
        {
          gameId: e.id,
          date: e.gameDate ?? "",
          week: e.week != null ? `Wk ${e.week}` : "",
          homeAway: e.atVs ?? "",
          opponent: e.opponent?.abbreviation ?? e.opponent?.displayName ?? "",
          opponentLogo: e.opponent?.logo ?? e.opponent?.logos?.[0]?.href ?? "",
          result: e.gameResult ?? "",
          score: e.score ?? "",
          values: statsByEvent.get(e.id) ?? [],
        },
      ];
    })
    .sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""))
    .slice(0, 20);

  const needle = athlete.displayName.toLowerCase();
  const lastName = needle.split(" ").slice(-1)[0] ?? needle;
  const news: PlayerNewsRow[] = (overview?.news ?? [])
    .flatMap((n) =>
      n.headline
        ? [
            {
              headline: n.headline,
              description: n.description ?? "",
              link: n.links?.web?.href ?? "",
              published: n.published ?? n.lastModified ?? "",
            },
          ]
        : [],
    )
    .sort((a, b) => {
      const mentions = (row: PlayerNewsRow) =>
        `${row.headline} ${row.description}`.toLowerCase().includes(lastName) ? 0 : 1;
      return mentions(a) - mentions(b) || b.published.localeCompare(a.published);
    })
    .slice(0, 10);

  const next = overview?.nextGame?.league?.events?.[0];
  const accolades: PlayerAccolade[] = (overview?.awards ?? []).flatMap((award) =>
    award.name
      ? [{ id: award.id ?? award.name, name: award.name, count: award.displayCount ?? "", seasons: (award.seasons ?? []).map(String) }]
      : [],
  );
  const careerCategory = careerFeed?.categories?.find((category) => category.name === "averages") ?? careerFeed?.categories?.[0];
  const careerRows = (careerCategory?.statistics ?? []).flatMap((row) =>
    row.season?.displayName && row.stats
      ? [{ season: row.season.displayName, team: careerTeamCode(careerFeed?.teams ?? {}, row), values: row.stats }]
      : [],
  );
  const career: PlayerCareer | null = careerRows.length > 0 && (careerCategory?.labels?.length ?? 0) > 0
    ? { title: careerCategory?.displayName ?? "Career statistics", labels: careerCategory?.labels ?? [], rows: careerRows }
    : null;

  return {
    profile: toProfile(athlete, sport),
    season,
    gameLog: { labels: log?.labels ?? [], rows },
    news,
    nextGame: next?.id
      ? { id: next.id, name: next.shortName ?? next.name ?? "", date: next.date ?? "" }
      : null,
    accolades,
    career,
  };
}
