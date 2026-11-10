/**
 * NBA play-by-play from the league's own live feed (cdn.nba.com liveData),
 * rewritten into the same shape and wording the general feed uses.
 *
 * Why rewrite: everything downstream (play names, tags, Play Score, Moments,
 * stat lines, free-throw handling, feed chips) was built on the general feed's
 * plays — its sentences ("makes 25-foot three point jumper (X assists)"), its
 * structured shot fields and its athlete IDs. The league feed lands plays
 * seconds after the whistle instead of ~30-45 s later, but words them
 * differently, splits blocks/steals/substitutions into extra actions and uses
 * its own player IDs. This module closes all three gaps, so the faster source
 * drops in without any screen or engine noticing.
 *
 * Player identity: the league ID is bridged to the general feed's athlete ID by
 * team side + jersey number from the two box scores (never by name). A player
 * the bridge can't resolve keeps his name on the card with no athlete ID — the
 * card still reads right, it just skips the headshot and stat line.
 */

export type Side = "home" | "away";

export interface NbaAction {
  actionNumber?: number;
  orderNumber?: number;
  clock?: string;
  timeActual?: string;
  period?: number;
  periodType?: string;
  teamId?: number;
  teamTricode?: string;
  actionType?: string;
  subType?: string;
  descriptor?: string;
  qualifiers?: string[];
  personId?: number;
  playerName?: string;
  playerNameI?: string;
  shotResult?: string;
  shotDistance?: number;
  isFieldGoal?: number;
  scoreHome?: string;
  scoreAway?: string;
  description?: string;
  xLegacy?: number | null;
  yLegacy?: number | null;
  assistPersonId?: number;
  blockPersonId?: number;
  stealPersonId?: number;
  jumpBallWonPersonId?: number;
  jumpBallLostPersonId?: number;
  jumpBallRecoverdPersonId?: number;
}

export interface NbaBoxTeam {
  teamId?: number;
  teamTricode?: string;
  players?: Array<{ personId?: number; jerseyNum?: string; name?: string; firstName?: string; familyName?: string }>;
}

/** One athlete from the general feed's box score. */
export interface EspnRosterAthlete {
  id: string;
  name: string;
  jersey: string;
  side: Side;
}

export interface NbaPerson {
  /** General-feed athlete ID, or null when the bridge could not resolve him. */
  id: string | null;
  name: string;
  side: Side;
}

export interface NbaContext {
  people: Map<number, NbaPerson>;
  sideOfTeam: Map<number, Side>;
  codes: Record<Side, string>;
  /** Team nicknames ("Celtics") for team rebounds, timeouts and team fouls. */
  names: Record<Side, string>;
}

export interface NbaPlay {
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

const jerseyKey = (side: Side, jersey: string | undefined) => {
  const j = String(jersey ?? "").trim().replace(/^0+(?=\d)/, "");
  return j ? `${side}|${j}` : "";
};

/**
 * League person ID -> general-feed athlete, matched on team side + jersey.
 * A jersey worn by two listed players on one side is ambiguous and left
 * unresolved rather than guessed.
 */
export function bridgeNbaRoster(box: { homeTeam?: NbaBoxTeam; awayTeam?: NbaBoxTeam }, espn: EspnRosterAthlete[]) {
  const espnByJersey = new Map<string, EspnRosterAthlete | null>();
  for (const a of espn) {
    const key = jerseyKey(a.side, a.jersey);
    if (!key) continue;
    espnByJersey.set(key, espnByJersey.has(key) ? null : a);
  }
  const people = new Map<number, NbaPerson>();
  const sideOfTeam = new Map<number, Side>();
  for (const side of ["home", "away"] as const) {
    const team = side === "home" ? box.homeTeam : box.awayTeam;
    if (team?.teamId) sideOfTeam.set(team.teamId, side);
    const counts = new Map<string, number>();
    for (const p of team?.players ?? []) {
      const key = jerseyKey(side, p.jerseyNum);
      if (key) counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    for (const p of team?.players ?? []) {
      if (!p.personId) continue;
      const key = jerseyKey(side, p.jerseyNum);
      const match = key && counts.get(key) === 1 ? espnByJersey.get(key) : undefined;
      const leagueName = [p.firstName, p.familyName].filter(Boolean).join(" ") || p.name || "";
      people.set(p.personId, { id: match?.id ?? null, name: match?.name || leagueName, side });
    }
  }
  return { people, sideOfTeam };
}

/** "PT08M14.00S" -> "8:14"; under a minute -> "45.2", as the general feed writes it. */
export function nbaClockDisplay(raw: string | undefined) {
  const m = /PT(\d+)M([\d.]+)S/.exec(raw ?? "");
  if (!m) return "";
  const minutes = Number(m[1]);
  const seconds = Number(m[2]);
  if (minutes === 0) return seconds === Math.floor(seconds) ? `${seconds}.0` : `${Math.floor(seconds * 10) / 10}`;
  return `${minutes}:${String(Math.floor(seconds)).padStart(2, "0")}`;
}

const ORDINAL = ["", "1st", "2nd", "3rd", "4th"];

/** "1st Quarter" … "4th Quarter", then "OT", "2OT" — the general feed's labels. */
export function nbaPeriodLabel(period: number) {
  if (period <= 0) return "";
  if (period <= 4) return `${ORDINAL[period]} Quarter`;
  const ot = period - 4;
  return ot === 1 ? "OT" : `${ot}OT`;
}

function endOfPeriodText(period: number) {
  if (period <= 4) return `End of the ${ORDINAL[period]} Quarter`;
  const ot = period - 4;
  return `End of the ${ot === 1 ? "1st" : ot === 2 ? "2nd" : ot === 3 ? "3rd" : `${ot}th`} Overtime`;
}

function startOfPeriodText(period: number) {
  if (period <= 4) return `Start of the ${ORDINAL[period]} Quarter`;
  const ot = period - 4;
  return `Start of the ${ot === 1 ? "1st" : ot === 2 ? "2nd" : ot === 3 ? "3rd" : `${ot}th`} Overtime`;
}

const cap = (s: string) => (s ? s[0]!.toUpperCase() + s.slice(1) : s);
const lower = (s: string | undefined) => (s ?? "").trim().toLowerCase();

/** Shot words in the general feed's style: "pullup jump shot", "driving layup", "alley oop dunk". */
function shotWords(a: NbaAction) {
  const sub = lower(a.subType);
  const kind =
    sub === "jump shot" ? "jump shot"
      : sub === "layup" ? "layup"
        : sub === "dunk" ? "dunk"
          : sub === "hook" ? "hook shot"
            : sub === "tip" || sub.includes("tip") ? "tip shot"
              : sub || "shot";
  const desc = lower(a.descriptor)
    .replace(/\bpullup\b/, "pullup")
    .replace(/alley-oop/, "alley oop")
    .replace(/step back/, "step back")
    .replace(/floating/, "floating");
  return [desc, kind].filter(Boolean).join(" ");
}

/** Court spot in the general feed's units, then 0-100 like the stored rows. */
function courtSpot(a: NbaAction) {
  if (a.xLegacy == null || a.yLegacy == null || !Number.isFinite(a.xLegacy) || !Number.isFinite(a.yLegacy)) {
    return { x: null, y: null };
  }
  // League feed: tenths of a foot from the hoop. General feed: feet across 0-50
  // and up the floor 0-47 from the baseline (the hoop sits 5.25 ft off it).
  const across = 25 + a.xLegacy / 10;
  const up = a.yLegacy / 10 + 5.25;
  if (across < 0 || across > 50 || up < 0 || up > 47) return { x: null, y: null };
  return { x: (across / 50) * 100, y: (up / 47) * 100 };
}

/** "1 of 2" from "Free Throw 1 of 2" / "1 of 2" / "Flagrant 2 of 2". */
function freeThrowCount(sub: string) {
  const m = /(\d)\s*of\s*(\d)/i.exec(sub);
  return m ? `${m[1]} of ${m[2]}` : "";
}

const isTeamOnly = (a: NbaAction) => !a.personId || (a.qualifiers ?? []).includes("team");

/**
 * Rewrite the league feed's actions into plays. Block, steal and
 * substitution-out actions are folded into the play they belong to, the way
 * the general feed lists them, so nothing shows twice.
 */
export function buildNbaPlays(actions: NbaAction[], ctx: NbaContext): NbaPlay[] {
  const ordered = [...actions]
    .filter((a) => typeof a.actionNumber === "number")
    .sort((a, b) => (a.orderNumber ?? a.actionNumber ?? 0) - (b.orderNumber ?? b.actionNumber ?? 0));

  const person = (id: number | undefined) => (id ? ctx.people.get(id) : undefined);
  const nameOf = (id: number | undefined, fallback?: string) => person(id)?.name || fallback || "";

  // Substitutions arrive as an "out" and an "in" action at the same stoppage.
  // Pair them per team and stoppage, in order, into one "X enters the game for Y".
  const outsByStop = new Map<string, number[]>();
  for (const a of ordered) {
    if (lower(a.actionType) === "substitution" && lower(a.subType) === "out" && a.personId) {
      const key = `${a.teamId}|${a.period}|${a.clock}`;
      outsByStop.set(key, [...(outsByStop.get(key) ?? []), a.personId]);
    }
  }

  let homeScore = 0;
  let awayScore = 0;
  const plays: NbaPlay[] = [];

  for (const a of ordered) {
    const type = lower(a.actionType);
    const sub = lower(a.subType);
    if (a.scoreHome != null && a.scoreHome !== "") homeScore = Number(a.scoreHome) || homeScore;
    if (a.scoreAway != null && a.scoreAway !== "") awayScore = Number(a.scoreAway) || awayScore;

    // Folded into the shot / turnover / "in" action instead.
    if (type === "block" || type === "steal") continue;
    if (type === "substitution" && sub === "out") continue;
    // Dead-ball team rebounds after a missed first free throw aren't plays.
    if (type === "rebound" && (a.qualifiers ?? []).includes("deadball")) continue;

    const side: Side | undefined = (a.teamId ? ctx.sideOfTeam.get(a.teamId) : undefined) ?? person(a.personId)?.side;
    const team = side ? ctx.codes[side] : "";
    const teamName = side ? ctx.names[side] || ctx.codes[side] : "";
    const lead = isTeamOnly(a) ? undefined : person(a.personId);
    const leadName = isTeamOnly(a) ? "" : nameOf(a.personId, a.playerNameI || a.playerName);
    const period = a.period ?? 0;

    let text = "";
    let playType = "";
    let shooting: boolean | null = false;
    let made: boolean | null = null;
    let distance: number | null = null;
    let value: number | null = null;
    let assist: string | null = null;
    let scoring = false;
    let turnover = false;
    let spot = { x: null as number | null, y: null as number | null };

    if (type === "2pt" || type === "3pt") {
      const three = type === "3pt";
      made = lower(a.shotResult) === "made";
      shooting = true;
      distance = typeof a.shotDistance === "number" && Number.isFinite(a.shotDistance) ? Math.round(a.shotDistance) : null;
      const feet = distance && distance > 0 ? `${distance}-foot ` : "";
      const words = `${feet}${three ? "three point " : ""}${shotWords(a)}`;
      const blocker = a.blockPersonId ? nameOf(a.blockPersonId) : "";
      if (!made && blocker) text = `${blocker} blocks ${leadName} 's ${words}`;
      else text = `${leadName} ${made ? "makes" : "misses"} ${words}`;
      if (made && a.assistPersonId) {
        assist = nameOf(a.assistPersonId);
        if (assist) text += ` (${assist} assists)`;
      }
      value = made ? (three ? 3 : 2) : 0;
      scoring = made;
      playType = cap(shotWords(a));
      spot = courtSpot(a);
    } else if (type === "freethrow") {
      made = lower(a.shotResult) === "made";
      shooting = true;
      const technical = /technical/.test(sub) ? "technical " : "";
      const flagrant = /flagrant/.test(sub) ? "flagrant " : "";
      const count = freeThrowCount(sub);
      text = `${leadName} ${made ? "makes" : "misses"} ${flagrant}${technical}free throw${count ? ` ${count}` : ""}`;
      value = made ? 1 : 0;
      scoring = made;
      playType = cap(`${flagrant}${technical}free throw${count ? ` - ${count}` : ""}`);
    } else if (type === "rebound") {
      const kind = sub === "offensive" ? "offensive" : "defensive";
      text = lead ? `${leadName} ${kind} rebound` : `${teamName} ${kind} team rebound`;
      playType = cap(`${kind} rebound`);
    } else if (type === "turnover") {
      const what = sub || "turnover";
      const stealer = a.stealPersonId ? nameOf(a.stealPersonId) : "";
      const plain = what === "bad pass" || what === "lost ball" ? what : `${what} turnover`;
      text = `${lead ? leadName : teamName} ${plain}`.trim();
      if (stealer) text += ` (${stealer} steals)`;
      // The general feed only flags turnovers it credits as steals.
      turnover = Boolean(stealer);
      playType = cap(/turnover/.test(what) ? what : `${what} turnover`);
    } else if (type === "foul") {
      const what = sub.replace(/-/g, " ").replace(/\bfoul\b/g, "").trim() || "personal";
      text = `${lead ? leadName : teamName} ${what} foul`.replace(/\s+/g, " ").trim();
      playType = cap(`${what} foul`);
    } else if (type === "violation") {
      const what = sub.replace(/-/g, " ").trim() || "violation";
      text = `${lead ? leadName : teamName} ${what}${/violation/.test(what) ? "" : " violation"}`.trim();
      playType = cap(`${what}${/violation/.test(what) ? "" : " violation"}`);
    } else if (type === "substitution") {
      const key = `${a.teamId}|${a.period}|${a.clock}`;
      const outs = outsByStop.get(key) ?? [];
      const out = outs.shift();
      outsByStop.set(key, outs);
      text = out ? `${leadName} enters the game for ${nameOf(out)}` : `${leadName} enters the game`;
      playType = "Substitution";
    } else if (type === "timeout") {
      const kind = sub === "full" ? "Full" : sub === "short" ? "Short" : sub === "mandatory" ? "Mandatory" : cap(sub);
      text = teamName ? `${teamName} ${kind ? `${kind} ` : ""}timeout`.trim() : "Official timeout";
      playType = sub === "official" || !teamName ? "Official Timeout" : `${kind ? `${kind} ` : ""}Timeout`.trim();
    } else if (type === "jumpball") {
      const won = nameOf(a.jumpBallWonPersonId);
      const lost = nameOf(a.jumpBallLostPersonId);
      const got = nameOf(a.jumpBallRecoverdPersonId, leadName);
      text = won && lost ? `${won} vs. ${lost}${got ? ` (${got} gains possession)` : ""}` : (a.description ?? "Jump ball");
      playType = "Jumpball";
    } else if (type === "period") {
      text = sub === "start" ? startOfPeriodText(period) : endOfPeriodText(period);
      playType = sub === "start" ? "Start Period" : "End Period";
    } else if (type === "game") {
      if (sub !== "end") continue;
      text = "End of Game";
      playType = "End Game";
    } else if (type === "instantreplay") {
      // "Instant Replay: Challenge (Overturn Ruling)" -> "Video review — call reversed (coach's challenge)"
      const desc = a.description ?? "";
      const ruling = /\(([^)]+)\)/.exec(desc)?.[1]?.toLowerCase() ?? "";
      const outcome = /overturn|revers/.test(ruling) ? "call reversed" : /support|stand|confirm/.test(ruling) ? "call stands" : "";
      const challenge = /challenge/i.test(`${sub} ${desc}`) ? `${teamName ? `${teamName} ` : ""}coach's challenge` : "";
      text = ["Video review", outcome ? `— ${outcome}` : "", challenge ? `(${challenge})` : ""].filter(Boolean).join(" ");
      playType = "Video Review";
    } else if (type === "ejection") {
      text = `${leadName || teamName} ejected`;
      playType = "Ejection";
    } else {
      // Instant replay, stoppages and anything new: the league's own sentence.
      text = (a.description ?? "").trim();
      playType = cap(type || "Play");
      if (!text) continue;
    }

    plays.push({
      sequence: a.actionNumber!,
      period,
      periodLabel: nbaPeriodLabel(period),
      clock: nbaClockDisplay(a.clock),
      team,
      playType,
      text: text.replace(/\s+/g, " ").trim(),
      isScoring: scoring,
      isTurnover: turnover,
      homeScore,
      awayScore,
      athleteId: lead?.id ?? null,
      athleteName: leadName || null,
      athleteRole: null,
      shootingPlay: shooting,
      shotMade: shooting ? made : null,
      shotDistance: distance,
      scoreValue: value,
      assistName: assist,
      coordX: spot.x,
      coordY: spot.y,
      wallclock: a.timeActual ?? null,
    });
  }
  return plays;
}
