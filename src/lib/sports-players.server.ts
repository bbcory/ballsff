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

export type PlayerStatLine = {
  labels: string[];
  values: string[];
  title: string;
  /** "2026" / "2026-27": which season these numbers are for. */
  seasonLabel: string;
  /** Career totals on the same columns, when ESPN sends them. */
  career: string[] | null;
};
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
  /** A pro's college seasons, when the college record under the same athlete number is his (college-link.ts). */
  college: PlayerCareer | null;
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


function toProfile(a: RawAthlete): PlayerProfile {
  const team = a.team;
  const logo = team?.logos?.find((l) => (l.rel ?? []).includes("default"))?.href ?? team?.logos?.[0]?.href ?? "";
  const injury = a.injuries?.[0]?.status ?? "";
  return {
    id: a.id ?? "",
    name: a.displayName ?? "",
    firstName: a.firstName ?? "",
    jersey: a.jersey ?? "",
    position: a.position?.abbreviation ?? a.position?.displayName ?? "",
    headshot: a.headshot?.href ?? "",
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
/** Just the jersey number (one small ESPN read) — used so every card shows his number. */
/** The player's full display name from ESPN ("Shai Gilgeous-Alexander"), or "". */
export async function athleteFullName(sport: SportKey, playerId: string): Promise<string> {
  const base = await espnJsonAny<{ athlete?: RawAthlete }>(athleteUrls(sport, playerId)).catch(() => null);
  const n = (base?.athlete as { displayName?: string; fullName?: string } | undefined);
  return (n?.displayName ?? n?.fullName ?? "").trim();
}

export async function athleteJersey(sport: SportKey, playerId: string): Promise<string> {
  const base = await espnJsonAny<{ athlete?: RawAthlete }>(athleteUrls(sport, playerId)).catch(() => null);
  const j = (base?.athlete as { jersey?: string } | undefined)?.jersey;
  return typeof j === "string" ? j.replace(/[^0-9]/g, "").slice(0, 2) : "";
}

export async function getPlayerPage(sport: SportKey, playerId: string): Promise<PlayerPage | null> {
  const base = await espnJsonAny<{ athlete?: RawAthlete }>(athleteUrls(sport, playerId));
  const athlete = base?.athlete;
  if (!athlete?.displayName) return null;

  const [overview, log, careerFeed, college] = await Promise.all([
    espnJsonAny<Overview>(athleteUrls(sport, playerId, "/overview")).catch(() => null),
    espnJsonAny<GameLogFeed>(athleteUrls(sport, playerId, "/gamelog")).catch(() => null),
    espnJsonAny<CareerFeed>(athleteUrls(sport, playerId, "/stats")).catch(() => null),
    collegeCareer(sport, playerId, athlete.displayName).catch(() => null),
  ]);

  // ESPN sends this season's line and a career line; pick each by name instead of trusting
  // the order (the header used to read "Career stats" over this season's numbers).
  const splits = overview?.statistics?.splits ?? [];
  const careerSplit = splits.find((s) => /career/i.test(s.displayName ?? ""));
  const split = splits.find((s) => s !== careerSplit && s.stats) ?? splits[0];
  const seasonLabel = currentSeasonLabel(sport);
  const season: PlayerStatLine | null =
    split?.stats && (overview?.statistics?.labels ?? []).length > 0
      ? {
          title: `${seasonLabel} season`,
          labels: overview?.statistics?.labels ?? [],
          values: split.stats,
          seasonLabel,
          career: careerSplit?.stats && careerSplit !== split ? careerSplit.stats : null,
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
  const career = careerFromFeed(careerFeed);

  return {
    profile: toProfile(athlete),
    season,
    gameLog: { labels: log?.labels ?? [], rows },
    news,
    nextGame: next?.id
      ? { id: next.id, name: next.shortName ?? next.name ?? "", date: next.date ?? "" }
      : null,
    accolades,
    career,
    college,
  };
}

function careerFromFeed(careerFeed: CareerFeed | null): PlayerCareer | null {
  const careerCategory = careerFeed?.categories?.find((category) => category.name === "averages") ?? careerFeed?.categories?.[0];
  const careerRows = (careerCategory?.statistics ?? []).flatMap((row) =>
    row.season?.displayName && row.stats
      ? [{ season: row.season.displayName, team: careerTeamCode(careerFeed?.teams ?? {}, row), values: row.stats }]
      : [],
  );
  return careerRows.length > 0 && (careerCategory?.labels?.length ?? 0) > 0
    ? { title: careerCategory?.displayName ?? "Career statistics", labels: careerCategory?.labels ?? [], rows: careerRows }
    : null;
}

/**
 * A pro's college seasons: the same athlete number asked under the sport's college league.
 * The college record must carry the same name (punctuation ignored), so a number that means
 * someone else there is never shown as his. Two small reads, only for pro sports with a college league.
 */
async function collegeCareer(sport: SportKey, playerId: string, proName: string): Promise<PlayerCareer | null> {
  const { collegeOf } = await import("./college-link");
  const college = collegeOf(sport);
  if (!college) return null;
  const { sameName } = await import("./name-search");
  const [base, feed] = await Promise.all([
    espnJsonAny<{ athlete?: RawAthlete }>(athleteUrls(college, playerId)).catch(() => null),
    espnJsonAny<CareerFeed>(athleteUrls(college, playerId, "/stats")).catch(() => null),
  ]);
  const name = base?.athlete?.displayName ?? "";
  if (!name || !sameName(name, proName)) return null;
  const career = careerFromFeed(feed);
  return career ? { ...career, title: `College: ${career.title}` } : null;
}

/** The season in progress, as fans say it: football and baseball by year, winter sports "2026-27". */
export function currentSeasonLabel(sport: string, now = new Date()): string {
  const y = now.getUTCFullYear();
  const m = now.getUTCMonth() + 1;
  if (sport === "nfl" || sport === "ncaaf") return String(m <= 2 ? y - 1 : y);
  if (sport === "mlb" || sport === "wnba" || sport === "ncaabsb") return String(y);
  // Basketball, hockey, soccer: the season starts in late summer / fall.
  const start = m >= 8 ? y : y - 1;
  return `${start}-${String((start + 1) % 100).padStart(2, "0")}`;
}

