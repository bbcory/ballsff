/**
 * NHL play-by-play from the league's own live feed (api-web.nhle.com
 * gamecenter play-by-play), rewritten into the shape the rest of the app reads.
 *
 * The NHL feed is structured (event type, shooter, goalie, shot type, assists,
 * coordinates, skater strength) but carries no sentences, so this writes them
 * using the words the app's hockey logic keys on: "goal", "saved by",
 * "power play", "short handed", "empty net", "wrist shot", "hit",
 * "blocked", "takeaway", "penalty", "shootout".
 *
 * Player identity: league IDs are bridged to the general feed's athlete IDs by
 * team side + sweater number (never by name). Unresolved players keep their
 * name with no athlete ID.
 */
import type { EspnRosterAthlete, NbaPerson, Side } from "./nba-feed";

export interface NhlPlay {
  eventId?: number;
  sortOrder?: number;
  typeDescKey?: string;
  timeRemaining?: string;
  situationCode?: string;
  homeTeamDefendingSide?: string;
  periodDescriptor?: { number?: number; periodType?: string };
  details?: {
    eventOwnerTeamId?: number;
    xCoord?: number;
    yCoord?: number;
    shotType?: string;
    shootingPlayerId?: number;
    scoringPlayerId?: number;
    scoringPlayerTotal?: number;
    assist1PlayerId?: number;
    assist1PlayerTotal?: number;
    assist2PlayerId?: number;
    assist2PlayerTotal?: number;
    goalieInNetId?: number;
    blockingPlayerId?: number;
    hittingPlayerId?: number;
    hitteePlayerId?: number;
    winningPlayerId?: number;
    losingPlayerId?: number;
    playerId?: number;
    committedByPlayerId?: number;
    drawnByPlayerId?: number;
    servedByPlayerId?: number;
    descKey?: string;
    duration?: number;
    typeCode?: string;
    reason?: string;
    secondaryReason?: string;
    homeScore?: number;
    awayScore?: number;
  };
}

export interface NhlRosterSpot {
  teamId?: number;
  playerId?: number;
  sweaterNumber?: number | string;
  firstName?: { default?: string };
  lastName?: { default?: string };
}

export interface NhlFeed {
  homeTeam?: { id?: number; abbrev?: string };
  awayTeam?: { id?: number; abbrev?: string };
  rosterSpots?: NhlRosterSpot[];
  plays?: NhlPlay[];
}

export interface NhlContext {
  people: Map<number, NbaPerson>;
  sideOfTeam: Map<number, Side>;
  codes: Record<Side, string>;
  names: Record<Side, string>;
}

export interface NhlOutPlay {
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
  shootingPlay: boolean | null;
  shotMade: boolean | null;
  shotDistance: number | null;
  scoreValue: number | null;
  assistName: string | null;
  coordX: number | null;
  coordY: number | null;
  wallclock: string | null;
}

const norm = (n: number | string | undefined) => String(n ?? "").trim().replace(/^0+(?=\d)/, "");

/** League player ID -> general-feed athlete, matched on side + sweater number. */
export function bridgeNhlRoster(feed: NhlFeed, espn: EspnRosterAthlete[]) {
  const sideOfTeam = new Map<number, Side>();
  if (feed.homeTeam?.id) sideOfTeam.set(feed.homeTeam.id, "home");
  if (feed.awayTeam?.id) sideOfTeam.set(feed.awayTeam.id, "away");
  const espnBy = new Map<string, EspnRosterAthlete | null>();
  for (const a of espn) {
    const n = norm(a.jersey);
    if (!n) continue;
    const key = `${a.side}|${n}`;
    espnBy.set(key, espnBy.has(key) ? null : a);
  }
  const counts = new Map<string, number>();
  for (const s of feed.rosterSpots ?? []) {
    const side = s.teamId ? sideOfTeam.get(s.teamId) : undefined;
    const n = norm(s.sweaterNumber);
    if (side && n) counts.set(`${side}|${n}`, (counts.get(`${side}|${n}`) ?? 0) + 1);
  }
  const people = new Map<number, NbaPerson>();
  for (const s of feed.rosterSpots ?? []) {
    const side = s.teamId ? sideOfTeam.get(s.teamId) : undefined;
    if (!s.playerId || !side) continue;
    const key = `${side}|${norm(s.sweaterNumber)}`;
    const match = counts.get(key) === 1 ? espnBy.get(key) : undefined;
    const leagueName = [s.firstName?.default, s.lastName?.default].filter(Boolean).join(" ");
    people.set(s.playerId, { id: match?.id ?? null, name: match?.name || leagueName, side });
  }
  return { people, sideOfTeam };
}

export function nhlPeriodLabel(period: number, type: string | undefined) {
  if (type === "SO") return "SO";
  if (type === "OT" || period > 3) {
    const ot = period - 3;
    return ot <= 1 ? "OT" : `${ot}OT`;
  }
  return period === 1 ? "1st Period" : period === 2 ? "2nd Period" : period === 3 ? "3rd Period" : "";
}

/** "wrist" -> "Wrist Shot", "tip-in" -> "Tip-In", "wrap-around" -> "Wrap-around". */
function shotName(type: string | undefined) {
  const t = (type ?? "").toLowerCase();
  if (!t) return "";
  if (t === "wrist" || t === "slap" || t === "snap") return `${t[0]!.toUpperCase()}${t.slice(1)} Shot`;
  if (t === "tip-in") return "Tip-In";
  if (t === "backhand") return "Backhand";
  if (t === "deflected") return "Deflected";
  return t.replace(/\b\w/g, (c) => c.toUpperCase());
}

/**
 * Skater strength for the side that owns the event, from the feed's situation
 * code (away goalie, away skaters, home skaters, home goalie).
 */
export function nhlStrength(code: string | undefined, side: Side | undefined) {
  const m = /^(\d)(\d)(\d)(\d)$/.exec(code ?? "");
  if (!m || !side) return "";
  const [awayG, awayS, homeS, homeG] = m.slice(1).map(Number) as [number, number, number, number];
  const mine = side === "home" ? homeS : awayS;
  const theirs = side === "home" ? awayS : homeS;
  const theirGoalie = side === "home" ? awayG : homeG;
  if (theirGoalie === 0) return "empty net";
  if (mine > theirs) return "power play";
  if (mine < theirs) return "short handed";
  return "";
}

/** Shot distance in feet to the net the shooter attacks (nets sit at x = ±89). */
function shotDistance(p: NhlPlay, side: Side | undefined) {
  const x = p.details?.xCoord;
  const y = p.details?.yCoord;
  if (x == null || y == null || !Number.isFinite(x) || !Number.isFinite(y)) return null;
  const defending = (p.homeTeamDefendingSide ?? "").toLowerCase();
  let netX: number;
  if (side && (defending === "left" || defending === "right")) {
    const homeAttacksRight = defending === "left";
    netX = (side === "home") === homeAttacksRight ? 89 : -89;
  } else {
    netX = x >= 0 ? 89 : -89;
  }
  return Math.round(Math.hypot(netX - x, y));
}

const rinkX = (x: number | undefined) => (x == null || !Number.isFinite(x) ? null : Math.max(0, Math.min(100, ((x + 100) / 200) * 100)));
const rinkY = (y: number | undefined) => (y == null || !Number.isFinite(y) ? null : Math.max(0, Math.min(100, ((42.5 - y) / 85) * 100)));

const words = (s: string | undefined) => (s ?? "").replace(/-/g, " ").trim();

export function buildNhlPlays(feed: NhlFeed, ctx: NhlContext): NhlOutPlay[] {
  const person = (id: number | undefined) => (id ? ctx.people.get(id) : undefined);
  const nameOf = (id: number | undefined) => person(id)?.name ?? "";
  const ordered = [...(feed.plays ?? [])]
    .filter((p) => typeof p.eventId === "number")
    .sort((a, b) => (a.sortOrder ?? a.eventId ?? 0) - (b.sortOrder ?? b.eventId ?? 0));

  let homeScore = 0;
  let awayScore = 0;
  const out: NhlOutPlay[] = [];

  for (const p of ordered) {
    const d = p.details ?? {};
    const type = (p.typeDescKey ?? "").toLowerCase();
    const period = p.periodDescriptor?.number ?? 0;
    const periodType = p.periodDescriptor?.periodType;
    const shootout = periodType === "SO";
    const side: Side | undefined = d.eventOwnerTeamId ? ctx.sideOfTeam.get(d.eventOwnerTeamId) : undefined;
    const team = side ? ctx.codes[side] : "";
    const teamName = side ? ctx.names[side] || ctx.codes[side] : "";
    if (typeof d.homeScore === "number" && !shootout) homeScore = d.homeScore;
    if (typeof d.awayScore === "number" && !shootout) awayScore = d.awayScore;

    let text = "";
    let playType = "";
    let leadId: number | undefined;
    let shooting: boolean | null = null;
    let made: boolean | null = null;
    let distance: number | null = null;
    let assist: string | null = null;
    let scoring = false;
    let coords = false;
    const shot = shotName(d.shotType);

    if (type === "goal") {
      leadId = d.scoringPlayerId;
      const strength = shootout ? "" : nhlStrength(p.situationCode, side);
      distance = shotDistance(p, side);
      const a1 = nameOf(d.assist1PlayerId);
      const a2 = nameOf(d.assist2PlayerId);
      assist = a1 || null;
      const total = d.scoringPlayerTotal ? ` (${d.scoringPlayerTotal})` : "";
      if (shootout) {
        text = `Shootout goal by ${nameOf(leadId)}${shot ? `, ${shot}` : ""}`;
      } else {
        const assists = [a1 && `${a1}${d.assist1PlayerTotal ? ` (${d.assist1PlayerTotal})` : ""}`, a2 && `${a2}${d.assist2PlayerTotal ? ` (${d.assist2PlayerTotal})` : ""}`].filter(Boolean);
        text = `${nameOf(leadId)} Goal${total}${shot ? ` ${shot}` : ""}${distance ? `, ${distance} ft` : ""}${strength ? `, ${strength}` : ""}${assists.length ? `. Assists: ${assists.join(", ")}` : ". Unassisted"}`;
      }
      playType = shootout ? "Shootout Goal" : strength === "power play" ? "Power Play Goal" : strength === "short handed" ? "Short Handed Goal" : "Goal";
      shooting = true;
      made = true;
      scoring = !shootout;
      coords = true;
    } else if (type === "shot-on-goal") {
      leadId = d.shootingPlayerId;
      distance = shotDistance(p, side);
      const goalie = nameOf(d.goalieInNetId);
      text = `${nameOf(leadId)} ${shot || "Shot"}${distance ? ` from ${distance} ft` : ""} saved by ${goalie || "the goalie"}`;
      if (shootout) text = `Shootout attempt: ${text}`;
      playType = "Shot on Goal";
      shooting = true;
      made = false;
      coords = true;
    } else if (type === "missed-shot") {
      leadId = d.shootingPlayerId;
      distance = shotDistance(p, side);
      const why = words(d.reason);
      text = `${nameOf(leadId)} missed shot${shot ? ` (${shot})` : ""}${why ? `, ${why}` : ""}`;
      if (shootout) text = `Shootout attempt: ${text}`;
      playType = "Missed Shot";
      shooting = true;
      made = false;
      coords = true;
    } else if (type === "failed-shot-attempt") {
      leadId = d.shootingPlayerId;
      text = `Shootout attempt: ${nameOf(leadId)} no goal`;
      playType = "Shootout Attempt";
    } else if (type === "blocked-shot") {
      leadId = d.shootingPlayerId;
      const blocker = nameOf(d.blockingPlayerId);
      text = `${nameOf(leadId)} shot blocked by ${blocker || "a defender"}`;
      playType = "Blocked Shot";
      coords = true;
    } else if (type === "hit") {
      leadId = d.hittingPlayerId;
      text = `${nameOf(leadId)} hit ${nameOf(d.hitteePlayerId)}`.trim();
      playType = "Hit";
      coords = true;
    } else if (type === "faceoff") {
      leadId = d.winningPlayerId;
      const loser = nameOf(d.losingPlayerId);
      text = `${nameOf(leadId)} won faceoff${loser ? ` against ${loser}` : ""}`;
      playType = "Faceoff";
    } else if (type === "giveaway" || type === "takeaway") {
      leadId = d.playerId;
      text = `${type === "giveaway" ? "Giveaway" : "Takeaway"} by ${nameOf(leadId) || teamName}`;
      playType = type === "giveaway" ? "Giveaway" : "Takeaway";
      coords = true;
    } else if (type === "penalty") {
      leadId = d.committedByPlayerId ?? d.servedByPlayerId;
      const what = words(d.descKey) || "penalty";
      const mins = d.duration ? ` (${d.duration} min)` : "";
      const drawn = nameOf(d.drawnByPlayerId);
      const who = nameOf(leadId) || teamName;
      text = `${who} ${what} penalty${mins}${drawn ? `, drawn by ${drawn}` : ""}`.replace(/penalty penalty/, "penalty");
      playType = `${what.replace(/\b\w/g, (c) => c.toUpperCase())} Penalty`.replace(/Penalty Penalty/, "Penalty");
    } else if (type === "delayed-penalty") {
      text = `Delayed penalty on ${teamName || "the defending team"}`;
      playType = "Delayed Penalty";
    } else if (type === "period-start") {
      text = `Start of ${nhlPeriodLabel(period, periodType) === "SO" ? "the shootout" : `the ${nhlPeriodLabel(period, periodType)}`}`;
      playType = "Period Start";
    } else if (type === "period-end") {
      text = `End of ${nhlPeriodLabel(period, periodType) === "SO" ? "the shootout" : `the ${nhlPeriodLabel(period, periodType)}`}`;
      playType = "Period End";
    } else if (type === "game-end") {
      text = "End of Game";
      playType = "Game End";
    } else if (type === "shootout-complete") {
      text = "Shootout complete";
      playType = "Shootout Complete";
    } else if (type === "stoppage") {
      const reasons = [d.reason, d.secondaryReason].filter((r): r is string => Boolean(r));
      const review = reasons.find((r) => /video-review|chlg-/.test(r));
      if (review) {
        // "chlg-hm-goal-interference" -> "Video review (coach's challenge: goal interference)"
        const m = /^chlg-(hm|vis)-(.+)$/.exec(review);
        const who = m ? (m[1] === "hm" ? ctx.names.home || ctx.codes.home : ctx.names.away || ctx.codes.away) : "";
        text = m ? `Video review (${who ? `${who} ` : ""}coach's challenge: ${words(m[2])})` : "Video review";
        playType = "Video Review";
      } else {
        const why = reasons.map(words).join(", ");
        if (!why) continue;
        text = `Stoppage: ${why}`;
        playType = "Stoppage";
      }
    } else {
      // Anything new the league adds: skip rather than show a raw key.
      continue;
    }

    const lead = person(leadId);
    out.push({
      sequence: p.eventId!,
      period,
      periodLabel: nhlPeriodLabel(period, periodType),
      clock: p.timeRemaining ?? "",
      team,
      playType,
      text: text.replace(/\s+/g, " ").trim(),
      isScoring: scoring,
      isTurnover: false,
      homeScore,
      awayScore,
      athleteId: lead?.id ?? null,
      athleteName: lead?.name || null,
      athleteRole: null,
      shootingPlay: shooting,
      shotMade: made,
      shotDistance: distance,
      scoreValue: scoring ? 1 : null,
      assistName: assist,
      coordX: coords ? rinkX(d.xCoord) : null,
      coordY: coords ? rinkY(d.yCoord) : null,
      wallclock: null,
    });
  }
  return out;
}
