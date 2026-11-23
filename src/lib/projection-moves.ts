/**
 * Projection moves (pure; tested in tests/projection-moves.test.ts).
 *
 * Every player's projection for the coming week is saved before the week's
 * first kickoff ("before") and again after Sunday's games ("after", Monday
 * 12 AM ET). Players whose game is still to come (Monday night) stay pending
 * until the Tuesday rollover. Each league scores both copies with its own
 * rules through selectWeeklyProjection, so the numbers match My Team.
 *
 * The "why" lines are built only from real data: his game this week, his
 * earlier games, injury tags before and after, and which parts of the model
 * moved (matchup, teammate injuries, quarterback, outside projections,
 * forecast). Wording rules (Cory): no filler, no repeated openings across a
 * roster, every sentence carries a number or a name worked out here, and no
 * betting language.
 */
import type { StatLine } from "./scoring";

// ---------------------------------------------------------------------------
// Timing (Eastern time)
// ---------------------------------------------------------------------------

const ET = "America/New_York";

function etParts(at: Date) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: ET, weekday: "short", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false,
  }).formatToParts(at);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return { weekday: get("weekday"), y: Number(get("year")), m: Number(get("month")), d: Number(get("day")), h: Number(get("hour")) % 24, min: Number(get("minute")) };
}

/** Epoch ms of 12:00 AM Eastern on the Eastern calendar day of `at`. */
export function etMidnight(at: Date): number {
  const p = etParts(at);
  // 12 AM Eastern is 05:00 UTC in winter and 04:00 UTC in summer.
  for (const off of [5, 4]) {
    const t = Date.UTC(p.y, p.m - 1, p.d, off, 0, 0);
    const q = etParts(new Date(t));
    if (q.h === 0 && q.min === 0 && q.d === p.d) return t;
  }
  return Date.UTC(p.y, p.m - 1, p.d, 5, 0, 0);
}

export interface GameTime { home: string; away: string; status: string; kickoff: string | null }

/** Before the week's first kickoff: the "before" copy of next week can still be taken. */
export function beforeOpen(games: GameTime[], now: Date): boolean {
  const kicks = games.flatMap((g) => (g.kickoff ? [Date.parse(g.kickoff)] : [])).filter(Number.isFinite);
  if (!kicks.length) return false;
  return now.getTime() < Math.min(...kicks);
}

/**
 * Monday's update: due from 12 AM Eastern on Monday once every game that kicked
 * off before Monday is final. Returns the teams still to play (pending), or null
 * when it isn't time yet.
 */
export function mondayDue(games: GameTime[], now: Date): { pending: string[] } | null {
  if (etParts(now).weekday !== "Mon" || !games.length) return null;
  const cutoff = etMidnight(now);
  const early = games.filter((g) => g.kickoff && Date.parse(g.kickoff) < cutoff);
  if (!early.length) return null;
  if (early.some((g) => g.status !== "post")) return null;
  const pending = games.filter((g) => g.status !== "post").flatMap((g) => [g.home, g.away]);
  return { pending: [...new Set(pending)] };
}

// ---------------------------------------------------------------------------
// Facts and summaries
// ---------------------------------------------------------------------------

export interface WeekLine {
  week: number;
  played: boolean;
  points: number;
  targets: number;
  carries: number;
  passAttempts: number;
  snapShare: number;
  stats: StatLine;
}

export interface MoveFacts {
  id: string;
  name: string;
  position: string;
  /** The week just played (W); the projection is for W + 1. */
  week: number;
  before: number | null;
  after: number;
  pending: boolean;
  byeNext: boolean;
  opponent: string;
  injuryBefore: string;
  injuryAfter: string;
  /** His team had a game in week W. */
  teamPlayed: boolean;
  /** Week W, when he has a row. */
  game: WeekLine | null;
  /** Earlier weeks this season (before W), oldest first. */
  earlier: WeekLine[];
  /** Model parts: after minus before (keys from the projection's contributions). */
  drivers: Record<string, number>;
  /** Model notes present now that weren't Thursday. */
  newNotes: string[];
}

const r1 = (n: number) => Math.round(n * 10) / 10;
const f1 = (n: number) => r1(n).toFixed(1);
const signed = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(r1(n)).toFixed(1)}`;
const avg = (xs: number[]) => (xs.length ? xs.reduce((t, x) => t + x, 0) / xs.length : 0);
const n0 = (s: StatLine | undefined, k: string) => Math.round(Number(s?.[k] ?? 0));
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export function lastName(name: string) {
  const parts = name.trim().split(/\s+/);
  const tail = parts[parts.length - 1] ?? name;
  return /^(jr\.?|sr\.?|ii|iii|iv|v)$/i.test(tail) && parts.length > 2 ? (parts[parts.length - 2] ?? tail) : tail;
}

const OUT = /^(O|OUT|INACTIVE|IR|D|DOUBTFUL|PUP|NFI|SUS|SUSP|SUSPENDED|DNR)$/i;
const tagName = (s: string) => {
  const t = s.trim().toUpperCase();
  if (t === "O" || t === "OUT" || t === "INACTIVE") return "Out";
  if (t === "IR") return "on IR";
  if (t === "D" || t === "DOUBTFUL") return "Doubtful";
  if (t === "Q" || t === "QUESTIONABLE") return "Questionable";
  if (/^SUS/.test(t)) return "suspended";
  if (t === "PUP" || t === "NFI") return t;
  return t ? t.toLowerCase() : "";
};

/** One-line stat line for his week: "9 catches, 131 yds, 1 TD". */
export function gameLine(position: string, s: StatLine): string {
  const td = n0(s, "rush_td") + n0(s, "rec_td");
  const parts: string[] = [];
  if (position === "QB") {
    parts.push(`${n0(s, "pass_yd")} passing yds`, plural(n0(s, "pass_td"), "TD"));
    if (n0(s, "pass_int")) parts.push(plural(n0(s, "pass_int"), "INT"));
    if (n0(s, "rush_yd") >= 20) parts.push(`${n0(s, "rush_yd")} rushing yds`);
    if (n0(s, "rush_td")) parts.push(`${plural(n0(s, "rush_td"), "rushing TD")}`);
    return parts.join(", ");
  }
  if (position === "RB") {
    parts.push(`${plural(n0(s, "rush_att"), "carry", "carries")} for ${n0(s, "rush_yd")} yds`);
    if (n0(s, "rec")) parts.push(n0(s, "rec_yd") >= 5 ? `${plural(n0(s, "rec"), "catch", "catches")} for ${n0(s, "rec_yd")} yds` : plural(n0(s, "rec"), "catch", "catches"));
  } else if (position === "WR" || position === "TE") {
    parts.push(`${plural(n0(s, "rec"), "catch", "catches")} for ${n0(s, "rec_yd")} yds`);
    if (n0(s, "rush_yd") >= 15) parts.push(`${n0(s, "rush_yd")} rushing yds`);
  } else return "";
  if (td) parts.push(plural(td, "TD"));
  return parts.join(", ");
}

/** "his most since Week 4" / "his most this season" for a usage number. */
function mostSince(value: number, earlier: WeekLine[], pick: (w: WeekLine) => number): string | null {
  const played = earlier.filter((w) => w.played);
  if (played.length < 3) return null;
  if (value > Math.max(...played.map(pick))) return "his most this season";
  const last = [...played].reverse().find((w) => pick(w) >= value);
  if (!last) return null;
  return played.filter((w) => w.week > last.week).length >= 2 ? `his most since Week ${last.week}` : null;
}

function fewestSince(value: number, earlier: WeekLine[], pick: (w: WeekLine) => number): string | null {
  const played = earlier.filter((w) => w.played);
  if (played.length < 3) return null;
  if (value < Math.min(...played.map(pick))) return "his fewest this season";
  return null;
}

/** Simple string hash for a stable wording pick. */
function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

interface WordPick { key: string; text: string }

/** Choose a wording: stable for this player and week, skipping openings already used on this roster. */
function choose(seed: string, options: WordPick[], used: Set<string>): string {
  const start = hash(seed) % options.length;
  for (let i = 0; i < options.length; i++) {
    const o = options[(start + i) % options.length]!;
    if (!used.has(o.key)) { used.add(o.key); return o.text; }
  }
  return options[start]!.text;
}

const MATCHUP_KEYS = ["matchup", "style", "slot", "pace", "pressure", "routes", "trench", "oppCap", "volume"];
const sumKeys = (d: Record<string, number>, keys: string[]) => keys.reduce((t, k) => t + (d[k] ?? 0), 0);

/** The sentence about his game this week, or null when there's nothing worth saying. */
function gameSentence(f: MoveFacts, used: Set<string>): string | null {
  const wk = `Week ${f.week}`;
  const seed = `${f.id}:${f.week}`;
  if (!f.teamPlayed) return `His team was on bye in ${wk}, so nothing new came from a game.`;
  const g = f.game;
  const earlierPlayed = f.earlier.filter((w) => w.played);
  if (!g || !g.played) {
    return choose(seed + ":dnp", [
      { key: "dnp1", text: `Didn't play in ${wk}.` },
      { key: "dnp2", text: `Sat out ${wk}.` },
    ], used);
  }
  const base = avg(earlierPlayed.map((w) => w.points));
  const line = gameLine(f.position, g.stats);
  const lineText = line ? ` on ${line}` : "";
  const opts: WordPick[] = [];
  const big = earlierPlayed.length >= 2 && (g.points - base >= Math.max(5, base * 0.35));
  const dud = earlierPlayed.length >= 2 && (base - g.points >= Math.max(5, base * 0.35));
  if (big) {
    opts.push(
      { key: "big1", text: `Scored ${f1(g.points)} in ${wk}${lineText}, against ${f1(base)} a game before that.` },
      { key: "big2", text: `${wk} was a big one: ${f1(g.points)}${lineText} (he'd averaged ${f1(base)}).` },
      { key: "big3", text: `Put up ${f1(g.points)}${lineText} in ${wk}, well over his ${f1(base)} average.` },
    );
  } else if (dud) {
    opts.push(
      { key: "dud1", text: `Managed ${f1(g.points)} in ${wk}${lineText}, down from ${f1(base)} a game.` },
      { key: "dud2", text: `A quiet ${wk}: ${f1(g.points)}${lineText}, after ${f1(base)} a game before.` },
      { key: "dud3", text: `Only ${f1(g.points)} in ${wk}${lineText}; he'd been at ${f1(base)} a game.` },
    );
  }
  // Usage carries the story even when the points didn't. At most two items, most telling first.
  type Item = { count: string; note: string | null; avgText: string };
  const items: Item[] = [];
  const usageItem = (label: [string, string], pick: (w: WeekLine) => number, min: number) => {
    const prior = avg(earlierPlayed.map(pick));
    const value = pick(g);
    if (earlierPlayed.length < 2 || Math.abs(value - prior) < min) return;
    const up = value > prior;
    const note = up ? mostSince(value, f.earlier, pick) : fewestSince(value, f.earlier, pick);
    items.push({ count: `${up ? "" : "just "}${plural(value, label[0], label[1])}`, note, avgText: `${f1(prior)} a game before` });
  };
  if (f.position === "RB") usageItem(["carry", "carries"], (w) => w.carries, 4);
  if (f.position === "WR" || f.position === "TE" || f.position === "RB") usageItem(["target", "targets"], (w) => w.targets, 3);
  if (g.snapShare > 0 && earlierPlayed.some((w) => w.snapShare > 0)) {
    const prior = avg(earlierPlayed.filter((w) => w.snapShare > 0).map((w) => w.snapShare));
    if (Math.abs(g.snapShare - prior) >= 0.12) items.push({ count: `${Math.round(g.snapShare * 100)}% of snaps`, note: null, avgText: `${Math.round(prior * 100)}% before` });
  }
  const two = items.slice(0, 2);
  let usageText = "";
  if (two.length === 2 && two[0]!.note && two[0]!.note === two[1]!.note) {
    usageText = `${two[0]!.count} and ${two[1]!.count.replace(/^just /, "")}, both ${two[0]!.note}`;
  } else {
    usageText = two.map((i) => `${i.count}${i.note ? `, ${i.note}` : ` (${i.avgText})`}`).join(two.some((i) => i.note) ? "; " : " and ");
  }
  const usage = usageText ? [usageText] : [];
  if (opts.length) {
    const text = choose(seed + ":game", opts, used);
    return usage.length ? `${text} He had ${usage.join(" and ")}.` : text;
  }
  if (usage.length) {
    const u = usage.join(" and ");
    return choose(seed + ":use", [
      { key: "use1", text: `${wk} brought ${u}.` },
      { key: "use2", text: `In ${wk} he had ${u}.` },
      { key: "use3", text: `His role moved in ${wk}: ${u}.` },
    ], used);
  }
  return null;
}

/** The sentence about which part of the model moved him, or null. */
function modelSentence(f: MoveFacts, used: Set<string>): string | null {
  const next = `Week ${f.week + 1}`;
  const seed = `${f.id}:${f.week}:m`;
  const up = f.before === null ? f.after > 0 : f.after >= f.before;
  // Teammate injury: the hand-off note names who left the work.
  const handoff = f.newNotes.map((n) => /from (.+?)'s lost work/.exec(n)?.[1]).find(Boolean);
  if (handoff && (f.drivers["handoff"] ?? 0) > 0.2) {
    return choose(seed + ":h", [
      { key: "h1", text: `He's also in line for ${handoff}'s work while ${lastName(handoff)} is out.` },
      { key: "h2", text: `${lastName(handoff)} being out sends more of the work his way.` },
    ], used);
  }
  const qb = (f.drivers["qb"] ?? 0) + (f.drivers["qbSwitch"] ?? 0);
  if (Math.abs(qb) >= 0.4) {
    return qb > 0 ? `The quarterback situation on his team now helps his number for ${next}.` : `The quarterback change on his team pulls his ${next} number down.`;
  }
  if (f.newNotes.some((n) => /Role change: projected as a backup/.test(n))) return `He's now projected as a backup for ${next}.`;
  const matchup = sumKeys(f.drivers, MATCHUP_KEYS);
  const market = f.drivers["market"] ?? 0;
  const script = (f.drivers["gameScript"] ?? 0);
  const weather = f.drivers["weather"] ?? 0;
  const weatherNote = f.newNotes.find((n) => /^Wind \d+ mph|Rain or snow/.test(n));
  const parts = [
    { k: "matchup", v: matchup },
    { k: "market", v: market },
    { k: "script", v: script },
    { k: "weather", v: weather },
  ].filter((p) => Math.abs(p.v) >= 0.3).sort((a, b) => Math.abs(b.v) - Math.abs(a.v));
  const top = parts[0];
  if (!top) return null;
  const opp = f.opponent ? f.opponent.toUpperCase() : "";
  if (top.k === "matchup" && opp) {
    return choose(seed + ":mu", [
      { key: "mu1", text: `The ${next} matchup with ${opp} looks ${top.v > 0 ? "better" : "tougher"} for him than it did Thursday.` },
      { key: "mu2", text: `${opp} grades as a ${top.v > 0 ? "softer" : "harder"} ${next} matchup after this week's games.` },
    ], used);
  }
  if (top.k === "market") {
    const same = (top.v > 0) === up;
    return same
      ? choose(seed + ":mk", [
          { key: "mk1", text: `Outside projections moved him ${top.v > 0 ? "up" : "down"} for ${next} too.` },
          { key: "mk2", text: `Other projections for ${next} went the same way.` },
        ], used)
      : `Outside projections for ${next} went the other way, which kept the move smaller.`;
  }
  if (top.k === "weather" && weatherNote) return `The ${next} forecast now shows ${weatherNote.toLowerCase().replace("rain or snow in the forecast", "rain or snow")}.`;
  if (top.k === "script" && opp) return `The ${next} game against ${opp} now looks ${top.v > 0 ? "higher" : "lower"}-scoring for his team.`;
  return null;
}

/** Two or three short sentences on why his projection moved. */
export function moveSummary(f: MoveFacts, used: Set<string> = new Set()): string[] {
  const next = `Week ${f.week + 1}`;
  if (f.pending) return [`His team plays Monday night; his ${next} update lands at the Tuesday rollover.`];
  if (f.byeNext) return [`On bye in ${next}, so he projects 0.`];
  if (f.before === null) return [`New to the projections since Thursday: ${f1(f.after)} for ${next}.`];
  const out: string[] = [];
  const was = f.injuryBefore.trim(), now = f.injuryAfter.trim();
  if (was.toUpperCase() !== now.toUpperCase()) {
    if (OUT.test(now)) out.push(`Now ${tagName(now)}, so he projects 0 for ${next}.`);
    else if (OUT.test(was) && !now) out.push(`Off the injury report after being ${tagName(was)}, so his full ${next} number is back.`);
    else if (now) out.push(`Picked up a ${tagName(now)} tag, which trims his ${next} number.`);
    else out.push(`No longer listed ${tagName(was)}, so the injury trim is gone.`);
  }
  if (!(OUT.test(now) && out.length)) {
    const game = gameSentence(f, used);
    if (game) out.push(game);
    const model = modelSentence(f, used);
    if (model) out.push(model);
  }
  const move = f.after - f.before;
  if (!out.length) {
    out.push(Math.abs(move) < 0.5
      ? `Held steady for ${next}: ${f1(f.before)} to ${f1(f.after)}.`
      : `${next} moved ${signed(move)} (${f1(f.before)} to ${f1(f.after)}) on small changes across his inputs.`);
  }
  return out.slice(0, 3);
}

// ---------------------------------------------------------------------------
// Sorting for the screen
// ---------------------------------------------------------------------------

export interface MoveRow { id: string; before: number | null; after: number; pending: boolean }

/** Biggest moves first (either way), pending and unchanged-at-zero players last. */
export function sortMoves<T extends MoveRow>(rows: T[]): T[] {
  const rank = (r: T) => (r.pending ? 2 : r.before === null || (r.before === 0 && r.after === 0) ? 1 : 0);
  return [...rows].sort((a, b) => rank(a) - rank(b) || Math.abs(b.after - (b.before ?? b.after)) - Math.abs(a.after - (a.before ?? a.after)) || b.after - a.after);
}

/** Net change across the roster, counting only players with both numbers. */
export function netMove(rows: MoveRow[]): number {
  return r1(rows.reduce((t, r) => t + (r.pending || r.before === null ? 0 : r.after - r.before), 0));
}

// ---------------------------------------------------------------------------
// Screen shapes (shared with the client)
// ---------------------------------------------------------------------------

export interface MovePlayer {
  id: string;
  name: string;
  position: string;
  team: string;
  opponent: string;
  headshot: string | null;
  before: number | null;
  after: number;
  pending: boolean;
  bye: boolean;
  injury: string;
  why: string[];
}

export interface ProjectionMoves {
  ready: boolean;
  /** The week the projections are for. */
  week: number;
  /** Only when ready. */
  afterAt?: string;
  final?: boolean;
  /** Next week hasn't kicked off yet: worth a card on the home screen. */
  fresh?: boolean;
  teamId?: string | null;
  teamName?: string;
  net?: number;
  players?: MovePlayer[];
  /** Not ready: when the next update lands. */
  waitingFor?: "before" | "monday";
}
