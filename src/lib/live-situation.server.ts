/**
 * Live "what's happening right now" panels.
 *
 * One adapter per league, each reading the same first-party feed the rest of
 * the Live section already uses. Everything is normalised into one discriminated
 * union so the screen has a single entry point, and any failure returns null so
 * the game page simply falls back to its existing layout.
 */
import { fieldPosition } from "./football-field";
import { soccerLineups, type SoccerRoster } from "./soccer-events";

import { sportConfig, type SportKey } from "./sports-config";

export type * from "./live-situation-types";

import type {
  BasketballSituation,
  CourtPlayer,
  FinalSummary,
  FootballSituation,
  HockeySituation,
  MlbSituation,
  SoccerSituation,
  PitchEvent,
  PlayerChip,
  SituationCard,
} from "./live-situation-types";

/* ------------------------------------------------------------- utilities */

async function getJson<T>(url: string, timeoutMs = 6_000): Promise<T | null> {
  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(timeoutMs),
      headers: {
        accept: "application/json",
        "user-agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/124 Safari/537.36",
      },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()) as T;
  } catch (err) {
    console.error("[situation] failed", url, err instanceof Error ? err.message : err);
    return null;
  }
}

function chip(
  id: string | number | undefined,
  name: string | undefined,
  detail = "",
  sub = "",
  headshot = "",
): PlayerChip | null {
  if (!name) return null;
  return { id: String(id ?? ""), name, detail, sub, headshot };
}

const ESPN_HOSTS = ["https://site.web.api.espn.com", "https://site.api.espn.com"];

async function espnSummary<T>(sport: SportKey, externalId: string, competition = ""): Promise<T | null> {
  const path = sport === "soccer" && competition ? `soccer/${competition}` : sportConfig(sport).path;
  for (const host of ESPN_HOSTS) {
    const json = await getJson<T>(
      `${host}/apis/site/v2/sports/${path}/summary?event=${encodeURIComponent(externalId)}`,
      7_000,
    );
    if (json) return json;
  }
  return null;
}

async function soccerSituation(externalId: string, competition: string): Promise<SoccerSituation | null> {
  const json = await espnSummary<{
    boxscore?: {
      teams?: Array<{ homeAway?: string; team?: { abbreviation?: string }; statistics?: Array<{ name?: string; label?: string; displayValue?: string }> }>;
      players?: Array<{ homeAway?: string; team?: { abbreviation?: string }; formation?: string; statistics?: Array<{ athletes?: Array<{ starter?: boolean; athlete?: { id?: string; shortName?: string; displayName?: string; jersey?: string; headshot?: { href?: string } }; stats?: string[] }> }> }>;
    };
    rosters?: Array<{ homeAway?: string; formation?: string; roster?: Array<{ starter?: boolean; athlete?: { id?: string; shortName?: string; displayName?: string; jersey?: string; headshot?: { href?: string } } }> }>;
  }>("soccer", externalId, competition);
  if (!json) return null;
  const teams = json.boxscore?.teams ?? [];
  const side = (homeAway: "home" | "away") => teams.find((team) => team.homeAway === homeAway);
  const stat = (homeAway: "home" | "away", names: string[]) => {
    const value = side(homeAway)?.statistics?.find((item) => names.includes((item.name ?? item.label ?? "").toLowerCase()))?.displayValue ?? "0";
    return Number(value.replace("%", "")) || 0;
  };
  const rosterSide = (homeAway: "home" | "away") => json.rosters?.find((roster) => roster.homeAway === homeAway);
  const lineup = (homeAway: "home" | "away") => {
    const direct = rosterSide(homeAway)?.roster ?? [];
    const fallback = (json.boxscore?.players?.find((group) => group.homeAway === homeAway)?.statistics ?? []).flatMap((group) => group.athletes ?? []);
    return (direct.length ? direct : fallback).filter((entry) => entry.starter).flatMap((entry) => {
      const athlete = entry.athlete;
      const player = chip(athlete?.id, athlete?.shortName ?? athlete?.displayName, athlete?.jersey ? `#${athlete.jersey}` : "", "", athlete?.headshot?.href ?? "");
      return player ? [player] : [];
    }).slice(0, 11);
  };
  return {
    kind: "soccer",
    possession: { home: stat("home", ["possessionpct", "possession"] ) || null, away: stat("away", ["possessionpct", "possession"]) || null },
    shots: { home: stat("home", ["totalshots", "shots"]), away: stat("away", ["totalshots", "shots"]), homeOnTarget: stat("home", ["shotsontarget"]), awayOnTarget: stat("away", ["shotsontarget"]) },
    cards: { home: stat("home", ["yellowcards"]) + stat("home", ["redcards"]), away: stat("away", ["yellowcards"]) + stat("away", ["redcards"]) },
    corners: { home: stat("home", ["woncorners", "cornerkicks"]), away: stat("away", ["woncorners", "cornerkicks"]) },
    formation: { home: rosterSide("home")?.formation ?? "", away: rosterSide("away")?.formation ?? "" },
    lineups: { home: lineup("home"), away: lineup("away") },
    xi: soccerLineups(json.rosters as unknown as SoccerRoster[]).filter((l) => l.starters.length > 0),
  };
}

async function feedId(sport: SportKey, externalId: string): Promise<string | null> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("sport_games")
    .select("feed_id")
    .eq("sport", sport)
    .eq("external_id", externalId)
    .maybeSingle();
  return (data?.feed_id as string | null) ?? null;
}

/* -------------------------------------------------------------- baseball */

const MLB_HEADSHOT = (id: string | number) =>
  `https://midfield.mlbstatic.com/v1/people/${id}/spots/120`;

interface MlbPerson {
  id?: number;
  fullName?: string;
}

interface MlbPlayEvent {
  isPitch?: boolean;
  details?: { description?: string; type?: { description?: string }; call?: { code?: string } };
  pitchData?: {
    startSpeed?: number;
    coordinates?: { pX?: number; pZ?: number };
    strikeZoneTop?: number;
    strikeZoneBottom?: number;
  };
  pitchNumber?: number;
}

function pitchKind(desc: string): PitchEvent["kind"] {
  const d = desc.toLowerCase();
  if (d.includes("in play")) return "in-play";
  if (d.includes("ball") || d.includes("pitchout")) return "ball";
  if (d.includes("strike") || d.includes("foul")) return "strike";
  return "other";
}

async function mlbSituation(gamePk: string): Promise<MlbSituation | null> {
  const json = await getJson<{
    liveData?: {
      plays?: {
        currentPlay?: {
          count?: { balls?: number; strikes?: number; outs?: number };
          matchup?: { batter?: MlbPerson; pitcher?: MlbPerson };
          playEvents?: MlbPlayEvent[];
        };
      };
      linescore?: {
        inningHalf?: string;
        currentInningOrdinal?: string;
        outs?: number;
        offense?: {
          batter?: MlbPerson;
          onDeck?: MlbPerson;
          inHole?: MlbPerson;
          first?: MlbPerson;
          second?: MlbPerson;
          third?: MlbPerson;
        };
      };
      boxscore?: {
        teams?: Record<
          string,
          { players?: Record<string, { person?: MlbPerson; stats?: Record<string, Record<string, unknown>>; seasonStats?: Record<string, Record<string, unknown>> }> }
        >;
      };
    };
  }>(`https://statsapi.mlb.com/api/v1.1/game/${encodeURIComponent(gamePk)}/feed/live`, 8_000);
  if (!json?.liveData) return null;

  const live = json.liveData;
  const play = live.plays?.currentPlay;
  const ls = live.linescore;
  const players: Record<string, { stats?: Record<string, Record<string, unknown>>; seasonStats?: Record<string, Record<string, unknown>> }> = {};
  for (const side of Object.values(live.boxscore?.teams ?? {})) {
    for (const [key, val] of Object.entries(side.players ?? {})) players[key] = val;
  }
  const statsFor = (id?: number) => (id ? players[`ID${id}`] : undefined);

  const hitter = (p?: MlbPerson): PlayerChip | null => {
    if (!p?.fullName) return null;
    const rec = statsFor(p.id);
    const day = (rec?.stats?.["batting"] ?? {}) as Record<string, unknown>;
    const season = (rec?.seasonStats?.["batting"] ?? {}) as Record<string, unknown>;
    const hits = day["hits"];
    const ab = day["atBats"];
    const detail = ab != null ? `${hits ?? 0}/${ab}` : "";
    const avg = season["avg"] ? String(season["avg"]) : "";
    return chip(p.id, p.fullName, detail, avg, p.id ? MLB_HEADSHOT(p.id) : "");
  };

  const pitcherChip = (p?: MlbPerson): PlayerChip | null => {
    if (!p?.fullName) return null;
    const day = (statsFor(p.id)?.stats?.["pitching"] ?? {}) as Record<string, unknown>;
    const bits = [
      day["inningsPitched"] ? `${day["inningsPitched"]} ip` : "",
      day["strikeOuts"] != null ? `${day["strikeOuts"]} k` : "",
      day["numberOfPitches"] != null ? `${day["numberOfPitches"]} p` : "",
    ].filter(Boolean);
    return chip(p.id, p.fullName, bits.join(", "), "", p.id ? MLB_HEADSHOT(p.id) : "");
  };

  const pitches: PitchEvent[] = (play?.playEvents ?? [])
    .filter((e) => e.isPitch)
    .map((e, i) => {
      const desc = e.details?.description ?? "";
      const coords = e.pitchData?.coordinates;
      const top = e.pitchData?.strikeZoneTop ?? 3.5;
      const bottom = e.pitchData?.strikeZoneBottom ?? 1.5;
      const span = Math.max(0.5, top - bottom);
      return {
        index: e.pitchNumber ?? i + 1,
        result: desc,
        kind: pitchKind(desc),
        pitch: e.details?.type?.description ?? "",
        velocity: e.pitchData?.startSpeed ? `${Math.round(e.pitchData.startSpeed * 10) / 10} mph` : "",
        x: coords?.pX != null ? Math.max(-4, Math.min(104, ((coords.pX + 1.6) / 3.2) * 100)) : null,
        y:
          coords?.pZ != null
            ? Math.max(-4, Math.min(104, ((coords.pZ - (bottom - span * 0.7)) / (span * 2.4)) * 100))
            : null,
      };
    })
    .reverse();

  const batterRec = statsFor(ls?.offense?.batter?.id ?? play?.matchup?.batter?.id);
  const seasonBat = (batterRec?.seasonStats?.["batting"] ?? {}) as Record<string, unknown>;
  const splits = [
    { label: "AVG", value: String(seasonBat["avg"] ?? "—"), sub: "season" },
    { label: "OBP", value: String(seasonBat["obp"] ?? "—"), sub: "season" },
    { label: "OPS", value: String(seasonBat["ops"] ?? "—"), sub: "season" },
  ];

  return {
    kind: "mlb",
    half: [ls?.inningHalf, ls?.currentInningOrdinal].filter(Boolean).join(" "),
    outs: ls?.outs ?? play?.count?.outs ?? 0,
    balls: play?.count?.balls ?? 0,
    strikes: play?.count?.strikes ?? 0,
    batter: hitter(ls?.offense?.batter ?? play?.matchup?.batter),
    pitcher: pitcherChip(play?.matchup?.pitcher),
    onDeck: hitter(ls?.offense?.onDeck),
    inHole: hitter(ls?.offense?.inHole),
    bases: {
      first: hitter(ls?.offense?.first),
      second: hitter(ls?.offense?.second),
      third: hitter(ls?.offense?.third),
    },
    pitches,
    splits,
  };
}

/* -------------------------------------------------------------- football */

interface EspnCompetitor {
  homeAway?: string;
  team?: { abbreviation?: string };
  timeoutsLeft?: number;
}

async function footballSituation(sport: SportKey, externalId: string): Promise<FootballSituation | null> {
  const json = await espnSummary<{
    header?: { competitions?: Array<{ competitors?: EspnCompetitor[] }> };
    situation?: {
      possession?: string;
      downDistanceText?: string;
      shortDownDistanceText?: string;
      possessionText?: string;
      isRedZone?: boolean;
      homeTimeouts?: number;
      awayTimeouts?: number;
      lastPlay?: { text?: string; start?: { yardLine?: number } };
      yardLine?: number;
      yardsToEndzone?: number;
      distance?: number;
      down?: number;
    };
    winprobability?: Array<{ homeWinPercentage?: number; tiePercentage?: number }>;
    drives?: {
      current?: {
        team?: { abbreviation?: string };
        description?: string;
        start?: { text?: string };
        timeElapsed?: { displayValue?: string };
        plays?: unknown[];
        yards?: number;
      };
    };
    leaders?: Array<{
      team?: { abbreviation?: string };
      leaders?: Array<{
        displayName?: string;
        leaders?: Array<{ displayValue?: string; athlete?: { id?: string; shortName?: string; headshot?: { href?: string } } }>;
      }>;
    }>;
  }>(sport, externalId);
  if (!json) return null;

  const s = json.situation;
  const drive = json.drives?.current;
  const comps = json.header?.competitions?.[0]?.competitors ?? [];
  const home = comps.find((c) => c.homeAway === "home");
  const away = comps.find((c) => c.homeAway === "away");
  const possCode = drive?.team?.abbreviation ?? "";

  // From the printed spot ("DAL 16"), not ESPN's raw number, which isn't always measured
  // from the same end. Also gives direction, yards to the end zone and red zone.
  const field = fieldPosition({
    spot: s?.possessionText ?? "",
    possession: possCode || null,
    homeCode: home?.team?.abbreviation ?? "",
    awayCode: away?.team?.abbreviation ?? "",
    distance: s?.distance ?? null,
    downText: s?.downDistanceText ?? s?.shortDownDistanceText ?? "",
    yardsToEndzone: s?.yardsToEndzone ?? null,
    yardLine: s?.yardLine ?? null,
    espnRedZone: s?.isRedZone ?? null,
  });
  const ballPct = field.ballPct;
  const firstDownPct = field.firstDownPct;

  const leaders: PlayerChip[] = (json.leaders ?? [])
    .filter((t) => !possCode || t.team?.abbreviation === possCode)
    .flatMap((t) =>
      (t.leaders ?? []).slice(0, 3).flatMap((cat) => {
        const top = cat.leaders?.[0];
        if (!top?.athlete?.shortName) return [];
        const c = chip(
          top.athlete.id,
          top.athlete.shortName,
          top.displayValue ?? "",
          cat.displayName ?? "",
          top.athlete.headshot?.href ?? "",
        );
        return c ? [c] : [];
      }),
    )
    .slice(0, 3);

  return {
    kind: "football",
    possession: possCode || (s?.possession ?? ""),
    downDistance: s?.downDistanceText ?? s?.shortDownDistanceText ?? "",
    ballSpot: s?.possessionText ?? "",
    isRedZone: field.redZone || Boolean(s?.isRedZone),
    ballPct,
    firstDownPct,
    attacking: field.attacking,
    yardsToGoal: field.yardsToGoal,
    driveSummary: [
      drive?.plays ? `${drive.plays.length} plays` : "",
      drive?.yards != null ? `${drive.yards} yds` : "",
      drive?.timeElapsed?.displayValue ?? "",
    ]
      .filter(Boolean)
      .join(" · "),
    driveStart: drive?.start?.text ?? drive?.description ?? "",
    timeouts: { home: home?.timeoutsLeft ?? s?.homeTimeouts ?? null, away: away?.timeoutsLeft ?? s?.awayTimeouts ?? null },
    lastPlay: s?.lastPlay?.text ?? "",
    winPct: (() => {
      // ESPN publishes win probability play by play; the last entry is now.
      const wp = json.winprobability?.[json.winprobability.length - 1]?.homeWinPercentage;
      return typeof wp === "number" && Number.isFinite(wp) ? Math.max(0, Math.min(100, wp * 100)) : null;
    })(),
    leaders,
  };
}

/* ------------------------------------------------------------ basketball */

const NBA_HEADSHOT = (id: string) => `https://cdn.nba.com/headshots/nba/latest/1040x760/${id}.png`;

interface NbaPlayer {
  personId?: number;
  name?: string;
  nameI?: string;
  oncourt?: string;
  statistics?: Record<string, number>;
}

interface NbaTeam {
  teamTricode?: string;
  inBonus?: string;
  timeoutsRemaining?: number;
  periods?: Array<{ period?: number; score?: number }>;
  players?: NbaPlayer[];
  statistics?: Record<string, number>;
}

/** Five on the floor, or the busiest five when the feed omits who is out there. */
function nbaOnCourt(team: NbaTeam): CourtPlayer[] {
  const players = team.players ?? [];
  const live = players.filter((p) => p.oncourt === "1");
  const pool = live.length ? live : [...players].sort(
    (a, b) => (b.statistics?.["minutesCalculated"] ? 1 : 0) - (a.statistics?.["minutesCalculated"] ? 1 : 0) ||
      (b.statistics?.["points"] ?? 0) - (a.statistics?.["points"] ?? 0),
  ).slice(0, 5);
  return pool.slice(0, 5).map((p) => {
    const fouls = p.statistics?.["foulsPersonal"] ?? 0;
    return {
      id: String(p.personId ?? p.name ?? ""),
      name: p.nameI ?? p.name ?? "",
      pts: p.statistics?.["points"] ?? 0,
      fouls,
      trouble: fouls >= 4,
    };
  });
}

async function basketballSituation(
  gameId: string,
  plays: Array<{ homeScore: number; awayScore: number }>,
): Promise<BasketballSituation | null> {
  const json = await getJson<{ game?: { homeTeam?: NbaTeam; awayTeam?: NbaTeam } }>(
    `https://cdn.nba.com/static/json/liveData/boxscore/boxscore_${encodeURIComponent(gameId)}.json`,
    7_000,
  );
  const game = json?.game;
  if (!game?.homeTeam || !game.awayTeam) return null;
  const home = game.homeTeam;
  const away = game.awayTeam;

  const labels = (home.periods ?? []).map((p) => (p.period && p.period > 4 ? `OT${p.period - 4}` : `Q${p.period}`));

  const scorers = (team: NbaTeam): PlayerChip[] =>
    [...(team.players ?? [])]
      .sort((a, b) => (b.statistics?.["points"] ?? 0) - (a.statistics?.["points"] ?? 0))
      .slice(0, 1)
      .flatMap((p) => {
        const st = p.statistics ?? {};
        const c = chip(
          p.personId,
          p.name ?? p.nameI,
          `${st["points"] ?? 0} pts · ${st["reboundsTotal"] ?? 0} reb · ${st["assists"] ?? 0} ast`,
          team.teamTricode ?? "",
          p.personId ? NBA_HEADSHOT(String(p.personId)) : "",
        );
        return c ? [c] : [];
      });

  const trouble = [home, away].flatMap((team) =>
    (team.players ?? [])
      .filter((p) => (p.statistics?.["foulsPersonal"] ?? 0) >= 4)
      .slice(0, 2)
      .flatMap((p) => {
        const c = chip(
          p.personId,
          p.name ?? p.nameI,
          `${p.statistics?.["foulsPersonal"] ?? 0} fouls`,
          team.teamTricode ?? "",
          p.personId ? NBA_HEADSHOT(String(p.personId)) : "",
        );
        return c ? [c] : [];
      }),
  );

  // A run is how the last handful of scoring plays split between the teams.
  const window = plays.slice(0, 8).reverse();
  let homeRun = 0;
  let awayRun = 0;
  for (let i = 1; i < window.length; i += 1) {
    homeRun += Math.max(0, (window[i]?.homeScore ?? 0) - (window[i - 1]?.homeScore ?? 0));
    awayRun += Math.max(0, (window[i]?.awayScore ?? 0) - (window[i - 1]?.awayScore ?? 0));
  }
  const run =
    homeRun === 0 && awayRun === 0
      ? ""
      : homeRun >= awayRun
        ? `${home.teamTricode} on a ${homeRun}-${awayRun} run`
        : `${away.teamTricode} on a ${awayRun}-${homeRun} run`;

  const last = plays[0];
  const clutch = last ? Math.abs((last.homeScore ?? 0) - (last.awayScore ?? 0)) <= 6 && (home.periods ?? []).length >= 4 : false;

  return {
    kind: "basketball",
    run,
    periods: {
      labels,
      home: (home.periods ?? []).map((p) => String(p.score ?? 0)),
      away: (away.periods ?? []).map((p) => String(p.score ?? 0)),
    },
    bonus: { home: home.inBonus === "1", away: away.inBonus === "1" },
    fouls: { home: home.statistics?.["foulsPersonal"] ?? null, away: away.statistics?.["foulsPersonal"] ?? null },
    timeouts: { home: home.timeoutsRemaining ?? null, away: away.timeoutsRemaining ?? null },
    hot: [...scorers(away), ...scorers(home)],
    foulTrouble: trouble,
    onCourt: { home: nbaOnCourt(home), away: nbaOnCourt(away) },
    codes: { home: home.teamTricode ?? "Home", away: away.teamTricode ?? "Away" },
    clutch,
  };
}

/* --------------------------------------------- college basketball (ESPN) */

interface EspnAthleteRow {
  athlete?: { id?: string; displayName?: string; shortName?: string; headshot?: { href?: string } };
  stats?: string[];
  starter?: boolean;
  didNotPlay?: boolean;
  active?: boolean;
}

/**
 * College basketball has no first-party live feed we can rely on, so the panel
 * is built from the public summary: line scores, team fouls and the box score.
 */
async function collegeBasketballSituation(
  sport: SportKey,
  externalId: string,
  plays: Array<{ homeScore: number; awayScore: number }>,
  clock: { period: number; margin: number } | null,
): Promise<BasketballSituation | null> {
  const json = await espnSummary<{
    header?: {
      competitions?: Array<{
        competitors?: Array<{
          homeAway?: string;
          team?: { abbreviation?: string };
          linescores?: Array<{ displayValue?: string; value?: number }>;
        }>;
      }>;
    };
    boxscore?: {
      teams?: Array<{
        homeAway?: string;
        team?: { abbreviation?: string };
        statistics?: Array<{ name?: string; label?: string; displayValue?: string }>;
      }>;
      players?: Array<{
        team?: { abbreviation?: string; id?: string };
        statistics?: Array<{ names?: string[]; athletes?: EspnAthleteRow[] }>;
      }>;
    };
  }>(sport, externalId);
  if (!json) return null;

  const comps = json.header?.competitions?.[0]?.competitors ?? [];
  const homeComp = comps.find((c) => c.homeAway === "home");
  const awayComp = comps.find((c) => c.homeAway === "away");
  const homeCode = homeComp?.team?.abbreviation ?? "Home";
  const awayCode = awayComp?.team?.abbreviation ?? "Away";
  const lines = (c?: typeof homeComp) => (c?.linescores ?? []).map((l) => l.displayValue ?? String(l.value ?? 0));
  const halves = sport === "ncaam";
  const labels = lines(homeComp).map((_, i) =>
    halves ? (i < 2 ? `H${i + 1}` : `OT${i - 1}`) : i < 4 ? `Q${i + 1}` : `OT${i - 3}`,
  );

  const teamStat = (code: string, keys: string[]) => {
    const row = json.boxscore?.teams?.find((t) => t.team?.abbreviation === code);
    for (const k of keys) {
      const hit = row?.statistics?.find((st) => (st.name ?? "").toLowerCase() === k || (st.label ?? "").toLowerCase() === k);
      const n = Number(hit?.displayValue);
      if (Number.isFinite(n)) return n;
    }
    return null;
  };

  const rowsFor = (code: string) => {
    const block = json.boxscore?.players?.find((p) => p.team?.abbreviation === code)?.statistics?.[0];
    const names = (block?.names ?? []).map((n) => n.toLowerCase());
    const idx = (key: string) => names.indexOf(key);
    return (block?.athletes ?? []).map((a) => {
      const stat = (key: string) => {
        const i = idx(key);
        const v = i >= 0 ? Number(a.stats?.[i]) : NaN;
        return Number.isFinite(v) ? v : 0;
      };
      return {
        id: a.athlete?.id ?? a.athlete?.displayName ?? "",
        name: a.athlete?.shortName ?? a.athlete?.displayName ?? "",
        headshot: a.athlete?.headshot?.href ?? "",
        pts: stat("pts"),
        reb: stat("reb"),
        ast: stat("ast"),
        fouls: stat("pf"),
        starter: Boolean(a.starter),
        played: !a.didNotPlay,
      };
    });
  };

  const homeRows = rowsFor(homeCode);
  const awayRows = rowsFor(awayCode);

  const best = (rows: ReturnType<typeof rowsFor>, code: string): PlayerChip[] => {
    const top = [...rows].sort((a, b) => b.pts - a.pts)[0];
    if (!top) return [];
    const c = chip(top.id, top.name, `${top.pts} pts · ${top.reb} reb · ${top.ast} ast`, code, top.headshot);
    return c ? [c] : [];
  };

  const window = plays.slice(0, 8).reverse();
  let homeRun = 0;
  let awayRun = 0;
  for (let i = 1; i < window.length; i += 1) {
    homeRun += Math.max(0, (window[i]?.homeScore ?? 0) - (window[i - 1]?.homeScore ?? 0));
    awayRun += Math.max(0, (window[i]?.awayScore ?? 0) - (window[i - 1]?.awayScore ?? 0));
  }
  const run =
    homeRun === 0 && awayRun === 0
      ? ""
      : homeRun >= awayRun
        ? `${homeCode} on a ${homeRun}-${awayRun} run`
        : `${awayCode} on a ${awayRun}-${homeRun} run`;

  return {
    kind: "basketball",
    run,
    periods: { labels, home: lines(homeComp), away: lines(awayComp) },
    bonus: { home: false, away: false },
    fouls: { home: teamStat(homeCode, ["fouls", "totalfouls", "pf"]), away: teamStat(awayCode, ["fouls", "totalfouls", "pf"]) },
    timeouts: { home: null, away: null },
    hot: [...best(awayRows, awayCode), ...best(homeRows, homeCode)],
    foulTrouble: [...homeRows, ...awayRows]
      .filter((r) => r.fouls >= 4)
      .slice(0, 3)
      .flatMap((r) => {
        const c = chip(r.id, r.name, `${r.fouls} fouls`);
        return c ? [c] : [];
      }),
    // ESPN's college feed never reports who is on the floor, so no strip at all.
    onCourt: { home: [], away: [] },
    codes: { home: homeCode, away: awayCode },
    clutch: clock ? clock.period >= (halves ? 2 : 4) && Math.abs(clock.margin) <= 6 : false,
  };
}

/* ---------------------------------------------------------------- hockey */

interface NhlGoalie {
  playerId?: number;
  name?: { default?: string };
  headshot?: string;
  saveShotsAgainst?: string;
  savePctg?: string | number;
}

async function hockeySituation(gameId: string): Promise<HockeySituation | null> {
  const [box, landing, rail] = await Promise.all([
    getJson<{
      playerByGameStats?: { homeTeam?: { goalies?: NhlGoalie[] }; awayTeam?: { goalies?: NhlGoalie[] } };
      homeTeam?: { abbrev?: string };
      awayTeam?: { abbrev?: string };
      situation?: {
        homeTeam?: { abbrev?: string; situationDescriptions?: string[]; strength?: number };
        awayTeam?: { abbrev?: string; situationDescriptions?: string[]; strength?: number };
        timeRemaining?: string;
      };
    }>(`https://api-web.nhle.com/v1/gamecenter/${encodeURIComponent(gameId)}/boxscore`, 7_000),
    getJson<{
      summary?: {
        penalties?: Array<{
          periodDescriptor?: { number?: number };
          penalties?: Array<{
            timeInPeriod?: string;
            committedByPlayer?: string | { firstName?: { default?: string }; lastName?: { default?: string } };
            teamAbbrev?: { default?: string };
            descKey?: string;
            duration?: number;
          }>;
        }>;
      };
    }>(`https://api-web.nhle.com/v1/gamecenter/${encodeURIComponent(gameId)}/landing`, 7_000),
    // Shots by period only live on the right rail, not the landing payload.
    getJson<{ shotsByPeriod?: Array<{ periodDescriptor?: { number?: number }; away?: number; home?: number }> }>(
      `https://api-web.nhle.com/v1/gamecenter/${encodeURIComponent(gameId)}/right-rail`,
      7_000,
    ),
  ]);
  if (!box) return null;

  const goalieChip = (g: NhlGoalie | undefined, team: string): PlayerChip | null => {
    if (!g?.name?.default) return null;
    const pct = g.savePctg != null ? Number(g.savePctg) : null;
    return chip(
      g.playerId,
      g.name.default,
      g.saveShotsAgainst ? `${g.saveShotsAgainst} saves` : "",
      [team, pct != null ? `${(pct * 100).toFixed(1)}% sv` : ""].filter(Boolean).join(" · "),
      g.headshot ?? "",
    );
  };

  const goalies = [
    goalieChip(box.playerByGameStats?.awayTeam?.goalies?.slice(-1)[0], box.awayTeam?.abbrev ?? ""),
    goalieChip(box.playerByGameStats?.homeTeam?.goalies?.slice(-1)[0], box.homeTeam?.abbrev ?? ""),
  ].filter(Boolean) as PlayerChip[];

  const sit = box.situation;
  const desc = (side?: { abbrev?: string; situationDescriptions?: string[] }) =>
    side?.situationDescriptions?.length ? `${side.abbrev} ${side.situationDescriptions.join("/")}` : "";
  const strengthBits = [desc(sit?.homeTeam), desc(sit?.awayTeam)].filter(Boolean);
  const strength = strengthBits.length
    ? [strengthBits.join(" · "), sit?.timeRemaining ?? ""].filter(Boolean).join(" · ")
    : "Even strength";

  const lastPeriod = landing?.summary?.penalties?.slice(-1)[0];
  const penalties = (lastPeriod?.penalties ?? []).slice(-3).map((p) => {
    const who =
      typeof p.committedByPlayer === "string"
        ? p.committedByPlayer
        : [p.committedByPlayer?.firstName?.default, p.committedByPlayer?.lastName?.default]
            .filter(Boolean)
            .join(" ");
    return {
      team: p.teamAbbrev?.default ?? "",
      text: [who, (p.descKey ?? "").replace(/-/g, " "), p.duration ? `${p.duration} min` : "", p.timeInPeriod]
        .filter(Boolean)
        .join(" · "),
    };
  });

  const shots = rail?.shotsByPeriod ?? [];
  return {
    kind: "hockey",
    strength,
    penalties,
    goalies,
    shots: {
      labels: shots.map((s) => `P${s.periodDescriptor?.number ?? ""}`),
      home: shots.map((s) => String(s.home ?? 0)),
      away: shots.map((s) => String(s.away ?? 0)),
    },
    emptyNet: "",
  };
}

/* ----------------------------------------------------------- final games */

async function finalSummary(sport: SportKey, externalId: string): Promise<FinalSummary | null> {
  const json = await espnSummary<{
    header?: {
      competitions?: Array<{
        competitors?: Array<{
          homeAway?: string;
          team?: { abbreviation?: string };
          linescores?: Array<{ displayValue?: string; value?: number }>;
        }>;
      }>;
    };
    leaders?: Array<{
      team?: { abbreviation?: string };
      leaders?: Array<{
        displayName?: string;
        leaders?: Array<{ displayValue?: string; athlete?: { id?: string; shortName?: string; headshot?: { href?: string } } }>;
      }>;
    }>;
  }>(sport, externalId);
  if (!json) return null;

  const comps = json.header?.competitions?.[0]?.competitors ?? [];
  const home = comps.find((c) => c.homeAway === "home");
  const away = comps.find((c) => c.homeAway === "away");
  const lines = (side: typeof home) => (side?.linescores ?? []).map((l) => l.displayValue ?? String(l.value ?? 0));
  const count = Math.max(lines(home).length, lines(away).length);
  const prefix = sport === "mlb" ? "" : sport === "nhl" ? "P" : "Q";

  const leaders: PlayerChip[] = (json.leaders ?? [])
    .flatMap((t) =>
      (t.leaders ?? []).slice(0, 2).flatMap((cat) => {
        const top = cat.leaders?.[0];
        if (!top?.athlete?.shortName) return [];
        const c = chip(
          top.athlete.id,
          top.athlete.shortName,
          top.displayValue ?? "",
          [t.team?.abbreviation, cat.displayName].filter(Boolean).join(" · "),
          top.athlete.headshot?.href ?? "",
        );
        return c ? [c] : [];
      }),
    )
    .slice(0, 6);

  return {
    kind: "final",
    periods: {
      labels: Array.from({ length: count }, (_, i) => `${prefix}${i + 1}`),
      home: lines(home),
      away: lines(away),
    },
    homeCode: home?.team?.abbreviation ?? "",
    awayCode: away?.team?.abbreviation ?? "",
    leaders,
    moment: "",
  };
}

/** ESPN has no MLB leaders, so pull the decisions and top bat from Stats API. */
async function mlbFinalLeaders(gamePk: string): Promise<PlayerChip[]> {
  const json = await getJson<{
    liveData?: {
      decisions?: { winner?: MlbPerson; loser?: MlbPerson; save?: MlbPerson };
      boxscore?: {
        teams?: Record<
          string,
          { players?: Record<string, { person?: MlbPerson; stats?: Record<string, Record<string, unknown>> }> }
        >;
      };
    };
  }>(`https://statsapi.mlb.com/api/v1.1/game/${encodeURIComponent(gamePk)}/feed/live`, 8_000);
  if (!json?.liveData) return [];

  const out: PlayerChip[] = [];
  const d = json.liveData.decisions;
  for (const [label, person] of [["Win", d?.winner], ["Loss", d?.loser], ["Save", d?.save]] as const) {
    const c = chip(person?.id, person?.fullName, label, "", person?.id ? MLB_HEADSHOT(person.id) : "");
    if (c) out.push(c);
  }

  const bats: PlayerChip[] = [];
  for (const side of Object.values(json.liveData.boxscore?.teams ?? {})) {
    for (const rec of Object.values(side.players ?? {})) {
      const b = (rec.stats?.["batting"] ?? {}) as Record<string, unknown>;
      const hits = Number(b["hits"] ?? 0);
      const rbi = Number(b["rbi"] ?? 0);
      const hr = Number(b["homeRuns"] ?? 0);
      if (hits + rbi + hr === 0) continue;
      const c = chip(
        rec.person?.id,
        rec.person?.fullName,
        [`${hits}-${b["atBats"] ?? 0}`, rbi ? `${rbi} RBI` : "", hr ? `${hr} HR` : ""].filter(Boolean).join(", "),
        "",
        rec.person?.id ? MLB_HEADSHOT(rec.person.id) : "",
      );
      if (c) bats.push(Object.assign(c, { score: hr * 3 + rbi * 2 + hits } as never));
    }
  }
  bats.sort((a, b) => ((b as never as { score: number }).score ?? 0) - ((a as never as { score: number }).score ?? 0));
  return [...out, ...bats.slice(0, 3)];
}

/* ------------------------------------------------------------------ entry */

/** The live situation card for one game, or null when nothing is available. */
export async function buildSituation(
  sport: SportKey,
  externalId: string,
  status: "pre" | "in" | "post",
  competition = "",
): Promise<SituationCard | null> {
  try {
    if (sport === "ufc") return null;
    if (status === "post") {
      const summary = await finalSummary(sport, externalId);
      if (!summary) return null;
      const { listGamePlays } = await import("./sports-scores.server");
      const { topPlays } = await import("./play-highlights");
      const plays = await listGamePlays(sport, externalId, 120).catch(() => []);
      const best = topPlays(sport, plays)[0];
      let leaders = summary.leaders;
      if (!leaders.length && sport === "mlb") {
        const id = await feedId(sport, externalId);
        if (id) leaders = await mlbFinalLeaders(id);
      }
      return { ...summary, leaders, moment: best?.text ?? "" };
    }
    if (status !== "in") return null;

    if (sport === "soccer") return await soccerSituation(externalId, competition);

    if (sport === "nfl" || sport === "ncaaf") return await footballSituation(sport, externalId);
    if (sport === "ncaam" || sport === "ncaaw") {
      const { listGamePlays } = await import("./sports-scores.server");
      const plays = await listGamePlays(sport, externalId, 12).catch(() => []);
      const top = plays[0];
      return await collegeBasketballSituation(
        sport,
        externalId,
        plays,
        top ? { period: top.period ?? 0, margin: (top.homeScore ?? 0) - (top.awayScore ?? 0) } : null,
      );
    }
    const id = await feedId(sport, externalId);
    if (!id) return null;
    if (sport === "mlb") return await mlbSituation(id);
    if (sport === "nhl") return await hockeySituation(id);
    if (sport === "nba") {
      const { listGamePlays } = await import("./sports-scores.server");
      const plays = await listGamePlays(sport, externalId, 12).catch(() => []);
      return await basketballSituation(id, plays);
    }
    return null;
  } catch (err) {
    console.error("[situation] build failed", sport, externalId, err instanceof Error ? err.message : err);
    return null;
  }
}
