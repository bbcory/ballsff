/**
 * Soccer match events (goals, cards, subs, shootout kicks) and team stat
 * summaries from ESPN's soccer scoreboard and summary feeds. Pure and
 * browser-safe: the server packs these into sport_games.events, the score
 * box shows scorers, the header draws the goal strip.
 */

export type SoccerEventKind =
  | "goal"
  | "own-goal"
  | "penalty-goal"
  | "missed-penalty"
  | "yellow"
  | "second-yellow"
  | "red"
  | "sub"
  | "shootout-goal"
  | "shootout-miss"
  | "var"
  | "other";

export interface SoccerEvent {
  /** "16'", "45'+2'", "90'+4'". */
  minute: string;
  /** Minute as a number for the strip and ordering (45+2 → 45.02). */
  at: number;
  kind: SoccerEventKind;
  side: "home" | "away" | "";
  /** Primary player first (scorer, carded player, player coming on). */
  players: string[];
  /** Feed athlete ids in the same order, when present. */
  ids?: string[];
}

interface RawDetail {
  type?: { text?: string; id?: string };
  clock?: { value?: number; displayValue?: string };
  team?: { id?: string };
  scoringPlay?: boolean;
  redCard?: boolean;
  yellowCard?: boolean;
  penaltyKick?: boolean;
  ownGoal?: boolean;
  shootout?: boolean;
  athletesInvolved?: RawAthlete[];
}

/** "45'+2'" → 45.02, "90'+10'" → 90.1, "67'" → 67; no display → minute from seconds. */
export function minuteValue(display: string | undefined, seconds?: number): number {
  const m = (display ?? "").match(/(\d+)'?\s*(?:\+\s*(\d+))?/);
  if (m) {
    const base = Number(m[1]);
    const extra = m[2] ? Number(m[2]) : 0;
    // Stoppage time sorts after the base minute but never past the next one.
    return base + Math.min(extra, 99) / 100;
  }
  return typeof seconds === "number" && Number.isFinite(seconds) ? Math.floor(seconds / 60) + 1 : 0;
}

function kindOf(d: RawDetail): SoccerEventKind {
  const t = (d.type?.text ?? "").toLowerCase();
  if (d.shootout) return d.scoringPlay || /goal|scored/.test(t) ? "shootout-goal" : "shootout-miss";
  if (d.ownGoal || /own goal/.test(t)) return "own-goal";
  if (d.scoringPlay && (d.penaltyKick || /penalty/.test(t))) return "penalty-goal";
  if (d.scoringPlay || /^goal/.test(t)) return "goal";
  if (/penalty/.test(t) && /(miss|saved|blocked)/.test(t)) return "missed-penalty";
  if (/second yellow|yellow.*red/.test(t)) return "second-yellow";
  if (d.redCard || /red card/.test(t)) return "red";
  if (d.yellowCard || /yellow/.test(t)) return "yellow";
  if (/substitut/.test(t)) return "sub";
  if (/var|video/.test(t)) return "var";
  return "other";
}

type RawAthlete = string | { id?: string; displayName?: string; shortName?: string; fullName?: string };

function playerName(p: RawAthlete): { name: string; id?: string } {
  if (typeof p === "string") return { name: p };
  const name = p?.displayName ?? p?.fullName ?? p?.shortName ?? "";
  return { name, ...(p?.id ? { id: String(p.id) } : {}) };
}

/** Scoreboard `competitions[0].details` → ordered events with sides resolved by team id. */
export function parseSoccerDetails(details: unknown, homeTeamId: string | undefined, awayTeamId: string | undefined): SoccerEvent[] {
  if (!Array.isArray(details)) return [];
  const out: SoccerEvent[] = [];
  for (const raw of details as RawDetail[]) {
    if (!raw || typeof raw !== "object") continue;
    const kind = kindOf(raw);
    if (kind === "other") continue;
    const teamId = raw.team?.id ? String(raw.team.id) : "";
    const side: SoccerEvent["side"] = teamId && teamId === homeTeamId ? "home" : teamId && teamId === awayTeamId ? "away" : "";
    const people = (raw.athletesInvolved ?? []).map(playerName).filter((p) => p.name);
    const minute = raw.clock?.displayValue ?? "";
    const ids = people.map((p) => p.id ?? "");
    out.push({
      minute,
      at: minuteValue(minute, raw.clock?.value),
      kind,
      side,
      players: people.map((p) => p.name),
      ...(ids.some(Boolean) ? { ids } : {}),
    });
  }
  return out.sort((a, b) => a.at - b.at);
}

const GOAL_KINDS: SoccerEventKind[] = ["goal", "own-goal", "penalty-goal"];
export const isGoal = (e: SoccerEvent) => GOAL_KINDS.includes(e.kind);

/**
 * Scorer lines for one side, one line per player: "Havertz 16', 52'",
 * "Saka 71' (P)", "Gabriel 34' (OG)". An own goal is credited to the side
 * that benefits, which ESPN already encodes as the scoring team.
 */
export function scorerLines(events: SoccerEvent[], side: "home" | "away"): string[] {
  const byPlayer = new Map<string, string[]>();
  for (const e of events) {
    if (!isGoal(e) || e.side !== side) continue;
    const name = shortName(e.players[0] ?? "");
    if (!name) continue;
    const tag = e.kind === "penalty-goal" ? " (P)" : e.kind === "own-goal" ? " (OG)" : "";
    const list = byPlayer.get(name) ?? [];
    list.push(`${e.minute}${tag}`);
    byPlayer.set(name, list);
  }
  return [...byPlayer.entries()].map(([name, mins]) => `${name} ${mins.join(", ")}`);
}

/** Red cards (incl. second yellows) shown on a side. */
export function redCards(events: SoccerEvent[], side: "home" | "away"): number {
  return events.filter((e) => e.side === side && (e.kind === "red" || e.kind === "second-yellow")).length;
}

/** Penalty shootout score when one happened: { home, away }. */
export function shootoutScore(events: SoccerEvent[]): { home: number; away: number } | null {
  const kicks = events.filter((e) => e.kind === "shootout-goal" || e.kind === "shootout-miss");
  if (kicks.length === 0) return null;
  return {
    home: kicks.filter((e) => e.side === "home" && e.kind === "shootout-goal").length,
    away: kicks.filter((e) => e.side === "away" && e.kind === "shootout-goal").length,
  };
}

/** "Bukayo Saka" → "Saka"; "Vinícius Júnior" stays readable; single names unchanged. */
export function shortName(full: string): string {
  const parts = full.trim().split(/\s+/);
  if (parts.length <= 1) return full.trim();
  const last = parts[parts.length - 1]!;
  // "Júnior", "Jr." read wrong alone; keep the name before them.
  if (/^(j[uú]nior|jr\.?|filho|neto)$/i.test(last) && parts.length >= 2) return `${parts[parts.length - 2]} ${last}`;
  // "van Dijk", "de Bruyne", "dos Santos": keep lowercase particles before the surname.
  let i = parts.length - 1;
  while (i > 1 && /^(van|von|de|da|di|do|dos|das|del|della|der|den|le|la|ter|ten|al|el|bin|ibn)$/i.test(parts[i - 1]!)) i -= 1;
  return parts.slice(i).join(" ");
}

/** "LLWWW" → newest-last array of W/D/L, max 5. */
export function parseForm(form: unknown): Array<"W" | "D" | "L"> {
  if (typeof form !== "string") return [];
  return form
    .toUpperCase()
    .split("")
    .filter((c): c is "W" | "D" | "L" => c === "W" || c === "D" || c === "L")
    .slice(-5);
}

/** Compact live strip for score boxes: "56% poss · 17-9 shots · 6-2 on target". */
export function soccerStatLine(
  home: Array<{ name?: string; displayValue?: string }> | undefined,
  away: Array<{ name?: string; displayValue?: string }> | undefined,
): string {
  const v = (list: typeof home, name: string) => list?.find((s) => s.name === name)?.displayValue ?? "";
  const poss = v(home, "possessionPct");
  const hs = v(home, "totalShots");
  const as = v(away, "totalShots");
  const hot = v(home, "shotsOnTarget");
  const aot = v(away, "shotsOnTarget");
  const parts: string[] = [];
  if (poss) parts.push(`${Math.round(Number(poss))}% poss`);
  if (hs || as) parts.push(`Shots ${hs || 0}-${as || 0}`);
  if (hot || aot) parts.push(`On target ${hot || 0}-${aot || 0}`);
  return parts.join(" · ");
}

/** Where an event sits on a 0–100 strip covering 90 minutes (120 with extra time). */
export function stripPct(at: number, extraTime: boolean): number {
  const span = extraTime ? 120 : 90;
  return Math.max(0, Math.min(100, (Math.min(at, span) / span) * 100));
}

/* ------------------------------------------------------------ lineups */

export interface SoccerRosterEntry {
  athlete?: { id?: string; displayName?: string; shortName?: string; headshot?: { href?: string } | string };
  position?: { abbreviation?: string; name?: string };
  jersey?: string;
  starter?: boolean;
  subbedIn?: boolean | { didSub?: boolean };
  subbedOut?: boolean | { didSub?: boolean };
  formationPlace?: string | number;
  stats?: Array<{ name?: string; abbreviation?: string; value?: number; displayValue?: string }>;
}

export interface SoccerRoster {
  homeAway?: string;
  formation?: string;
  team?: { abbreviation?: string; id?: string };
  roster?: SoccerRosterEntry[];
}

/** Player table in the shape the box score screen draws (one per team and role). */
export interface SoccerTable {
  team: string;
  title: string;
  columns: string[];
  rows: Array<{ athleteId: string; name: string; detail: string; headshot: string; starter: boolean; values: string[] }>;
  totals: string[];
}

const OUTFIELD: Array<[string, string]> = [
  ["G", "totalGoals"],
  ["A", "goalAssists"],
  ["SH", "totalShots"],
  ["SOT", "shotsOnTarget"],
  ["FC", "foulsCommitted"],
  ["FS", "foulsSuffered"],
  ["OFF", "offsides"],
  ["YC", "yellowCards"],
  ["RC", "redCards"],
];
const KEEPER: Array<[string, string]> = [
  ["SV", "saves"],
  ["GA", "goalsConceded"],
  ["SHF", "shotsFaced"],
  ["YC", "yellowCards"],
  ["RC", "redCards"],
];

const subbed = (v: SoccerRosterEntry["subbedIn"]) => (typeof v === "object" ? Boolean(v?.didSub) : Boolean(v));
const statNum = (e: SoccerRosterEntry, name: string) => {
  const s = e.stats?.find((x) => x.name === name);
  if (!s) return null;
  const n = Number(s.value ?? s.displayValue);
  return Number.isFinite(n) ? n : null;
};
export const isKeeper = (e: SoccerRosterEntry) => /^(g|gk|goalkeeper)$/i.test(e.position?.abbreviation ?? e.position?.name ?? "");
/** Appeared in the match: started, came on, or the feed counts an appearance. */
export const appeared = (e: SoccerRosterEntry) => Boolean(e.starter) || subbed(e.subbedIn) || (statNum(e, "appearances") ?? 0) > 0;

/** ESPN summary `rosters` → Outfield and Goalkeeper tables per team, away first. */
export function soccerRosterTables(rosters: SoccerRoster[] | undefined): SoccerTable[] {
  if (!rosters?.length) return [];
  const ordered = [...rosters].sort((a, b) => (a.homeAway === "away" ? -1 : b.homeAway === "away" ? 1 : 0));
  const tables: SoccerTable[] = [];
  for (const r of ordered) {
    const team = r.team?.abbreviation ?? "";
    const players = (r.roster ?? []).filter((e) => e.athlete?.id && appeared(e));
    for (const [title, cols, pick] of [
      ["Outfield", OUTFIELD, (e: SoccerRosterEntry) => !isKeeper(e)],
      ["Goalkeeper", KEEPER, isKeeper],
    ] as const) {
      const list = players.filter(pick);
      if (list.length === 0) continue;
      // Starters first in formation order, then substitutes.
      list.sort((a, b) => Number(Boolean(b.starter)) - Number(Boolean(a.starter)) || Number(a.formationPlace ?? 99) - Number(b.formationPlace ?? 99));
      const rows = list.map((e) => {
        const head = e.athlete?.headshot;
        const tags = [e.position?.abbreviation ?? "", !e.starter && subbed(e.subbedIn) ? "Sub" : "", e.starter && subbed(e.subbedOut) ? "Off" : ""].filter(Boolean);
        return {
          athleteId: String(e.athlete?.id ?? ""),
          name: e.athlete?.shortName ?? e.athlete?.displayName ?? "",
          detail: tags.join(" · "),
          headshot: typeof head === "string" ? head : head?.href ?? "",
          starter: Boolean(e.starter),
          values: cols.map(([, name]) => {
            const n = statNum(e, name);
            return n == null ? "0" : String(n);
          }),
        };
      });
      const totals = cols.map((_, i) => String(rows.reduce((sum, row) => sum + (Number(row.values[i]) || 0), 0)));
      tables.push({ team, title, columns: cols.map(([label]) => label), rows, totals });
    }
  }
  return tables;
}

/** Starting XI in formation order with positions, plus who came on and went off. */
export interface SoccerLineup {
  side: "home" | "away" | "";
  team: string;
  formation: string;
  starters: Array<{ id: string; name: string; jersey: string; position: string; place: number; off: boolean }>;
  subs: Array<{ id: string; name: string; jersey: string; position: string }>;
}

export function soccerLineups(rosters: SoccerRoster[] | undefined): SoccerLineup[] {
  return (rosters ?? []).map((r) => {
    const entries = r.roster ?? [];
    const starters = entries
      .filter((e) => e.starter)
      .map((e) => ({
        id: String(e.athlete?.id ?? ""),
        name: e.athlete?.shortName ?? e.athlete?.displayName ?? "",
        jersey: e.jersey ?? "",
        position: e.position?.abbreviation ?? "",
        place: Number(e.formationPlace ?? 0) || 0,
        off: subbed(e.subbedOut),
      }))
      .sort((a, b) => a.place - b.place);
    const subs = entries
      .filter((e) => !e.starter && subbed(e.subbedIn))
      .map((e) => ({ id: String(e.athlete?.id ?? ""), name: e.athlete?.shortName ?? e.athlete?.displayName ?? "", jersey: e.jersey ?? "", position: e.position?.abbreviation ?? "" }));
    const side: SoccerLineup["side"] = r.homeAway === "home" ? "home" : r.homeAway === "away" ? "away" : "";
    return { side, team: r.team?.abbreviation ?? "", formation: r.formation ?? "", starters, subs };
  });
}

/**
 * Formation rows for a pitch drawing: "4-3-3" → [[GK], [4 defenders], [3], [3]],
 * filled from starters in formation order (place 1 = keeper). Unknown or
 * mismatched formations fall back to grouping by position letter.
 */
export function formationRows<T extends { position: string; place: number }>(formation: string, starters: T[]): T[][] {
  const lines = formation.split("-").map((n) => Number(n)).filter((n) => Number.isFinite(n) && n > 0);
  const sorted = [...starters].sort((a, b) => a.place - b.place);
  if (lines.length >= 2 && lines.reduce((a, b) => a + b, 0) === sorted.length - 1) {
    const rows: T[][] = [sorted.slice(0, 1)];
    let i = 1;
    for (const n of lines) {
      rows.push(sorted.slice(i, i + n));
      i += n;
    }
    return rows;
  }
  const by = (re: RegExp) => sorted.filter((p) => re.test(p.position));
  return [by(/^G/i), by(/^(D|CD|CB|LB|RB|WB|LWB|RWB|SW)/i), by(/^(M|DM|CM|AM|LM|RM)/i), by(/^(F|S|W|ST|CF|LW|RW)/i)].filter((r) => r.length > 0);
}

/* -------------------------------------------------------------- feed + shots */

/**
 * ESPN's soccer play list carries every touch (1,400+ per match: passes,
 * throw-ins, tackles). The feed keeps the moments a viewer follows: goals,
 * shots, saves, cards, subs, penalties, VAR, offsides, corners and the
 * match state (kickoff, half time, full time).
 */
export function isSoccerFeedPlay(type: string, text = ""): boolean {
  const t = type.toLowerCase().trim();
  if (!t) return /goal!|penalty|card|substitution/i.test(text);
  if (/goal kick|assists? shot|pass|throw|tackle|touch|aerial|interception|clear|dispossess|take on|out$|^out|ball recovery|keeper sweeper|delay|free kick|foul$|^foul|cross|block(ed)? pass|challenge|error/.test(t)) return false;
  return /goal|shot|attempt|save|card|substitut|penalty|var|video|offside|corner|kickoff|kick off|half|full time|end regular|start|extra time|shootout|disallowed/.test(t);
}

/** PostgREST filter for the same set when reading stored soccer plays (older matches stored every touch). */
export const SOCCER_FEED_OR = [
  "play_type.ilike.*goal*",
  "play_type.ilike.*shot*",
  "play_type.ilike.*attempt*",
  "play_type.ilike.*save*",
  "play_type.ilike.*card*",
  "play_type.ilike.*substitut*",
  "play_type.ilike.*penalty*",
  "play_type.ilike.*var*",
  "play_type.ilike.*offside*",
  "play_type.ilike.*corner*",
  "play_type.ilike.*kick*off*",
  "play_type.ilike.*half*",
  "play_type.ilike.*full time*",
  "play_type.ilike.*end regular*",
  "play_type.ilike.*start*",
  "play_type.ilike.*shootout*",
].join(",");

export type ShotResult = "goal" | "on" | "off" | "blocked";

export interface SoccerShot {
  /** 0–100 along the pitch with each side attacking its own end (away left, home right). */
  x: number;
  y: number;
  side: "home" | "away";
  result: ShotResult;
  minute: string;
  name: string;
}

/** Shots for the map. Both teams' coordinates arrive attacking toward x=100; away shots are mirrored left. */
export function soccerShots(
  plays: ReadonlyArray<{ playType: string; text: string; team: string; clock: string; coordX?: number | null | undefined; coordY?: number | null | undefined; athleteName?: string | undefined; isScoring?: boolean | undefined }>,
  homeCode: string,
  awayCode: string,
): SoccerShot[] {
  const out: SoccerShot[] = [];
  for (const p of plays) {
    const t = p.playType.toLowerCase();
    if (p.coordX == null || p.coordY == null) continue;
    if (!/shot|goal|attempt|save|penalty/.test(t) || /goal kick|assist/.test(t)) continue;
    const side = p.team === homeCode ? "home" : p.team === awayCode ? "away" : null;
    if (!side) continue;
    const result: ShotResult = p.isScoring || /^goal|penalty - scored|own goal/.test(t)
      ? "goal"
      : /on target|saved|save/.test(t) ? "on" : /blocked/.test(t) ? "blocked" : "off";
    const x = Math.max(0, Math.min(100, p.coordX));
    out.push({ x: side === "home" ? x : 100 - x, y: Math.max(0, Math.min(100, p.coordY)), side, result, minute: p.clock, name: p.athleteName ?? "" });
  }
  return out;
}
