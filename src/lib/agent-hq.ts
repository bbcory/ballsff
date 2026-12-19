/**
 * Agent HQ (Site Admin → /admin/hq): which background job belongs to which
 * "agent", and the rules that turn job runs, nightly check results, app errors
 * and screen timings into each agent's state. Pure (tested): no database code.
 *
 * Read-only by design. Nothing here runs a job, sends a push or calls a paid
 * API; it only describes work the app already does. Every threshold lives in
 * HQ_RULES so it can be tuned in one place.
 */
import { playerDiffText, type PlayerDiff } from "./scoring-check";
import { EXPECTED_JOBS } from "./health-alerts";
import type { SpeedRow } from "./perf-summary";
import { assistantList, type HqFix } from "./agent-assistant";
export type { HqFix } from "./agent-assistant";

export type AgentId =
  | "gm" | "assistant" | "speed" | "cache" | "errors" | "stat" | "race" | "feed" | "commish" | "release"
  | "bug" | "injury" | "cards" | "content" | "feedback" | "janitor" | "notes" | "sec" | "audit" | "economy"
  | "rankings" | "broker" | "pickrace" | "rookies" | "playoffs" | "activity" | "orphan" | "stream" | "posts" | "ratings" | "welcome" | "recap" | "projgrade" | "depth" | "balance";

/** Working = healthy and busy. Flag = something needs a look. Failed = a job's last run errored. Idle = nothing due. On call = button only. */
export type AgentState = "working" | "flag" | "failed" | "idle" | "oncall";
export type JobState = "ok" | "running" | "failed" | "late" | "waiting" | "norecord";

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY_MS = 24 * HOUR;

export const HQ_RULES = {
  /** A job is never called stopped before it has been silent this long. */
  minSilenceMs: 10 * MIN,
  /** ...and a missed run is always called out once it is this overdue. */
  maxSilenceMs: 2 * HOUR,
  /** An agent counts as busy when one of its jobs ran, or is due, within this window. */
  busyWindowMs: 15 * MIN,
  /** My Team vs Lab: this many players apart is a flag (the Health screen turns red at the same count). */
  projectionFlagAt: 5,
  /** A locked-out request open this long is a flag. */
  lockedOutMs: 24 * HOUR,
  /** A health push counts as still open for this long (the push repeats hourly while the problem lasts). */
  alertOpenMs: 65 * MIN,
  /** Jobs at least this far apart count as a "report" when they finish (the agent walks it to the GM). */
  reportGapMs: 30 * MIN,
  /** Only jobs the clock runs at least this often may be run by hand or re-run automatically: the scheduler would run them again soon anyway. */
  runGapMs: 2 * HOUR,
  /** A run record nobody schedules any more is dropped from view after this long. */
  retiredMs: 7 * DAY_MS,
  /** An error that first appeared in the last day is a flag from this many hits. */
  errorNewHits: 3,
  /** An older error is a flag at this many hits in a day, when that is also errorSpikeTimes its daily average over the week before. */
  errorSpikeHits: 10,
  errorSpikeTimes: 5,
} as const;

/* ------------------------------------------------------------------ cron */

export interface CronSpec { min: boolean[]; hour: boolean[]; dom: boolean[]; mon: boolean[]; dow: boolean[]; domAny: boolean; dowAny: boolean }

function cronField(src: string, lo: number, hi: number): boolean[] {
  const out = new Array<boolean>(hi + 1).fill(false);
  for (const part of src.split(",")) {
    const [range = "*", stepRaw] = part.split("/");
    const step = stepRaw === undefined ? 1 : Number(stepRaw);
    let a = lo;
    let b = hi;
    if (range !== "*") {
      const [x = "", y] = range.split("-");
      a = Number(x);
      b = y === undefined ? (stepRaw === undefined ? a : hi) : Number(y);
    }
    if (![a, b, step].every(Number.isInteger) || step < 1 || a < lo || b > hi || a > b) throw new Error(`Bad cron field "${src}"`);
    for (let v = a; v <= b; v += step) out[v] = true;
  }
  return out;
}

/** Five-field cron (minute hour day-of-month month day-of-week), UTC, as pg_cron reads it. */
export function parseCron(expr: string): CronSpec {
  const f = expr.trim().split(/\s+/);
  if (f.length !== 5) throw new Error(`Bad cron "${expr}"`);
  const [m = "", h = "", dom = "", mon = "", dowRaw = ""] = f;
  const dow7 = cronField(dowRaw, 0, 7);
  const dow = dow7.slice(0, 7);
  if (dow7[7]) dow[0] = true; // 7 is also Sunday
  return { min: cronField(m, 0, 59), hour: cronField(h, 0, 23), dom: cronField(dom, 1, 31), mon: cronField(mon, 1, 12), dow, domAny: dom === "*", dowAny: dowRaw === "*" };
}

function dayOk(s: CronSpec, d: Date): boolean {
  if (!s.mon[d.getUTCMonth() + 1]) return false;
  const byDom = Boolean(s.dom[d.getUTCDate()]);
  const byDow = Boolean(s.dow[d.getUTCDay()]);
  if (s.domAny && s.dowAny) return true;
  if (s.domAny) return byDow;
  if (s.dowAny) return byDom;
  return byDom || byDow; // cron's rule when both are restricted
}

const DAY = 24 * HOUR;
/** Search limit: a schedule that fires at all fires within a year. */
const SCAN = 400 * 24 * 60;

/** The latest scheduled minute at or before `at` (ms), or null. */
export function prevFire(s: CronSpec, at: number): number | null {
  let t = Math.floor(at / MIN) * MIN;
  for (let i = 0; i < SCAN; i += 1) {
    const d = new Date(t);
    if (!dayOk(s, d)) { t = Math.floor(t / DAY) * DAY - MIN; continue; }
    if (!s.hour[d.getUTCHours()]) { t = Math.floor(t / HOUR) * HOUR - MIN; continue; }
    if (s.min[d.getUTCMinutes()]) return t;
    t -= MIN;
  }
  return null;
}

/** The first scheduled minute after `at` (ms), or null. */
export function nextFire(s: CronSpec, at: number): number | null {
  let t = Math.floor(at / MIN) * MIN + MIN;
  for (let i = 0; i < SCAN; i += 1) {
    const d = new Date(t);
    if (!dayOk(s, d)) { t = Math.floor(t / DAY) * DAY + DAY; continue; }
    if (!s.hour[d.getUTCHours()]) { t = Math.floor(t / HOUR) * HOUR + HOUR; continue; }
    if (s.min[d.getUTCMinutes()]) return t;
    t += MIN;
  }
  return null;
}

const latest = (xs: Array<number | null>): number | null => xs.reduce<number | null>((m, x) => (x !== null && (m === null || x > m) ? x : m), null);
const earliest = (xs: Array<number | null>): number | null => xs.reduce<number | null>((m, x) => (x !== null && (m === null || x < m) ? x : m), null);

/* ---------------------------------------------------------------- roster */

export interface HqLink {
  label: string; to: string; find?: string;
  /** Search params for the screen (e.g. a trade offer filled in). Only links the state handed out are opened. */
  search?: Record<string, string>;
}

export interface AgentDef {
  id: AgentId;
  name: string;
  /** What it really does in the app today, in plain words. */
  what: string;
  /** Runs only from a button. */
  onCall?: true;
  /** Not connected to real data yet: what it is waiting on. */
  pending?: string;
  links: HqLink[];
}

const JOBS_LINK: HqLink = { label: "Background jobs", to: "/admin/health", find: "Background jobs" };

export const HQ_AGENTS: AgentDef[] = [
  { id: "gm", name: "The GM", what: "Holds every open flag in one place. Runs the health check that pushes you when a job fails, a job stops or live scores go stale.", links: [{ label: "Health", to: "/admin/health" }] },
  { id: "assistant", name: "GM’s Assistant", what: "Reads the GM's open flags and says what he'd do about each. Tick the ones you want and he does them all at once. Anything that needs your judgment stays with you, and he says why.", links: [] },
  { id: "speed", name: "Speed Scout", what: "Reads the tap-to-numbers timings your fantasy screens send from real phones. Fantasy screens only.", links: [{ label: "Speed", to: "/admin/health", find: "Speed" }] },
  { id: "cache", name: "Cache Warmer", what: "Builds the heavy stuff before anyone opens it: trade value boards, projections and the Lab's data, and every fantasy screen right before Sunday, Thursday and Monday kickoffs.", links: [JOBS_LINK] },
  { id: "errors", name: "Error Watcher", what: "Counts the errors real phones hit, by screen, and sends the daily error push.", links: [{ label: "App errors", to: "/admin/health", find: "App errors" }] },
  { id: "stat", name: "Stat Checker", what: "Checks last week's team scores against ESPN every night, and carries ESPN trades, pickups and lineup changes into the linked league.", links: [{ label: "Scores vs ESPN", to: "/admin/health", find: "Scores vs ESPN" }] },
  { id: "race", name: "Race Auditor", what: "Checks every night that My Team and the Lab show the same projection, and watches projections and league records during the week.", links: [{ label: "My Team vs Lab", to: "/admin/health", find: "My Team vs Lab projections" }] },
  { id: "feed", name: "Feed Health", what: "Keeps live scores, events, live fantasy and the other sports' feeds updating.", links: [{ label: "Data sources", to: "/admin/health", find: "Data sources" }] },
  { id: "commish", name: "Commish Assistant", what: "Runs the league upkeep: draft clock, waivers, lineup reminders, weekly league work and the Tuesday switchover.", links: [{ label: "Week switchover", to: "/admin/health", find: "Football week switchover" }] },
  { id: "release", name: "Release Checker", what: "Reports tests, the type check and launch code size after each push to main.", pending: "Not connected yet. Needs the GitHub secrets HQ_URL and HQ_JOB_TOKEN.", links: [] },
  { id: "bug", name: "Bug Detective", what: "Packs up any of the day's errors (message, screen, device, stack, when it started) to paste into a Claude chat that can read the code. Free, and only when you tap it.", onCall: true, links: [{ label: "App errors", to: "/admin/health", find: "App errors" }] },
  { id: "injury", name: "Injury Desk", what: "Pulls news and injury reports every minute. On game days writes a ready X post for each fantasy starter ruled out, with who to grab next.", links: [{ label: "Injury desk", to: "/admin/injuries" }] },
  { id: "cards", name: "Card Desk", what: "Settles finished games every 5 minutes: card XP, Moment drops, predictions and BB Score slates.", links: [{ label: "Cards", to: "/admin/cards" }] },
  { id: "content", name: "Content Studio", what: "Keeps the content calendar planned, publishes approved X posts, sends the automatic Discord posts and turns big nights into Big moment drafts.", links: [{ label: "Creator Studio", to: "/admin/creator" }] },
  { id: "feedback", name: "Feedback Desk", what: "Counts the feedback and support requests waiting on you, and drafts a reply for each open request for you to send.", links: [{ label: "Feedback", to: "/admin/feedback" }] },
  { id: "janitor", name: "Data Janitor", what: "Runs the nightly cleanup and clears old job logs.", links: [JOBS_LINK] },
  { id: "notes", name: "Patch Notes", what: "Every week writes a What's New draft from the newest features no note has covered, for you to read and publish.", links: [{ label: "What's New", to: "/admin/whats-new" }] },
  { id: "sec", name: "Security", what: "Sweeps each night for new admin or creator grants and rate-limit spikes. Counts only.", pending: "First sweep runs in the nightly cleanup.", links: [] },
  { id: "audit", name: "League Auditor", what: "Checks each night that every football league's standings add up: no finished game missing a score, old weeks locked, no team booked twice, no player on two rosters.", pending: "First check runs in the nightly cleanup.", links: [{ label: "Leagues", to: "/admin/leagues" }] },
  { id: "economy", name: "Card Economist", what: "Watches the BB Points paid out, big single-account days, balances below zero, numbered cards past their print run and pulls against the shown odds.", pending: "First check runs in the nightly cleanup.", links: [{ label: "Cards", to: "/admin/cards" }] },
  { id: "rankings", name: "Rankings Desk", what: "Every Tuesday rebuilds this week's, rest-of-season and dynasty (superflex and 1QB) rankings, compares them with last week and writes a ready post for each board.", pending: "First boards come with Tuesday's weekly run.", links: [{ label: "Rankings", to: "/lab/rankings" }] },
  { id: "broker", name: "Trade Broker", what: "Every Tuesday scans your dynasty league for trades that fit your window and the other team's, and fills each offer in on Trades for you to send.", pending: "First offers come with Tuesday's weekly run.", links: [{ label: "Trades", to: "/trades" }] },
  { id: "pickrace", name: "Pick Race Agent", what: "Every night says where your first-round pick projects in the race to the 1.01, how the week moved it and who is around you.", pending: "First update runs in the nightly cleanup.", links: [{ label: "the race", to: "/pick-race" }] },
  { id: "rookies", name: "Rookie Scout", what: "Every night logs the latest games of the top 60 prospects in the next NFL class and the week's board risers and fallers.", pending: "First report runs in the nightly cleanup.", links: [{ label: "Prospects", to: "/prospects" }] },
  { id: "playoffs", name: "Playoff Planner", what: "Weeks 15 to 18: reminds each league's commissioner to start a Playoff League, tracks who joined and checks the field and draft are ready.", pending: "First check runs in the nightly cleanup.", links: [] },
  { id: "activity", name: "Manager Watch", what: "Flags managers who haven't set a lineup or made a move in two weeks, with a friendly check-in ready to send.", pending: "First check runs in the nightly cleanup.", links: [] },
  { id: "orphan", name: "Orphan Manager", what: "Before each Sunday's games sets the best legal lineup for teams nobody manages, benching anyone ruled out. Every move is logged.", pending: "First run is before Sunday's games.", links: [] },
  { id: "stream", name: "Stream Producer", what: "Every week builds a run sheet for your TikTok lives: the week's toughest start/sit calls, waiver adds and trade questions, with the numbers to show.", pending: "First run sheet comes with Tuesday's weekly run.", links: [{ label: "the Lab", to: "/lab" }] },
  { id: "posts", name: "Post Desk", what: "The Post Agent: plans 4 X posts and 5 TikToks a day (2 of them informative), writes and fact-checks them, renders them on GitHub and posts through Buffer. No approvals; one summary push a night.", pending: "Runs every 30 minutes on the content-plan schedule.", links: [{ label: "Post Agent", to: "/admin/posts" }] },
  { id: "ratings", name: "Ratings Asker", what: "Asks members who are having a good moment (a win, a big pull, a trivia win) to rate the app, never mid-task and at most once every 90 days.", pending: "Counts start once the first member is asked.", links: [] },
  { id: "welcome", name: "Welcome Agent", what: "Checks each new member joined a league and opened a pack within a day, nudges them if not, and tells you who is new and who stuck.", pending: "First check runs in the nightly cleanup.", links: [] },
  { id: "recap", name: "Recap Writer", what: "Writes a league's weekly recap from the app's own numbers, ready to post. Free: no AI call.", pending: "First recap comes with Tuesday's weekly run.", links: [] },
  { id: "projgrade", name: "Projection Grader", what: "Every Tuesday grades last week's projections against what happened, by position, next to Sleeper's, and says where the model won and lost.", pending: "First grade comes with Tuesday's weekly run.", links: [] },
  { id: "depth", name: "Depth Chart Keeper", what: "Every Tuesday rebuilds each NFL team's depth chart from the last weeks' snaps and touches, and flags new starters.", pending: "First chart comes with Tuesday's weekly run.", links: [] },
  { id: "balance", name: "Jump In Tester", what: "After each push to main, plays a batch of bot Jump In downs on GitHub and checks completions, yards, sacks and picks stay in their ranges.", pending: "Not connected yet. Needs the GitHub secrets HQ_URL and HQ_JOB_TOKEN.", links: [{ label: "Rebuild", to: "/rebuild" }] },
];

export interface JobDef {
  /** The name its runs are recorded under (job_locks.job). For a job that keeps no record: its schedule name. */
  job: string;
  agent: AgentId;
  label: string;
  /** pg_cron schedules, UTC (docs/move/cron-jobs.sql). Empty = started by another job, not by the clock. */
  crons: string[];
  /** False = it does not record its runs, so there is nothing to judge (today only the plain-SQL job log purge). */
  recorded: boolean;
  /** Longest normal silence when it is longer than the schedule suggests. */
  quietMs?: number;
  /** Never run by hand or re-run automatically, however often it is scheduled (it pushes members, or spends a paid budget). */
  noRun?: true;
  /** The endpoint and body the scheduler calls, when they differ from /api/public/hooks/<job> with an empty body. */
  hook?: { path: string; body?: Record<string, string> };
}

const j = (agent: AgentId, job: string, label: string, crons: string[], extra: Partial<Pick<JobDef, "recorded" | "quietMs" | "noRun" | "hook">> = {}): JobDef => ({ agent, job, label, crons, recorded: true, ...extra });
const NO = { recorded: false } as const;

export const HQ_JOBS: JobDef[] = [
  j("gm", "health-alerts", "Health check and alert pushes", ["*/5 * * * *"]),

  j("cache", "value-board-warm", "Trade value boards", ["17 */2 * * *"]),
  j("cache", "refresh-qb-splits", "QB splits data", ["*/10 * * * *"]),
  j("cache", "refresh-pff-nfl", "PFF sync (NFL)", ["*/10 11-12 * * 2,3"], { noRun: true }),
  j("cache", "refresh-pff-ncaa", "PFF sync (college)", ["24 10 * * *"]),
  j("cache", "refresh-prospects", "Prospect data", ["6,16,26,36,46,56 * * * *"]),
  j("cache", "pbp-kicking-backfill", "Kicking data backfill", []),
  j("cache", "rebuild-projections-daily", "Daily projection rebuild", ["30 11 * * *"]),

  j("errors", "error-digest", "Daily error push", ["13 13 * * *"]),

  j("stat", "espn-sweep", "ESPN moves into the linked league", ["3,13,23,33,43,53 * * * *"]),

  j("race", "projection-watch", "Projection drop alerts", ["7,37 * * * 0,1,3,4,5,6"], { noRun: true }),
  j("race", "record-watch", "League record watch", ["*/10 * * * *"]),
  j("race", "win-history-tick", "Win chance readings", ["*/10 * * * *"]),

  j("feed", "refresh-scores", "Live scores", ["* * * * *"]),
  j("feed", "refresh-events", "NASCAR, F1, golf and tennis", ["* * * * *"]),
  j("feed", "refresh-alerts", "Lock-screen live activities", ["1-58/3 * * * *"]),
  // With no NFL game on it only records a run about every 14 minutes (job-idle.server ranWithin).
  j("feed", "refresh-live", "Live fantasy (NFL)", ["*/2 * * * *"], { quietMs: 20 * MIN }),
  j("feed", "refresh-hoops-intel", "ESPN basketball intel", ["7,27,47 * * * *"]),
  j("feed", "refresh-ufc-rankings", "UFC rankings", ["15 */4 * * *"]),
  j("feed", "refresh-nba-fantasy", "Basketball fantasy feed", ["*/5 * * * *"]),
  j("feed", "refresh-nba-players", "Basketball player pool", ["15 9 * * *"]),
  j("feed", "refresh-mlb-fantasy", "Baseball fantasy feed", ["3-59/5 * * * *"]),
  j("feed", "refresh-mlb-players", "Baseball player pool", ["35 9 * * *"]),
  j("feed", "refresh-nhl-fantasy", "Hockey fantasy feed", ["1-59/5 * * * *"]),
  j("feed", "refresh-nhl-players", "Hockey player pool", ["25 9 * * *"]),
  j("feed", "refresh-ncaaf-fantasy", "College football feed", ["20 * * * 4,5,6,0"]),
  j("feed", "refresh-ncaaf-players", "College player pool", ["45 9 * * 1"]),
  j("feed", "refresh-standings", "Nightly standings", ["5 5 * * *"]),

  j("commish", "draft-clock", "Draft clock", ["* * * * *"]),
  j("commish", "league-weekly", "Weekly league work", ["*/5 * * * *"]),
  j("commish", "process-waivers", "Waivers", ["*/15 * * * *"]),
  j("commish", "waiver-digest", "Tuesday waiver tips", ["41 0,1 * * 3"]),
  j("commish", "refresh-reminders", "Lineup and trade reminders", ["7-52/15 * * * *"]),
  j("commish", "nfl-week-rollover", "Tuesday week switchover", ["*/10 * * * *"], { hook: { path: "/api/public/hooks/nfl-week-rollover", body: { mode: "rollover" } } }),
  j("commish", "nfl-week-touchup", "6 AM touch-up and weekly rankings", ["20 * * * *", "5 10,11 * * 2"], { hook: { path: "/api/public/hooks/nfl-week-rollover", body: { mode: "touchup" } } }),
  j("commish", "weekly-rankings", "Weekly player rankings", []),
  j("commish", "lab-alerts", "Lab alerts for outside teams", ["7,27,47 * * * *"], { noRun: true }),

  j("gm", "agent-desks", "Working desks (one desk a turn)", ["*/5 * * * *"], { noRun: true }),
  j("injury", "refresh-news", "News and injury reports", ["* * * * *", "* 0-4 * * 1,2,5", "* 21-23 * * 1,4", "* 15-23 * * 0"]),

  j("cards", "refresh-grading", "Game settlement, card XP and Moment drops", ["2-57/5 * * * *"]),

  j("posts", "content-plan", "Post Agent: plan, write, hand off", ["11,41 * * * *"]),
  j("content", "discord-auto", "Discord posts", ["* * * * *"]),
  j("posts", "social-publish", "Post Agent: Buffer hand-off", ["*/2 * * * *"]),
  j("content", "moment-watch", "Big moment drafts", ["3,13,23,33,43,53 * * * *"]),

  j("janitor", "cleanup-nightly", "Nightly cleanup", ["17 9 * * *"]),
  j("janitor", "purge-job-logs", "Old job log purge", ["17 4 * * *"], NO),
];

/** Schedule names in the database that record their runs under another name. */
export const CRON_ALIASES: Record<string, string> = {
  "gameday-injuries-late": "refresh-news",
  "gameday-injuries-prime": "refresh-news",
  "gameday-injuries-sun": "refresh-news",
  "refresh-news-all-week": "refresh-news",
  "refresh-fantasy-live": "refresh-live",
  "refresh-live-alerts": "refresh-alerts",
  "refresh-live-scores": "refresh-scores",
  "weekly-player-rankings": "nfl-week-touchup",
};

/** Run records named per season or sport (not on the clock): which agent shows them. */
const PREFIX_JOBS: Array<{ prefix: string; agent: AgentId; label: string }> = [
  { prefix: "lab-usage-extra-", agent: "cache", label: "Snaps and red zone data" },
  { prefix: "market-roster-", agent: "cache", label: "Roster % from ESPN" },
];
/** Rate gates for old public endpoints share the table; they are not jobs. */
const IGNORED = /^public-gate:/;

/* ----------------------------------------------------------------- shapes */

export interface JobRunRow { job: string; last_run_at: string | null; last_duration_ms: number | null; last_result: string | null; locked_until: string | null }
/** One row of client_errors: an error on a screen on one day. The extras feed the error rules and the evidence pack. */
export interface ErrorRow { message: string; route: string; count: number; last_seen: string; first_seen?: string | null; stack?: string | null; user_agent?: string | null }
/** What a nightly check or an outside report leaves in site_settings as agent_report:<agent>. */
export interface AgentReport {
  at?: string; line?: string; stats?: HqStat[];
  flags?: Array<{ key: string; title: string; body: string; link?: HqLink }>;
  /** Work the agent did that is ready to use: a post, an offer, a run sheet, a draft (shown as Copy buttons). */
  packs?: Array<{ key: string; title: string; text: string; link?: HqLink }>;
}

/** `null` for a part means that read failed; the HQ says so instead of guessing. */
export interface HqInput {
  jobs: JobRunRow[] | null;
  /** site_settings rows by key (only the keys the HQ asks for): the nightly checks, agent_acks and agent_report:<agent>. */
  settings: Record<string, unknown> | null;
  /** App errors seen in the last 8 days; the last day's rows are the ones the Health screen lists. */
  errors: ErrorRow[] | null;
  /** The Health screen's Speed rows for the last 24 hours (undefined = not loaded yet, null = could not be read). */
  speed: SpeedRow[] | null | undefined;
  /** Open locked-out requests, oldest first. */
  lockedOut: Array<{ created_at: string }> | null;
  /** Feedback not looked at yet. */
  feedbackNew: number | null;
  /** When the last What's New note was published (null = never). */
  lastNoteAt: string | null | undefined;
}

export interface HqJob {
  job: string;
  label: string;
  state: JobState;
  lastRun: string | null;
  ms: number | null;
  next: string | null;
  /** Its runs are far enough apart to count as a report when one finishes. */
  report: boolean;
  /** The error text of a failed run. */
  error?: string;
  /** The site admin may run it by hand (under its lease). */
  run?: true;
}

export interface HqFlag {
  key: string;
  agent: AgentId;
  /** "failed" = a job's last run errored; it clears by itself on the next good run. */
  kind: "flag" | "failed";
  title: string;
  body: string;
  link?: HqLink;
  /** The job it is about, when that job may be run by hand. */
  run?: string;
  /** When the admin marked it handled (it then stops counting until it clears or changes). */
  handledAt?: string;
}
/** An error with everything a Claude chat needs to look for its cause, as text to copy. */
export interface HqPack {
  key: string; title: string; text: string;
  /** Button word: "Copy evidence" for errors and score gaps (default), "Copy" for a ready post, offer or draft. */
  verb?: string;
  /** A screen this pack is about (an offer filled in on Trades, the content calendar…). */
  link?: HqLink;
  /** The agent whose card offers it. None = an app error (Error Watcher and Bug Detective). */
  agent?: AgentId;
}
export interface HqStat { label: string; value: string; /** ISO time the page shows as "3 min ago". */ at?: string }

export interface HqAgent {
  id: AgentId;
  name: string;
  what: string;
  state: AgentState;
  /** One line for the nameplate. */
  line: string;
  /** Set while the agent is not connected to real data yet. */
  pending?: string;
  stats: HqStat[];
  jobs: HqJob[];
  /** Open flags. */
  flags: HqFlag[];
  /** Flags marked handled that are still true. */
  handled: HqFlag[];
  links: HqLink[];
}

/** `text` reads on after the agent's name: "Cache Warmer" + " finished: Trade value boards". */
export interface HqEvent { at: string; agent: AgentId; text: string }

export interface HqState {
  at: string;
  agents: HqAgent[];
  /** Every open flag, newest agent order: the GM's inbox. */
  flags: HqFlag[];
  /** needs = every open flag, failed runs included. */
  totals: { agents: number; working: number; flags: number; failed: number; needs: number; jobsTracked: number; jobsOnTime: number; jobsNoRecord: number };
  /** Evidence packs for the day's top errors (Error Watcher and Bug Detective hand these out). */
  packs: HqPack[];
  /** Latest finished runs and checks, newest first. */
  events: HqEvent[];
  /** The GM's Assistant's list: what he would do about each open flag, or why it is yours (agent-assistant.ts). */
  fixes: HqFix[];
  /** Reads that failed this time; the page shows a stale banner when this is not empty. */
  gaps: string[];
}

/* ------------------------------------------------------------------ rules */

const iso = (t: number | null) => (t === null ? null : new Date(t).toISOString());
const ms = (s: string | null | undefined) => (s ? Date.parse(s) : NaN);
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

const SPECS = new Map<string, CronSpec[]>();
function specsOf(def: JobDef): CronSpec[] {
  let s = SPECS.get(def.job);
  if (!s) { s = def.crons.map(parseCron); SPECS.set(def.job, s); }
  return s;
}

/** How long a job may be silent before it counts as stopped. */
export function allowedSilenceMs(def: JobDef, now: number): number {
  const fixed = EXPECTED_JOBS[def.job] ?? def.quietMs;
  if (fixed !== undefined) return fixed;
  const specs = specsOf(def);
  const prev = latest(specs.map((s) => prevFire(s, now)));
  const next = earliest(specs.map((s) => nextFire(s, now)));
  const gap = prev !== null && next !== null ? next - prev : HQ_RULES.maxSilenceMs;
  return Math.min(HQ_RULES.maxSilenceMs, Math.max(HQ_RULES.minSilenceMs, 2 * gap));
}

/** One job's state from its run record. `row` undefined = it has never recorded a run here. */
export function jobView(def: JobDef, row: JobRunRow | undefined, now: number): HqJob {
  const specs = specsOf(def);
  const next = specs.length ? earliest(specs.map((s) => nextFire(s, now))) : null;
  const prev = specs.length ? latest(specs.map((s) => prevFire(s, now))) : null;
  const report = specs.length === 0 || (prev !== null && next !== null && next - prev >= HQ_RULES.reportGapMs);
  const canRun = def.recorded && !def.noRun && prev !== null && next !== null && next - prev <= HQ_RULES.runGapMs;
  const base = { job: def.job, label: def.label, lastRun: row?.last_run_at ?? null, ms: row?.last_duration_ms ?? null, next: iso(next), report, ...(canRun ? { run: true as const } : {}) };
  if (!def.recorded) return { ...base, state: "norecord", lastRun: null, ms: null };
  if (row?.locked_until && ms(row.locked_until) > now) return { ...base, state: "running" };
  if (!row?.last_run_at) return { ...base, state: "waiting" };
  if (row.last_result && row.last_result !== "ok") return { ...base, state: "failed", error: row.last_result.slice(0, 200) };
  if (specs.length) {
    // The latest scheduled run that is old enough to have finished: if nothing finished since, it stopped.
    const due = latest(specs.map((s) => prevFire(s, now - allowedSilenceMs(def, now))));
    if (due !== null && ms(row.last_run_at) < due) return { ...base, state: "late" };
  }
  return { ...base, state: "ok" };
}

function ago(now: number, at: number): string {
  const m = Math.max(0, Math.round((now - at) / MIN));
  if (m < 90) return plural(m, "minute");
  const h = Math.round(m / 60);
  if (h < 48) return plural(h, "hour");
  return plural(Math.floor(h / 24), "day");
}

const secs = (n: number) => `${(n / 1000).toFixed(2)}s`;

interface ScoringCheck {
  week?: number; checkedAt?: string; compared?: number;
  diffs?: Array<{ teamName?: string; ours?: number; espn?: number; diff?: number }>;
  /** Player by player for the teams that are off (scoring-check.server scoringPlayers). */
  players?: Array<{ teamName?: string; error?: string; diffs?: PlayerDiff[] }>;
}
interface ProjectionCheck { week?: number; checkedAt?: string; compared?: number; total?: number }
interface Rollover { week?: number; rolledAt?: string | null; errors?: string[] }

const asObj = <T>(v: unknown): T | null => (v && typeof v === "object" && !Array.isArray(v) ? (v as T) : null);

/**
 * Where a hand-run (or an automatic re-run) of a job goes: the same endpoint and body the scheduler uses.
 * Null for anything the clock doesn't already run at least every two hours, and for jobs marked noRun.
 */
export function runTarget(job: string, now: number): { path: string; body: Record<string, string> } | null {
  const def = HQ_JOBS.find((d) => d.job === job);
  if (!def || !jobView(def, undefined, now).run) return null;
  return { path: def.hook?.path ?? `/api/public/hooks/${def.job}`, body: def.hook?.body ?? {} };
}

/**
 * Stat Checker's player view of an ESPN mismatch: the biggest gaps across the teams that are off,
 * how many players differ, and an evidence pack (each gap with BB's itemised points) for a code fix.
 */
export function scoringPlayerView(sc: ScoringCheck): { top: PlayerDiff[]; players: number; pack: HqPack | null } {
  const teams = Array.isArray(sc.players) ? sc.players.filter((x) => x && typeof x === "object") : [];
  const all = teams.flatMap((x) => (Array.isArray(x.diffs) ? x.diffs : []).filter((d) => d && typeof d.name === "string" && typeof d.diff === "number"));
  const top = [...all].sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff));
  if (!teams.length) return { top, players: 0, pack: null };
  const lines: string[] = [
    `BB Sports: week ${sc.week} fantasy scores in the featured (ESPN-linked) league don't match ESPN. Find which scoring rule differs in the repo bbcory/ballsff and propose a fix.`,
    "",
    "Team totals (ours vs ESPN):",
    ...(sc.diffs ?? []).slice(0, 10).map((d) => `- ${d.teamName ?? "Team"}: ${d.ours ?? "?"} vs ${d.espn ?? "?"} (${typeof d.diff === "number" && d.diff > 0 ? "+" : ""}${d.diff ?? "?"})`),
    "",
    "Starters that differ (matched by ESPN id):",
  ];
  for (const x of teams) {
    lines.push(`${x.teamName ?? "Team"}:${x.error ? ` could not compare (${x.error})` : ""}`);
    for (const d of (x.diffs ?? []).slice(0, 6)) {
      lines.push(`- ${playerDiffText(d)}`);
      if (d.parts?.length) lines.push(`  our breakdown: ${d.parts.map((p) => `${p.label} ${p.value} = ${p.points}`).join(", ")}`.slice(0, 400));
    }
  }
  lines.push("", "Scoring lives in src/lib/scoring.ts and the league's rules come from ESPN via src/lib/espn-scoring.ts. Say which stat rule explains each gap, and what you could not verify.");
  return { top, players: all.length, pack: { key: `scoring:${sc.week}`, title: `Week ${sc.week} vs ESPN`, text: lines.join("\n"), agent: "stat" } };
}

/** Small stable id for an error (message + screen), so a flag keeps its key from one read to the next. */
function errorId(message: string, route: string): string {
  let h = 5381;
  for (const ch of `${message}|${route}`) h = ((h << 5) + h + ch.charCodeAt(0)) >>> 0;
  return h.toString(36);
}

export interface ErrorWatch { total: number; kinds: number; topRoute: string | null; flags: Array<Omit<HqFlag, "agent" | "kind">>; packs: HqPack[] }

/**
 * Error Watcher's rules over 8 days of app errors. The day's totals count the same rows Health lists
 * (last seen within 24 hours). A flag is an error that started today and keeps happening, or an older
 * one running far above its own week.
 */
export function errorWatch(rows: ErrorRow[], now: number): ErrorWatch {
  const dayAgo = now - DAY_MS;
  const groups = new Map<string, { message: string; route: string; day: number; week: number; first: number; last: number; stack: string; agent: string }>();
  for (const r of rows) {
    const k = `${r.message}\u0000${r.route}`;
    const g = groups.get(k) ?? groups.set(k, { message: r.message, route: r.route, day: 0, week: 0, first: Infinity, last: 0, stack: "", agent: "" }).get(k)!;
    const last = ms(r.last_seen);
    const first = ms(r.first_seen ?? r.last_seen);
    if (last >= dayAgo) g.day += r.count; else g.week += r.count;
    if (Number.isFinite(first) && first < g.first) g.first = first;
    if (Number.isFinite(last) && last > g.last) { g.last = last; if (r.stack) g.stack = r.stack; if (r.user_agent) g.agent = r.user_agent; }
  }
  const today = [...groups.values()].filter((g) => g.day > 0).sort((a, b) => b.day - a.day);
  const byRoute = new Map<string, number>();
  for (const g of today) byRoute.set(g.route, (byRoute.get(g.route) ?? 0) + g.day);
  const top = [...byRoute].sort((a, b) => b[1] - a[1])[0];
  const link: HqLink = { label: "App errors", to: "/admin/health", find: "App errors" };
  const flags: ErrorWatch["flags"] = [];
  for (const g of today) {
    const where = g.route || "an unknown screen";
    if (g.first >= dayAgo && g.day >= HQ_RULES.errorNewHits) {
      flags.push({ key: `error-new:${errorId(g.message, g.route)}`, title: `New error on ${where}`, body: `${plural(g.day, "hit")} since it first appeared ${ago(now, g.first)} ago: ${g.message.slice(0, 120)}`, link });
    } else if (g.first < dayAgo && g.day >= HQ_RULES.errorSpikeHits && g.day >= HQ_RULES.errorSpikeTimes * (g.week / 7)) {
      flags.push({ key: `error-spike:${errorId(g.message, g.route)}`, title: `Error spiking on ${where}`, body: `${plural(g.day, "hit")} in the last day against ${(g.week / 7).toFixed(1)} a day over the week before: ${g.message.slice(0, 120)}`, link });
    }
  }
  const packs = today.slice(0, 5).map((g) => ({
    key: errorId(g.message, g.route),
    title: `${g.message.slice(0, 60)} (${g.route || "unknown screen"})`,
    text: [
      "BB Sports app error: find the cause in the repo bbcory/ballsff and propose a fix.",
      "",
      `Error: ${g.message}`,
      `Screen: ${g.route || "unknown"}`,
      `Hits: ${g.day} in the last 24 hours, ${g.day + g.week} in the last 8 days`,
      `First seen: ${Number.isFinite(g.first) ? new Date(g.first).toISOString() : "unknown"}`,
      `Last seen: ${new Date(g.last).toISOString()}`,
      `Device: ${g.agent || "not recorded"}`,
      "",
      "Stack:",
      g.stack ? g.stack.slice(0, 1800) : "(none recorded)",
      "",
      "Start from the screen's route file, check what changed just before the first-seen time in docs/phone-session-changes.md, and say what you could not verify.",
    ].join("\n"),
  }));
  return { total: today.reduce((n, g) => n + g.day, 0), kinds: today.length, topRoute: top ? top[0] : null, flags, packs };
}

/** Turn everything the HQ read into the state the 3D page draws. */
export function buildHq(input: HqInput, now: number): HqState {
  const gaps: string[] = [];
  if (!input.jobs) gaps.push("job runs");
  if (!input.settings) gaps.push("nightly checks");
  if (!input.errors) gaps.push("app errors");

  const rows = new Map((input.jobs ?? []).filter((r) => !IGNORED.test(r.job)).map((r) => [r.job, r]));
  const settings = input.settings ?? {};
  const known = new Set(HQ_JOBS.map((d) => d.job));

  // Job views per agent, plus run records the roster has no line for.
  const jobsOf = new Map<AgentId, HqJob[]>();
  const push = (agent: AgentId, view: HqJob) => { (jobsOf.get(agent) ?? jobsOf.set(agent, []).get(agent)!).push(view); };
  for (const def of HQ_JOBS) push(def.agent, jobView(def, input.jobs ? rows.get(def.job) : undefined, now));
  if (!input.jobs) for (const list of jobsOf.values()) for (const v of list) if (v.state === "waiting") v.state = "norecord";
  for (const row of rows.values()) {
    if (known.has(row.job)) continue;
    const pre = PREFIX_JOBS.find((p) => row.job.startsWith(p.prefix));
    // A record nobody schedules and nothing has written for a week is a retired job, not a seat.
    if (!pre && !(now - ms(row.last_run_at) < HQ_RULES.retiredMs)) continue;
    const def: JobDef = { job: row.job, agent: pre?.agent ?? "gm", label: pre ? `${pre.label} (${row.job.slice(pre.prefix.length)})` : `${row.job} (no seat yet)`, crons: [], recorded: true };
    push(def.agent, jobView(def, row, now));
  }

  const flagsOf = new Map<AgentId, HqFlag[]>();
  const flag = (f: Omit<HqFlag, "kind"> & { kind?: HqFlag["kind"] }) => { (flagsOf.get(f.agent) ?? flagsOf.set(f.agent, []).get(f.agent)!).push({ kind: "flag", ...f }); };

  // A failed run and a stopped job are both flags on their agent. A failure's key carries its run time, so the next failure is a new flag.
  for (const [agent, list] of jobsOf) {
    for (const v of list) {
      const run = v.run ? { run: v.job } : {};
      if (v.state === "failed") flag({ key: `job-failed:${v.job}:${v.lastRun ?? ""}`, agent, kind: "failed", title: `${v.label} failed`, body: v.error ?? "The last run ended with an error.", link: JOBS_LINK, ...run });
      else if (v.state === "late") flag({ key: `job-late:${v.job}`, agent, title: `${v.label} has stopped`, body: `Last finished ${ago(now, ms(v.lastRun))} ago. Its schedule says it should have run since.`, link: JOBS_LINK, ...run });
    }
  }

  const statsOf = new Map<AgentId, HqStat[]>();
  const lineOf = new Map<AgentId, string>();
  const busyOf = new Set<AgentId>();
  const events: HqEvent[] = [];

  // Stat Checker: the nightly ESPN score check.
  const sc = asObj<ScoringCheck>(settings["scoring_check"]);
  let scoringPack: HqPack | null = null;
  if (sc && typeof sc.week === "number") {
    const off = sc.diffs?.length ?? 0;
    lineOf.set("stat", off ? `Week ${sc.week}: ${plural(off, "team score")} off from ESPN` : `Week ${sc.week}: all ${sc.compared ?? 0} team scores match ESPN`);
    statsOf.set("stat", [{ label: "ESPN check", value: off ? `${off} off` : "All match", ...(sc.checkedAt ? { at: sc.checkedAt } : {}) }, { label: "Teams compared", value: String(sc.compared ?? 0) }]);
    const pl = scoringPlayerView(sc);
    if (off) flag({ key: `scoring:${sc.week}`, agent: "stat", title: `Week ${sc.week} scores don't match ESPN`, body: pl.top.length ? `${plural(off, "team")}. Biggest player gaps: ${pl.top.slice(0, 3).map(playerDiffText).join("; ")}.` : `${plural(off, "team")}: ${(sc.diffs ?? []).slice(0, 3).map((d) => d.teamName ?? "Team").join(", ")}.`, link: { label: "Scores vs ESPN", to: "/admin/health", find: "Scores vs ESPN" } });
    if (off && pl.players) statsOf.set("stat", [...(statsOf.get("stat") ?? []), { label: "Players off", value: String(pl.players) }]);
    if (off && pl.pack) scoringPack = pl.pack;
    if (sc.checkedAt) events.push({ at: sc.checkedAt, agent: "stat", text: off ? `checked ESPN scores: ${off} off` : "checked ESPN scores: all match" });
  } else if (input.settings) lineOf.set("stat", "ESPN score check runs nightly once a week has finished");

  // Race Auditor: the nightly My Team vs Lab check.
  const pc = asObj<ProjectionCheck>(settings["projection_check"]);
  if (pc && typeof pc.week === "number") {
    const total = pc.total ?? 0;
    lineOf.set("race", total ? `Week ${pc.week}: ${total} of ${pc.compared ?? 0} projections differ` : `Week ${pc.week}: all ${pc.compared ?? 0} projections match`);
    statsOf.set("race", [{ label: "My Team vs Lab", value: total ? `${total} differ` : "All match", ...(pc.checkedAt ? { at: pc.checkedAt } : {}) }, { label: "Players compared", value: String(pc.compared ?? 0) }]);
    if (total >= HQ_RULES.projectionFlagAt) flag({ key: `projection:${pc.week}`, agent: "race", title: "My Team and the Lab disagree", body: `Week ${pc.week}: ${total} of ${pc.compared ?? 0} players show different projections.`, link: { label: "My Team vs Lab", to: "/admin/health", find: "My Team vs Lab projections" } });
    if (pc.checkedAt) events.push({ at: pc.checkedAt, agent: "race", text: total ? `checked projections: ${total} differ` : "checked projections: all match" });
  } else if (input.settings) lineOf.set("race", "Projection check runs nightly during the season");

  // Commish Assistant: the Tuesday switchover marker.
  const ro = asObj<Rollover>(settings["nfl_week_rollover"]);
  if (ro && typeof ro.week === "number") {
    statsOf.set("commish", [{ label: "Fantasy week", value: `Week ${ro.week}`, ...(ro.rolledAt ? { at: ro.rolledAt } : {}) }]);
    for (const e of ro.errors ?? []) flag({ key: `rollover-step:${ro.week}:${e.slice(0, 40)}`, agent: "commish", title: "A switchover step failed", body: e.slice(0, 200), link: { label: "Week switchover", to: "/admin/health", find: "Football week switchover" } });
  }

  // Health pushes the app already sent or is watching (site_settings health_alerts_sent).
  const sent = asObj<Record<string, string>>(settings["health_alerts_sent"]) ?? {};
  const fresh = (key: string) => { const t = ms(sent[key]); return Number.isFinite(t) && now - t < HQ_RULES.alertOpenMs; };
  if (fresh("rollover-late")) flag({ key: "rollover-late", agent: "commish", title: "Weekly switchover hasn't run", body: "The fantasy week changed but projections, values, rankings and league updates haven't switched yet.", link: { label: "Week switchover", to: "/admin/health", find: "Football week switchover" } });
  for (const key of Object.keys(sent)) {
    const live = key === "seen:live-stale" || key === "live-stale";
    const feeds = key.startsWith("seen:event-feeds-stale") || key.startsWith("event-feeds-stale");
    if (!live && !feeds) continue;
    // A "seen" mark lasts exactly as long as the problem does; a sent mark counts while it is recent.
    if (!key.startsWith("seen:") && !fresh(key)) continue;
    const id = live ? "live-stale" : "event-feeds-stale";
    if ((flagsOf.get("feed") ?? []).some((f) => f.key === id)) continue;
    flag({ key: id, agent: "feed", title: live ? "Live scores are stale" : "An event feed stopped updating", body: live ? "Some live games haven't updated in over 5 minutes." : `${key.split(":").pop() ?? "A live feed"} returned nothing new for a few minutes; screens show the last good copy.`, link: { label: "Data sources", to: "/admin/health", find: "Data sources" } });
  }

  // Error Watcher: the day's totals match Health → App errors; the flags are its own rules.
  let packs: HqPack[] = [];
  if (input.errors) {
    const w = errorWatch(input.errors, now);
    packs = w.packs;
    lineOf.set("errors", w.total ? `${plural(w.total, "error")} in the last day${w.topRoute !== null ? `, most on ${w.topRoute || "an unknown screen"}` : ""}` : "No errors on anyone's screen in the last day");
    statsOf.set("errors", [{ label: "Errors, 24 hours", value: String(w.total) }, { label: "Different errors", value: String(w.kinds) }, ...(w.topRoute !== null ? [{ label: "Most on", value: w.topRoute || "unknown" }] : [])]);
    if (w.total) busyOf.add("errors");
    for (const f of w.flags) flag({ ...f, agent: "errors" });
    lineOf.set("bug", packs.length ? `${plural(packs.length, "evidence pack")} ready to copy` : "No errors today, nothing to pack");
  }

  // Speed Scout and Cache Warmer: the Health screen's Speed rows.
  if (input.speed) {
    const phone = input.speed.filter((r) => r.source === "phone");
    const slowest = [...phone].sort((a, b) => b.p50 - a.p50)[0];
    const timings = phone.reduce((n, r) => n + r.samples, 0);
    lineOf.set("speed", slowest ? `Slowest screen: ${slowest.screen}, ${secs(slowest.p50)} typical` : "No timings in the last day");
    statsOf.set("speed", slowest ? [{ label: "Slowest, typical", value: `${slowest.screen} ${secs(slowest.p50)}` }, { label: "Its slow end", value: secs(slowest.p90) }, { label: "Timings, 24 hours", value: String(timings) }] : [{ label: "Timings, 24 hours", value: "0" }]);
    if (timings) busyOf.add("speed");
    const server = input.speed.filter((r) => r.source === "server" && r.instantShare !== null);
    const opens = server.reduce((n, r) => n + r.samples, 0);
    if (opens) {
      const share = server.reduce((n, r) => n + (r.instantShare ?? 0) * r.samples, 0) / opens;
      statsOf.set("cache", [{ label: "Opened from a ready copy", value: `${Math.round(share * 100)}%` }, { label: "Opens measured, 24 hours", value: String(opens) }]);
    }
  } else lineOf.set("speed", input.speed === null ? "Speed timings could not be read" : "Reading the last day of timings");

  // Feedback Desk.
  if (input.lockedOut || input.feedbackNew !== null) {
    const locked = input.lockedOut?.length ?? 0;
    const fresh2 = input.feedbackNew ?? 0;
    lineOf.set("feedback", locked || fresh2 ? [locked ? plural(locked, "locked-out request") : "", fresh2 ? `${plural(fresh2, "new feedback note")}` : ""].filter(Boolean).join(", ") : "Nothing waiting on you");
    const oldest = input.lockedOut?.[0]?.created_at;
    statsOf.set("feedback", [{ label: "Locked-out requests", value: String(locked), ...(oldest ? { at: oldest } : {}) }, { label: "New feedback", value: String(fresh2) }]);
    if (locked || fresh2) busyOf.add("feedback");
    if (oldest && now - ms(oldest) > HQ_RULES.lockedOutMs) flag({ key: "locked-out", agent: "feedback", title: "A locked-out request is waiting", body: `Open for ${ago(now, ms(oldest))}.`, link: { label: "Feedback", to: "/admin/feedback" } });
  } else gaps.push("feedback");

  // Patch Notes.
  if (input.lastNoteAt !== undefined) {
    lineOf.set("notes", input.lastNoteAt ? "Last What's New note is posted" : "No What's New note posted yet");
    if (input.lastNoteAt) statsOf.set("notes", [{ label: "Last What's New note", value: "Posted", at: input.lastNoteAt }]);
  }

  // Everything job-shaped: busy when something ran, runs or is due soon.
  for (const [agent, list] of jobsOf) {
    for (const v of list) {
      const last = ms(v.lastRun);
      const next = ms(v.next);
      if (v.state === "running" || (Number.isFinite(last) && now - last < HQ_RULES.busyWindowMs) || (v.state !== "norecord" && Number.isFinite(next) && next - now < HQ_RULES.busyWindowMs)) busyOf.add(agent);
      // Minute-by-minute jobs would drown the feed: only reports and failures make it.
      if (v.lastRun && (v.state === "failed" || (v.state === "ok" && v.report))) events.push({ at: v.lastRun, agent, text: `${v.state === "failed" ? "failed" : "finished"}: ${v.label}` });
    }
  }

  // Reports left by the nightly checks and by GitHub (agent_report:<agent>): they connect an agent that has no job of its own.
  const reported = new Set<AgentId>();
  const reportPacks: HqPack[] = [];
  for (const def of HQ_AGENTS) {
    const rep = asObj<AgentReport>(settings[`agent_report:${def.id}`]);
    if (!rep) continue;
    reported.add(def.id);
    if (typeof rep.line === "string" && !lineOf.has(def.id)) lineOf.set(def.id, rep.line.slice(0, 160));
    const stats = Array.isArray(rep.stats) ? rep.stats.filter((s) => s && typeof s.label === "string" && typeof s.value === "string").slice(0, 3) : [];
    if (stats.length) statsOf.set(def.id, [...(statsOf.get(def.id) ?? []), ...stats.map((s) => ({ label: s.label, value: s.value, ...(typeof s.at === "string" ? { at: s.at } : {}) }))]);
    for (const f of Array.isArray(rep.flags) ? rep.flags.slice(0, 6) : []) {
      const own = cleanLink(f?.link);
      if (f && typeof f.key === "string" && typeof f.title === "string") flag({ key: `report:${def.id}:${f.key}`, agent: def.id, title: f.title.slice(0, 120), body: String(f.body ?? "").slice(0, 240), ...(own ? { link: own } : def.links[0] ? { link: def.links[0] } : {}) });
    }
    for (const p of Array.isArray(rep.packs) ? rep.packs.slice(0, 8) : []) {
      if (!p || typeof p.key !== "string" || typeof p.title !== "string" || typeof p.text !== "string") continue;
      const link = cleanLink(p.link);
      reportPacks.push({ key: `report:${def.id}:${p.key}`, title: p.title.slice(0, 80), text: p.text.slice(0, 6000), verb: "Copy", agent: def.id, ...(link ? { link } : {}) });
    }
    if (typeof rep.at === "string") {
      if (now - ms(rep.at) < DAY_MS) busyOf.add(def.id);
      events.push({ at: rep.at, agent: def.id, text: `reported: ${typeof rep.line === "string" ? rep.line.slice(0, 100) : "nightly check done"}` });
    }
  }

  // What the HQ fixed on its own (site_settings agent_fixes): shown in the feed, never hidden.
  const fixes = settings["agent_fixes"];
  for (const f of Array.isArray(fixes) ? (fixes as Array<{ at?: unknown; agent?: unknown; text?: unknown }>).slice(0, 6) : []) {
    const who = HQ_AGENTS.find((a) => a.id === f?.agent);
    if (who && typeof f.at === "string" && typeof f.text === "string") events.push({ at: f.at, agent: who.id, text: f.text.slice(0, 140) });
  }

  // Flags the admin marked handled stop counting, until they clear or change.
  const acks = asObj<Record<string, string>>(settings["agent_acks"]) ?? {};
  const allFlags: HqFlag[] = [];
  const agents: HqAgent[] = HQ_AGENTS.map((def) => {
    const jobs = jobsOf.get(def.id) ?? [];
    const every = flagsOf.get(def.id) ?? [];
    const flags = every.filter((f) => typeof acks[f.key] !== "string");
    const handled = every.filter((f) => typeof acks[f.key] === "string").map((f) => ({ ...f, handledAt: acks[f.key]! }));
    allFlags.push(...flags);
    const running = jobs.filter((v) => v.state === "running");
    const tracked = jobs.filter((v) => v.state !== "norecord");
    const fine = tracked.filter((v) => v.state === "ok" || v.state === "running").length;
    const pending = def.pending && !reported.has(def.id) ? def.pending : undefined;
    const state: AgentState = def.onCall ? "oncall" : flags.some((f) => f.kind === "failed") ? "failed" : flags.length ? "flag" : pending ? "idle" : busyOf.has(def.id) ? "working" : "idle";
    const line = flags.length ? flags[0]!.title + (flags.length > 1 ? ` (and ${flags.length - 1} more)` : "")
      : pending ? pending
      : lineOf.get(def.id) ?? (running.length ? `Running: ${running[0]!.label}` : tracked.length ? `${fine} of ${tracked.length} jobs on time` : "Nothing due");
    const stats = [...(statsOf.get(def.id) ?? [])];
    if (tracked.length && stats.length < 3) stats.push({ label: "Jobs on time", value: `${fine} of ${tracked.length}` });
    return { id: def.id, name: def.name, what: def.what, state, line, ...(pending ? { pending } : {}), stats: stats.slice(0, 3), jobs, flags, handled, links: def.links };
  });

  // The GM holds the inbox and the headline numbers.
  const gm = agents.find((a) => a.id === "gm")!;
  const working = agents.filter((a) => a.state === "working").length;
  const all = agents.flatMap((a) => a.jobs);
  const tracked = all.filter((v) => v.state !== "norecord");
  const totals = {
    agents: agents.length,
    working,
    flags: allFlags.filter((f) => f.kind === "flag").length,
    failed: agents.filter((a) => a.state === "failed").length,
    needs: allFlags.length,
    jobsTracked: tracked.length,
    jobsOnTime: tracked.filter((v) => v.state === "ok" || v.state === "running").length,
    jobsNoRecord: all.length - tracked.length,
  };
  if (!gm.flags.length) {
    gm.state = "working";
    gm.line = totals.needs ? `${plural(totals.needs, "thing")} need${totals.needs === 1 ? "s" : ""} you` : "Nothing needs you right now";
  }
  gm.stats = [{ label: "Need you", value: String(totals.needs) }, { label: "Agents working", value: `${working} of ${agents.length}` }, { label: "Jobs on time", value: `${totals.jobsOnTime} of ${totals.jobsTracked}` }];

  // The GM's Assistant: his list is the inbox, each flag with what he would do about it. He never owns a flag himself.
  const fixList = assistantList(allFlags);
  const helper = agents.find((a) => a.id === "assistant");
  if (helper) {
    const can = fixList.filter((f) => f.kind).length, yours = fixList.length - can;
    helper.state = can ? "working" : "idle";
    helper.line = !fixList.length ? "Nothing in the GM's inbox" : can ? `${plural(can, "thing")} I can sort out${yours ? `, ${yours} for you` : ""}` : `${plural(yours, "thing")} for you, none I can do`;
    helper.stats = [{ label: "I can do", value: String(can) }, { label: "Yours", value: String(yours) }];
  }

  events.sort((a, b) => b.at.localeCompare(a.at));
  return { at: new Date(now).toISOString(), agents, flags: allFlags, totals, events: events.slice(0, 12), gaps, packs: [...packs, ...(scoringPack ? [scoringPack] : []), ...reportPacks], fixes: fixList };
}

/**
 * The link the 3D page may open: only one this state itself handed out (an agent's or a flag's),
 * matched exactly. Anything else the frame asks for is ignored.
 */
export function hqLinkFor(state: HqState | null, to: unknown, find: unknown, search?: unknown): HqLink | null {
  if (!state || typeof to !== "string") return null;
  const want = typeof find === "string" ? find : "";
  const wantSearch = searchKey(search);
  const packLinks = state.packs.flatMap((p) => (p.link ? [p.link] : []));
  for (const l of [...state.agents.flatMap((a) => [...a.links, ...[...a.flags, ...a.handled].flatMap((f) => (f.link ? [f.link] : []))]), ...packLinks]) {
    if (l.to === to && (l.find ?? "") === want && searchKey(l.search) === wantSearch) return l;
  }
  return null;
}

/** Stable text for a link's search params (sorted keys, strings only), for comparing what the page asked with what the state handed out. */
function searchKey(s: unknown): string {
  if (!s || typeof s !== "object") return "";
  const e = Object.entries(s as Record<string, unknown>).filter(([, v]) => typeof v === "string").sort(([a], [b]) => a.localeCompare(b));
  return e.length ? JSON.stringify(e) : "";
}

/** A link from a stored report: an in-app path only, short strings only. */
export function cleanLink(l: unknown): HqLink | null {
  if (!l || typeof l !== "object") return null;
  const x = l as { label?: unknown; to?: unknown; find?: unknown; search?: unknown };
  if (typeof x.label !== "string" || typeof x.to !== "string" || !/^\/[a-z0-9/_.-]*$/i.test(x.to) || x.to.length > 80) return null;
  const search: Record<string, string> = {};
  if (x.search && typeof x.search === "object") for (const [k, v] of Object.entries(x.search as Record<string, unknown>).slice(0, 8)) if (/^[a-z]{1,12}$/i.test(k) && typeof v === "string" && v.length <= 400) search[k] = v;
  return { label: x.label.slice(0, 30), to: x.to, ...(typeof x.find === "string" && x.find ? { find: x.find.slice(0, 60) } : {}), ...(Object.keys(search).length ? { search } : {}) };
}

/** True when `key` is a flag (open or handled) this state holds: the only keys "Mark handled" accepts. */
export function hqFlagFor(state: HqState | null, key: unknown): HqFlag | null {
  if (!state || typeof key !== "string") return null;
  for (const a of state.agents) for (const f of [...a.flags, ...a.handled]) if (f.key === key) return f;
  return null;
}

/** The handled list after marking or unmarking a flag, with entries older than 30 days dropped. */
export function nextAcks(acks: Record<string, string>, key: string, on: boolean, now: number): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(acks)) if (typeof v === "string" && now - Date.parse(v) < 30 * DAY_MS && k !== key) out[k] = v;
  if (on) out[key] = new Date(now).toISOString();
  return out;
}

/* ------------------------------------------------------------------ viewers */

/** Who besides the site admin may watch the HQ (site_settings agent_hq_viewers). */
export interface HqSharing { mode: "off" | "everyone" | "list"; users: string[] }
export const HQ_SHARING_KEY = "agent_hq_viewers";
export function readSharing(v: unknown): HqSharing {
  const o = (v ?? {}) as Partial<HqSharing>;
  const mode = o.mode === "everyone" || o.mode === "list" ? o.mode : "off";
  const users = Array.isArray(o.users) ? o.users.filter((x): x is string => typeof x === "string").slice(0, 200) : [];
  return { mode, users };
}
export function mayWatch(sharing: HqSharing, userId: string): boolean {
  return sharing.mode === "everyone" || (sharing.mode === "list" && sharing.users.includes(userId));
}

/**
 * What a viewer (not the site admin) is sent (Dec 15, 2026, Cory: "allow others to LOOK at my agents… but not
 * be able to edit anything"). Built on the server from the full state, so nothing private ever reaches their
 * phone: no flag text, error messages, stacks, evidence packs, security or economy numbers, feedback, links,
 * agent stats or report lines. They keep the room itself: every agent, its light, what it does, its jobs' timing
 * and the activity feed as "finished a run". No buttons: no flags, no run rights, no links.
 */
export function viewerHq(s: HqState): HqState {
  const lineFor = (a: HqAgent) =>
    a.pending ? "Not connected yet" : a.flags.length ? "Looking into something" : a.state === "working" ? "Working" : a.state === "oncall" ? "On call" : "All clear";
  return {
    at: s.at,
    agents: s.agents.map((a) => ({
      id: a.id, name: a.name, what: a.what, state: a.state, line: lineFor(a),
      ...(a.pending ? { pending: "Not connected yet" } : {}),
      stats: [],
      jobs: a.jobs.map((j) => ({ job: j.job, label: j.label, state: j.state, lastRun: j.lastRun, ms: j.ms, next: j.next, report: j.report })),
      flags: [], handled: [], links: [],
    })),
    flags: [],
    totals: { ...s.totals },
    packs: [],
    events: s.events.map((e) => ({ at: e.at, agent: e.agent, text: "finished a run" })),
    gaps: s.gaps.length ? ["some readings"] : [],
    fixes: [],
  };
}
