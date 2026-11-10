/**
 * Faster-than-ESPN live sources.
 *
 * Each league that publishes its own public live feed gets an adapter here.
 * Those feeds are the ones the league's own app reads, so they land a handful
 * of seconds after the broadcast instead of the 15-25 seconds the general
 * sports feed takes. Everything is normalised into the exact shapes the score
 * collector already stores, and any failure simply returns null so the caller
 * falls back to the existing feed.
 */

import type { NbaAction, NbaBoxTeam } from "./nba-feed";
import type { NhlFeed } from "./nhl-feed";
import type { SportKey } from "./sports-config";

export interface FastGame {
  feedId: string;
  homeCode: string;
  awayCode: string;
  homeName: string;
  awayName: string;
  homeScore: number;
  awayScore: number;
  status: "pre" | "in" | "post";
  statusDetail: string;
  period: number;
  periodLabel: string;
  clock: string;
}

export interface FastPlay {
  sequence: number;
  period: number;
  periodLabel: string;
  clock: string;
  team: string;
  playType: string;
  text: string;
  isScoring: boolean;
  isTurnover: boolean;
  homeScore: number;
  awayScore: number;
  athleteId: string | null;
  athleteName: string | null;
  athleteRole: string | null;
}

/** Leagues with a faster first-party score feed. */
export function hasFastScores(sport: SportKey) {
  return sport === "mlb" || sport === "nhl" || sport === "nba";
}

/**
 * Leagues whose first-party feed also carries the play feed. NBA plays come
 * from the league's liveData feed and are rewritten into the general feed's
 * shape by nba-feed.ts (see fetchNbaFeed); NHL plays from the league's
 * gamecenter feed, written into sentences by nhl-feed.ts (see fetchNhlFeed).
 */
export function hasFastPlays(sport: SportKey) {
  return sport === "mlb" || sport === "nba" || sport === "nhl";
}

/** Per-host brake: after a 429/5xx the host is held to one call every 3 s for a minute. */
const hostCooldown = new Map<string, number>();
const hostLast = new Map<string, number>();
export function hostBraked(url: string) {
  const host = new URL(url).host;
  return (hostCooldown.get(host) ?? 0) > Date.now();
}

async function getJson<T>(url: string, timeoutMs = 6_000): Promise<T | null> {
  const host = new URL(url).host;
  const now = Date.now();
  if ((hostCooldown.get(host) ?? 0) > now && now - (hostLast.get(host) ?? 0) < 3_000) return null;
  hostLast.set(host, now);
  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(timeoutMs),
      headers: {
        accept: "application/json",
        "user-agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/124 Safari/537.36",
      },
    });
    if (res.status === 429 || res.status >= 500) hostCooldown.set(host, Date.now() + 60_000);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()) as T;
  } catch (err) {
    console.error("[fast-live] failed", url, err instanceof Error ? err.message : err);
    return null;
  }
}

/* ------------------------------------------------------------------- mlb */

interface MlbGame {
  gamePk?: number;
  status?: { abstractGameState?: string; detailedState?: string };
  teams?: {
    home?: { score?: number; team?: { abbreviation?: string; teamName?: string } };
    away?: { score?: number; team?: { abbreviation?: string; teamName?: string } };
  };
  linescore?: {
    currentInning?: number;
    currentInningOrdinal?: string;
    inningState?: string;
    outs?: number;
  };
}

function mlbGames(json: { dates?: Array<{ games?: MlbGame[] }> }): FastGame[] {
  const out: FastGame[] = [];
  for (const day of json.dates ?? []) {
    for (const g of day.games ?? []) {
      if (!g.gamePk) continue;
      const abstract = g.status?.abstractGameState ?? "";
      const status = abstract === "Live" ? "in" : abstract === "Final" ? "post" : "pre";
      const ls = g.linescore;
      const half = (ls?.inningState ?? "").slice(0, 3);
      const label = ls?.currentInningOrdinal ? `${half} ${ls.currentInningOrdinal}` : "";
      out.push({
        feedId: String(g.gamePk),
        homeCode: g.teams?.home?.team?.abbreviation ?? "",
        awayCode: g.teams?.away?.team?.abbreviation ?? "",
        homeName: g.teams?.home?.team?.teamName ?? "",
        awayName: g.teams?.away?.team?.teamName ?? "",
        homeScore: g.teams?.home?.score ?? 0,
        awayScore: g.teams?.away?.score ?? 0,
        status,
        statusDetail: status === "in" ? label || "In Progress" : (g.status?.detailedState ?? ""),
        period: ls?.currentInning ?? 0,
        periodLabel: status === "in" ? label : "",
        clock: "",
      });
    }
  }
  return out;
}

const MLB_SCORING = /(homer|home run|singles|doubles|triples|scores|grand slam|sacrifice fly)/i;

interface MlbPlay {
  result?: { event?: string; description?: string; awayScore?: number; homeScore?: number };
  about?: { atBatIndex?: number; halfInning?: string; inning?: number; isScoringPlay?: boolean; isComplete?: boolean };
  matchup?: { batter?: { id?: number; fullName?: string }; pitcher?: { id?: number; fullName?: string } };
  count?: { balls?: number; strikes?: number; outs?: number };
  playEvents?: Array<{
    isPitch?: boolean;
    details?: { description?: string; type?: { description?: string } };
    count?: { balls?: number; strikes?: number; outs?: number };
    pitchData?: { startSpeed?: number };
    hitData?: { launchSpeed?: number; totalDistance?: number };
    pitchNumber?: number;
  }>;
}

function mlbPlays(json: { allPlays?: MlbPlay[] }, homeCode: string, awayCode: string): FastPlay[] {
  // Running pitch count per pitcher, so each card can show how deep he is.
  const pitcherTotals = new Map<number, number>();
  return (json.allPlays ?? []).flatMap((p) => {
    const index = p.about?.atBatIndex;
    if (index == null) return [];
    const pitcherId = p.matchup?.pitcher?.id;
    const atBatPitches = (p.playEvents ?? []).filter((event) => event.isPitch).length;
    const pitcherTotal = pitcherId ? (pitcherTotals.get(pitcherId) ?? 0) + atBatPitches : 0;
    if (pitcherId) pitcherTotals.set(pitcherId, pitcherTotal);
    const pitcherTag = pitcherId && p.matchup?.pitcher?.fullName
      ? `Pitcher: ${p.matchup.pitcher.fullName} (${pitcherTotal} pitches)`
      : "";
    const latestPitch = [...(p.playEvents ?? [])].reverse().find((event) => event.isPitch && event.details?.description);
    const resultText = p.about?.isComplete ? p.result?.description?.trim() ?? "" : "";
    const pitchText = latestPitch?.details?.description?.trim() ?? "";
    const count = latestPitch?.count ?? p.count;
    const pitchBits = [
      latestPitch?.details?.type?.description ?? "",
      latestPitch?.pitchData?.startSpeed ? `${Math.round(latestPitch.pitchData.startSpeed * 10) / 10} mph` : "",
      count ? `${count.balls ?? 0}-${count.strikes ?? 0} count` : "",
    ].filter(Boolean);
    // Keep one stable card per plate appearance. While it is still underway,
    // that card changes on every pitch; once complete it becomes the at-bat result.
    const pitchTrail = (p.playEvents ?? [])
      .filter((event) => event.isPitch && event.details?.description)
      .map((event) => {
        const speed = event.pitchData?.startSpeed ? ` ${Math.round(event.pitchData.startSpeed)} mph` : "";
        return `${event.pitchNumber ?? ""} ${event.details?.description ?? ""}${speed}`.trim();
      })
      .join(" · ");
    const activePitch = [pitchText, ...pitchBits].filter(Boolean).join(" · ");
    // Batted-ball numbers straight from the league feed, for objective tags.
    const hit = resultText ? [...(p.playEvents ?? [])].reverse().find((event) => event.hitData?.launchSpeed)?.hitData : undefined;
    const battedTag = hit?.launchSpeed
      ? `Batted: ${Math.round(hit.launchSpeed * 10) / 10} mph${hit.totalDistance ? ` · ${Math.round(hit.totalDistance)} ft` : ""}`
      : "";
    const text = [resultText || activePitch, pitchTrail ? `Pitches: ${pitchTrail}` : "", pitcherTag, battedTag]
      .filter(Boolean)
      .join(" — ");
    if (!resultText && !activePitch && !pitchTrail) return [];
    const top = (p.about?.halfInning ?? "") === "top";
    const inning = p.about?.inning ?? 0;
    const playType = resultText
      ? p.result?.event ?? "At bat"
      : latestPitch
        ? latestPitch.details?.description ?? "Pitch"
        : "At bat";
    return [
      {
        sequence: index + 1,
        period: inning,
        periodLabel: inning ? `${top ? "Top" : "Bot"} ${inning}` : "",
        clock: "",
        team: top ? awayCode : homeCode,
        playType,
        text,
        isScoring: Boolean(p.about?.isScoringPlay) || MLB_SCORING.test(text),
        isTurnover: false,
        homeScore: p.result?.homeScore ?? 0,
        awayScore: p.result?.awayScore ?? 0,
        athleteId: p.matchup?.batter?.id ? `mlbam:${p.matchup.batter.id}` : null,
        athleteName: p.matchup?.batter?.fullName ?? null,
        athleteRole: "batter",
      },
    ];
  });
}

/* ------------------------------------------------------------------- nhl */

interface NhlGame {
  id?: number;
  gameState?: string;
  period?: number;
  periodDescriptor?: { number?: number; periodType?: string };
  clock?: { timeRemaining?: string; inIntermission?: boolean };
  homeTeam?: { abbrev?: string; commonName?: { default?: string }; score?: number };
  awayTeam?: { abbrev?: string; commonName?: { default?: string }; score?: number };
}

function nhlGames(json: { games?: NhlGame[] }): FastGame[] {
  return (json.games ?? []).flatMap((g) => {
    if (!g.id) return [];
    const state = g.gameState ?? "";
    const status = state === "LIVE" || state === "CRIT" ? "in" : state === "FINAL" || state === "OFF" ? "post" : "pre";
    const period = g.periodDescriptor?.number ?? g.period ?? 0;
    const type = g.periodDescriptor?.periodType ?? "REG";
    const label = period ? (type === "OT" ? "OT" : type === "SO" ? "SO" : `P${period}`) : "";
    const clock = g.clock?.inIntermission ? "INT" : (g.clock?.timeRemaining ?? "");
    return [
      {
        feedId: String(g.id),
        homeCode: g.homeTeam?.abbrev ?? "",
        awayCode: g.awayTeam?.abbrev ?? "",
        homeName: g.homeTeam?.commonName?.default ?? "",
        awayName: g.awayTeam?.commonName?.default ?? "",
        homeScore: g.homeTeam?.score ?? 0,
        awayScore: g.awayTeam?.score ?? 0,
        status: status as FastGame["status"],
        statusDetail: status === "in" ? [label, clock].filter(Boolean).join(" ") : status === "post" ? "Final" : "",
        period,
        periodLabel: label,
        clock,
      },
    ];
  });
}

/* ------------------------------------------------------------------- nba */

interface NbaGame {
  gameId?: string;
  gameStatus?: number;
  gameStatusText?: string;
  period?: number;
  gameClock?: string;
  homeTeam?: { teamTricode?: string; teamName?: string; score?: number };
  awayTeam?: { teamTricode?: string; teamName?: string; score?: number };
}

/** "PT08M14.00S" -> "8:14" */
function nbaClock(raw: string | undefined) {
  const m = /PT(\d+)M([\d.]+)S/.exec(raw ?? "");
  if (!m) return "";
  return `${Number(m[1])}:${String(Math.floor(Number(m[2]))).padStart(2, "0")}`;
}

function nbaGames(json: { scoreboard?: { games?: NbaGame[] } }): FastGame[] {
  return (json.scoreboard?.games ?? []).flatMap((g) => {
    if (!g.gameId) return [];
    const status = g.gameStatus === 2 ? "in" : g.gameStatus === 3 ? "post" : "pre";
    const period = g.period ?? 0;
    const label = period ? (period > 4 ? `OT${period - 4}` : `Q${period}`) : "";
    return [
      {
        feedId: g.gameId,
        homeCode: g.homeTeam?.teamTricode ?? "",
        awayCode: g.awayTeam?.teamTricode ?? "",
        homeName: g.homeTeam?.teamName ?? "",
        awayName: g.awayTeam?.teamName ?? "",
        homeScore: g.homeTeam?.score ?? 0,
        awayScore: g.awayTeam?.score ?? 0,
        status: status as FastGame["status"],
        statusDetail: g.gameStatusText?.trim() ?? "",
        period,
        periodLabel: label,
        clock: nbaClock(g.gameClock),
      },
    ];
  });
}

/* ------------------------------------------------------------------ entry */

/** One league's live state for one Eastern day, or null when unavailable. */
export async function fetchFastGames(sport: SportKey, date: string): Promise<FastGame[] | null> {
  if (sport === "mlb") {
    const json = await getJson<{ dates?: Array<{ games?: MlbGame[] }> }>(
      `https://statsapi.mlb.com/api/v1/schedule?sportId=1&date=${date}&hydrate=linescore,team`,
    );
    return json ? mlbGames(json) : null;
  }
  if (sport === "nhl") {
    const json = await getJson<{ games?: NhlGame[] }>(`https://api-web.nhle.com/v1/score/${date}`);
    return json ? nhlGames(json) : null;
  }
  if (sport === "nba") {
    // The league's own live board only covers the current slate, so it is only
    // useful for today; other days stay on the general feed.
    const json = await getJson<{ scoreboard?: { games?: NbaGame[] } }>(
      "https://cdn.nba.com/static/json/liveData/scoreboard/todaysScoreboard_00.json",
    );
    return json ? nbaGames(json) : null;
  }
  return null;
}

/**
 * The NBA's own live play-by-play plus its box score (for the jersey numbers
 * that bridge league player IDs to the general feed's). The play file only
 * exists once a game tips off. Jerseys don't change mid-game, so the box score
 * is read at most once a minute per game.
 */
const nbaBoxCache = new Map<string, { at: number; box: { homeTeam?: NbaBoxTeam; awayTeam?: NbaBoxTeam } }>();

export async function fetchNbaFeed(gameId: string): Promise<{ actions: NbaAction[]; box: { homeTeam?: NbaBoxTeam; awayTeam?: NbaBoxTeam } } | null> {
  const id = encodeURIComponent(gameId);
  const cached = nbaBoxCache.get(gameId);
  const boxFresh = cached && Date.now() - cached.at < 60_000;
  const [pbp, boxJson] = await Promise.all([
    getJson<{ game?: { actions?: NbaAction[] } }>(`https://cdn.nba.com/static/json/liveData/playbyplay/playbyplay_${id}.json`, 5_000),
    boxFresh
      ? Promise.resolve(null)
      : getJson<{ game?: { homeTeam?: NbaBoxTeam; awayTeam?: NbaBoxTeam } }>(`https://cdn.nba.com/static/json/liveData/boxscore/boxscore_${id}.json`, 5_000),
  ]);
  if (boxJson?.game) {
    if (nbaBoxCache.size > 200) nbaBoxCache.clear();
    nbaBoxCache.set(gameId, { at: Date.now(), box: boxJson.game });
  }
  const box = boxJson?.game ?? cached?.box;
  const actions = pbp?.game?.actions;
  if (!actions || actions.length === 0 || !box) return null;
  return { actions, box };
}

/** The NHL's own live play-by-play (plays + roster with sweater numbers). */
export async function fetchNhlFeed(gameId: string): Promise<NhlFeed | null> {
  const json = await getJson<NhlFeed>(`https://api-web.nhle.com/v1/gamecenter/${encodeURIComponent(gameId)}/play-by-play`, 5_000);
  if (!json?.plays || json.plays.length === 0) return null;
  return json;
}

/** One game's play feed from the league's own source, or null. */
export async function fetchFastPlays(
  sport: SportKey,
  feedId: string,
  homeCode: string,
  awayCode: string,
): Promise<FastPlay[] | null> {
  if (sport !== "mlb") return null;
  const json = await getJson<{ liveData?: { plays?: { allPlays?: MlbPlay[] } } }>(
    `https://statsapi.mlb.com/api/v1.1/game/${encodeURIComponent(feedId)}/feed/live`,
    8_000,
  );
  return json ? mlbPlays(json.liveData?.plays ?? {}, homeCode, awayCode) : null;
}
