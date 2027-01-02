/**
 * Post Agent (Dec 16, 2026) — pure rules, tested in tests/post-agent.test.ts.
 *
 * Replaces the content calendar's approve-every-post flow (content-calendar.server.ts). The agent
 * plans 4 X posts and 5 TikToks a day (3 for fun, 1 informative, 1 showing off the app), builds each from the app's own data, has Claude write it in
 * the BB Sports voice, fact-checks every number against the data it was given, renders it in the
 * GitHub "Post render" job, and hands it to Buffer to publish at its time. No approvals: Cory gets
 * one summary push a day and a Pause switch (site_settings `post_agent`).
 *
 * I/O lives in post-agent.server.ts; Buffer calls in buffer.server.ts.
 */

import type { LabIntel } from "./lab-boards";
import { FUN_SLOTS, FUN_SLOTS_SEVEN, isOff, planFun, type Use } from "./post-agent-rotation";
import { dayTimes } from "./post-agent-schedule";
import type { Taste } from "./post-agent-learn";

export type PostPlatform = "x" | "tiktok";
export type PostFormat = "image" | "video";

/** X still templates (social/stills/<id>/index.html) and TikTok video templates (social/templates/<id>/). */
export type StillTemplate = "take" | "list" | "trade" | "moment";
export type VideoTemplate = "fleece-or-fair" | "blind-rank" | "random-week-bracket" | "random-year-bracket" | "guess-the-player" | "perfect-season"
  | "birthday-picks" | "stat-shock" | "sim-10000" | "perfect-lineup" | "stat-by-stat" | "points-replay" | "would-you-rather" | "power-12" | "go-nuclear" | "odd-one-out"
  | "draft-clock" | "trade-chain" | "four-doors"
  | "app-spotlight" | "promo-film" | InfoTemplate;
/** The promo templates, one of which goes out every day, in turn. Films (post-agent-films.ts) take a second promo slot. */
export const PROMO_TEMPLATES: readonly VideoTemplate[] = ["app-spotlight"];
/** The informative TikToks (Dec 18, 2026): one a day since Dec 23, 2026 (two before; they got half the views of the games). */
export type InfoTemplate = "game-day" | "intel-report" | "start-sit" | "waiver-wire";
export const INFO_TEMPLATES: readonly InfoTemplate[] = ["game-day", "intel-report", "start-sit", "waiver-wire"];
export type PostTemplate = StillTemplate | VideoTemplate;

/** The NFL list topic for each weekday (0 = Sunday), following the fantasy week. Kinds are content-picks GraphicTemplates. */
export const LIST_TOPIC: Record<number, { kind: string; label: string }> = {
  0: { kind: "matchup_tiers", label: "Final lineup calls" },
  1: { kind: "booms", label: "Weekend winners" },
  2: { kind: "waiver", label: "Waiver priorities" },
  3: { kind: "buy_low", label: "Buy-low targets" },
  4: { kind: "smash", label: "Smash spots" },
  5: { kind: "tough", label: "Sit them this week" },
  6: { kind: "plays", label: "Sneaky plays" },
};

export interface PlannedPost {
  slot: number;
  platform: PostPlatform;
  format: PostFormat;
  template: PostTemplate;
  /** What the post is about: "take", a list topic kind, "trade", "moment", or the video template id. */
  kind: string;
  /** Eastern clock time, HH:MM. Off the hour on purpose (fewer scheduled posts compete). */
  time: string;
}

/**
 * The day's informative TikTok (Sun = 0). "game" = Game Day Breakdown, timed off that day's last kickoff
 * (gameDayTime); on a day with no game the second one goes out instead. Follows the fantasy week: waivers
 * Tuesday, intel Wednesday, start/sit before the games.
 */
export const INFO_WEEK: Record<number, [InfoTemplate] | ["game", InfoTemplate]> = {
  0: ["start-sit"],
  1: ["game", "intel-report"],
  2: ["waiver-wire"],
  3: ["intel-report"],
  4: ["game", "start-sit"],
  5: ["start-sit"],
  6: ["game", "intel-report"],
};

/** Eastern HH:MM of an instant. */
function easternClock(ms: number) {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(new Date(ms));
  const h = Number(parts.find((x) => x.type === "hour")?.value) % 24, m = Number(parts.find((x) => x.type === "minute")?.value);
  return { h, m, text: `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}` };
}

/**
 * When the Game Day Breakdown goes out: three hours (and two minutes, off the round number) before the day's
 * last kickoff with a real time, never before 9:00 AM ET. Games the schedule hasn't timed yet sit at midnight
 * Eastern and don't count. Null = no game that day.
 */
export function gameDayTime(day: string, kickoffs: readonly string[]): string | null {
  const times = kickoffs.map((k) => Date.parse(k)).filter((ms) => Number.isFinite(ms) && easternDay(ms) === day)
    .filter((ms) => { const c = easternClock(ms); return !(c.h === 0 && c.m === 0); });
  if (!times.length) return null;
  const c = easternClock(Math.max(...times) - 3 * 3_600_000 - 2 * 60_000);
  return c.h < 9 ? "09:02" : c.text;
}

const minutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));

/**
 * One day's posts: 4 on X, 5 on TikTok (3 for fun from post-agent-rotation.ts, 1 informative from INFO_WEEK, 1 app spotlight, or one
 * more for fun while the spotlight is on OFF_TEMPLATES). X: morning list, lunch take, afternoon trade, evening take
 * (the evening take gives way to a Big Moment when one happens). `uses` = videos already
 * made or planned, so nothing repeats too soon. Sunday's
 * afternoon TikTok moves to just before the games (games own 1–7 PM).
 */
export function planDay(day: string, kickoffs: readonly string[] = [], uses: readonly Use[] = [], taste?: Taste, opts?: DayOptions): PlannedPost[] {
  const dow = new Date(`${day}T12:00:00Z`).getUTCDay();
  const list = LIST_TOPIC[dow]!;
  const sunday = dow === 0;
  const slots: readonly number[] = opts?.videos === 7 ? FUN_SLOTS_SEVEN : FUN_SLOTS;
  // With every promo template off, slot 15 is one more for fun.
  const promos = PROMO_TEMPLATES.filter((t) => !isOff(t));
  const all = planFun(day, uses, taste, promos.length ? slots : [...slots, 15]) as VideoTemplate[];
  const fun = all.slice(0, slots.length), extra = all[slots.length];
  const [a, b, c] = fun as [VideoTemplate, VideoTemplate, VideoTemplate];
  // Sunday's informative one goes out before the 1 PM games. A Game Day Breakdown goes out at the game's own time.
  const [first, fallback] = INFO_WEEK[dow]!;
  const game = first === "game" ? gameDayTime(day, kickoffs) : null;
  const info: InfoTemplate = first !== "game" ? first : game ? "game-day" : fallback!;
  const infoTime = game ?? (sunday ? "09:48" : "13:24");
  // The app spotlight takes the evening, or lunch when the breakdown is within an hour of it. Sunday
  // afternoons belong to the games, so it goes out after the late TikTok.
  const spotTime = sunday ? "22:24" : Math.abs(minutes(infoTime) - minutes("18:48")) < 60 ? "13:24" : "18:48";
  const posts: PlannedPost[] = [
    { slot: 1, platform: "x", format: "image", template: "list", kind: list.kind, time: sunday ? "09:46" : "09:12" },
    { slot: 2, platform: "x", format: "image", template: "take", kind: "take", time: sunday ? "11:38" : "12:24" },
    { slot: 3, platform: "x", format: "image", template: "trade", kind: "trade", time: sunday ? "16:44" : "16:38" },
    { slot: 4, platform: "x", format: "image", template: "take", kind: "take", time: "20:14" },
    { slot: 11, platform: "tiktok", format: "video", template: a, kind: a, time: sunday ? "10:52" : "11:46" },
    // Sunday's goes out before the 1 PM games: by evening most players are mid-game or just finished, and almost
    // nothing about current form or the rest of the season can be said truthfully (post-agent-timing.ts).
    { slot: 12, platform: "tiktok", format: "video", template: b, kind: b, time: sunday ? "12:10" : "16:12" },
    { slot: 13, platform: "tiktok", format: "video", template: c, kind: c, time: sunday ? "21:18" : "20:36" },
    { slot: 14, platform: "tiktok", format: "video", template: info, kind: info, time: infoTime },
    { slot: 15, platform: "tiktok", format: "video", template: extra ?? "app-spotlight", kind: extra ?? "app-spotlight", time: spotTime },
  ];
  if (!opts) return posts;
  // Without options the times above are the fixed ones from before Jan 1, 2027.
  const video = (slot: number, template: VideoTemplate, time: string): PlannedPost => ({ slot, platform: "tiktok", format: "video", template, kind: template, time });
  fun.slice(3).forEach((t, i) => posts.push(video(slots[3 + i]!, t, sunday ? ["11:32", "19:52"][i]! : "")));
  const dayNo = Math.round(Date.parse(`${day}T12:00:00Z`) / 86_400_000);
  const promo = posts.find((p) => p.slot === 15)!;
  promo.template = extra ?? promos[dayNo % promos.length]!;
  promo.kind = promo.template;
  // The film's slot: a normal video's, given up while there is a fresh film. On a Sunday it is the 12:10 one, the nearest to a best hour
  // before the games.
  const filmSlot = 12;
  if (opts.film) Object.assign(posts.find((p) => p.slot === filmSlot)!, { template: "promo-film", kind: "promo-film" });
  // Sunday keeps its times: the afternoon belongs to the games.
  if (!sunday) {
    const flexible = [filmSlot, 15, ...slots.filter((s) => s !== filmSlot)];
    const times = dayTimes(day, infoTime, flexible.length, opts.hours, opts.film);
    flexible.forEach((slot, i) => { posts.find((p) => p.slot === slot)!.time = times[i]!; });
  }
  return posts;
}

/** What the settings, the films and the numbers ask of a day's plan. */
export interface DayOptions { videos: 5 | 7; /** From hourValues(). */ hours?: Record<string, number>; /** A fresh film is waiting. */ film?: boolean }

/* ---------------------------------------------------------------- time */

/** YYYY-MM-DD in Eastern time. */
export function easternDay(ms = Date.now()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(ms));
}

export function addDays(day: string, n: number) {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** An Eastern wall-clock time on a day, as a UTC ISO string (handles daylight saving). */
export function easternToUtc(day: string, time: string) {
  const [h, m] = time.split(":").map(Number) as [number, number];
  const guess = Date.UTC(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1, Number(day.slice(8, 10)), h, m);
  for (const offset of [5, 4]) {
    const t = guess + offset * 3_600_000;
    const parts = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(new Date(t));
    const hh = Number(parts.find((p) => p.type === "hour")?.value) % 24, mm = Number(parts.find((p) => p.type === "minute")?.value);
    if (hh === h && mm === m) return new Date(t).toISOString();
  }
  return new Date(guess + 5 * 3_600_000).toISOString();
}

/** How late a post may still go out. Anything later is dropped, never posted stale. */
export function lateWindowMs(platform: PostPlatform) {
  return platform === "x" ? 45 * 60_000 : 2 * 3_600_000;
}

/** The window for one post: informative ones are about games about to start (20 minutes); the app spotlight never goes stale (4 hours). */
export function lateWindowFor(platform: PostPlatform, template: string) {
  if ((INFO_TEMPLATES as readonly string[]).includes(template)) return 20 * 60_000;
  return template === "app-spotlight" || template === "promo-film" ? 4 * 3_600_000 : lateWindowMs(platform);
}

/**
 * How far ahead posts are written. GitHub is told to run the render job every 20 minutes but starts it three
 * to five times a day, five to nine hours apart (measured Dec 16-23, 2026). At six hours ahead, 4 posts out of 18 were
 * written and then never made. Twelve hours always has a run in it. What may be said is checked against the
 * post's own time (post-agent-timing.ts), so the longer lead leaves people out rather than going stale.
 */
export const WRITE_AHEAD_MS = 12 * 3_600_000;
/** The mornings after a night game (Monday, Tuesday, Friday) wait for the night to finish: never before 1:30 AM Eastern that day. */
const AFTER_NIGHT_GAME = new Set([1, 2, 5]);
/** The moment a post may be written. */
export function writeFrom(postAt: string): number {
  const at = Date.parse(postAt), day = easternDay(at);
  const lead = at - WRITE_AHEAD_MS;
  return AFTER_NIGHT_GAME.has(new Date(`${day}T12:00:00Z`).getUTCDay()) ? Math.max(lead, Date.parse(easternToUtc(day, "01:30"))) : lead;
}
/** A post whose player got hurt is written again if this much time is left; otherwise it is dropped. */
export const REWRITE_MS = 60 * 60_000;
/** A post this close to its time and still not made gets the admin told. */
export const LATE_ALERT_MS = 90 * 60_000;
/** Rendered posts are handed to Buffer this far ahead, after one more check on the players in them. */
export const QUEUE_AHEAD_MS = 2.5 * 3_600_000;
export const BUFFER_QUEUE_CAP = 9;

/* ---------------------------------------------------------------- settings */

export interface PostAgentSettings {
  /** Off until Cory turns it on (after Buffer has the right accounts and BUFFER_API_KEY is set). */
  enabled: boolean;
  /** Buffer channel ids; empty = the first connected channel of that service. */
  xChannel: string;
  tiktokChannel: string;
  /** Platforms the agent may post to. */
  platforms: PostPlatform[];
  /** The game is open to everybody: captions and outros say "available now" instead of "coming soon". */
  gameOpen: boolean;
  /** TikToks a day. Seven only after its trial (docs/videos-5-or-7.md). */
  perDay: 5 | 7;
  /** First day of the 5-or-7 trial (YYYY-MM-DD); empty = none. */
  trialFrom: string;
}

export const DEFAULT_SETTINGS: PostAgentSettings = { enabled: false, xChannel: "", tiktokChannel: "", platforms: ["x", "tiktok"], gameOpen: false, perDay: 5, trialFrom: "" };

export function normalizeSettings(raw: unknown): PostAgentSettings {
  const r = (raw && typeof raw === "object" ? raw : {}) as Partial<Record<keyof PostAgentSettings, unknown>>;
  const platforms = Array.isArray(r.platforms) ? r.platforms.filter((p): p is PostPlatform => p === "x" || p === "tiktok") : DEFAULT_SETTINGS.platforms;
  return {
    enabled: r.enabled === true,
    xChannel: typeof r.xChannel === "string" ? r.xChannel.trim() : "",
    tiktokChannel: typeof r.tiktokChannel === "string" ? r.tiktokChannel.trim() : "",
    platforms: [...new Set(platforms)],
    gameOpen: r.gameOpen === true,
    perDay: r.perDay === 7 ? 7 : 5,
    trialFrom: typeof r.trialFrom === "string" && /^\d{4}-\d{2}-\d{2}$/.test(r.trialFrom) ? r.trialFrom : "",
  };
}

/* ---------------------------------------------------------------- the voice */

export const VOICE = `You write for BB Sports, a fantasy sports app, on its X and TikTok accounts.
Voice: confident, funny, a little trash talk. You talk like the loudest guy in the group chat who also happens to be right.
Short punchy sentences. Strong opinions. Make people want to argue in the replies.
Trash talk is about fantasy value and on-field production only. Never insult a player's character, looks, family, race, religion, health or personal life, never joke about injuries, and never say a player is lazy or doesn't care.
Never use betting, gambling or casino words (bet, lock, odds, parlay, spread, Vegas, wager, sportsbook, juice, units).
Use only numbers that appear in the FACTS. Never invent a stat, a rank or a percentage. Round only to one decimal.
No links. No em dashes. No emojis except at most one in a caption. Hashtags only at the very end of a caption: at most one on X, at most three on TikTok.
Never mention AI, models, algorithms or "our data says". Say it like a person who watches every snap.`;

/** Words that never go out, whatever the writer returns. */
export const BANNED = [
  "bet", "bets", "betting", "lock", "parlay", "parlays", "wager", "vegas", "sportsbook", "spread", "odds", "juice", "units", "gamble", "gambling", "casino",
  "slot machine", "jackpot", "algorithm", "our model", "ai ", "as an ai",
];

/** Every number written in a piece of text ("4-5" gives 4 and 5, "3rd" gives 3, "1,200" gives 1200). */
export function numbersIn(text: string): number[] {
  return [...text.replace(/,(?=\d{3}\b)/g, "").matchAll(/\d+(?:\.\d+)?/g)].map((m) => Number(m[0]));
}

/** Numbers a post may use: every number in the facts, with whole and one-decimal roundings, plus 0–5 (counting words like "top 3"). */
export function allowedNumbers(facts: unknown): Set<string> {
  const out = new Set<string>();
  const add = (n: number) => {
    out.add(String(n));
    out.add(String(Math.round(n)));
    out.add(String(Math.round(n * 10) / 10));
    out.add(String(Math.trunc(n)));
  };
  for (const n of numbersIn(JSON.stringify(facts ?? {}))) add(n);
  for (let i = 0; i <= 5; i++) add(i);
  return out;
}

export interface TextLimits { [field: string]: number }

/** Character limits per written field, by template. X captions stay under 270 so nothing gets cut. */
export const LIMITS: Record<PostTemplate, TextLimits> = {
  take: { hook: 60, take: 140, stamp: 14, caption: 270 },
  list: { hook: 60, lines: 70, caption: 270 },
  trade: { call: 70, why: 110, caption: 270 },
  moment: { hook: 60, caption: 270 },
  "promo-film": { caption: 270 },
  "fleece-or-fair": { caption: 300 },
  "blind-rank": { reactions: 28, caption: 300 },
  "random-week-bracket": { caption: 300 },
  "random-year-bracket": { caption: 300 },
  "guess-the-player": { caption: 300 },
  "perfect-season": { caption: 300 },
  "birthday-picks": { caption: 300 },
  "stat-shock": { punch: 40, caption: 300 },
  "sim-10000": { caption: 300 },
  "perfect-lineup": { caption: 300 },
  "stat-by-stat": { caption: 300 },
  "points-replay": { caption: 300 },
  "would-you-rather": { caption: 300 },
  "power-12": { caption: 300 },
  "go-nuclear": { caption: 300 },
  "odd-one-out": { caption: 300 },
  "app-spotlight": { caption: 300 },
  "draft-clock": { caption: 300 },
  "trade-chain": { caption: 300 },
  "four-doors": { caption: 300 },
  "game-day": { caption: 300 },
  "intel-report": { caption: 300 },
  "start-sit": { caption: 300 },
  "waiver-wire": { caption: 300 },
};

/**
 * Everything wrong with a written post, in words the writer can act on. Empty = it can go out.
 * `written` maps field → text (or list of texts).
 */
export function checkPost(template: PostTemplate, written: Record<string, unknown>, facts: unknown, maxTags = 1): string[] {
  const out: string[] = [];
  const limits = LIMITS[template];
  const ok = allowedNumbers(facts);
  for (const [field, max] of Object.entries(limits)) {
    const v = written[field];
    const texts = Array.isArray(v) ? v.map(String) : v === undefined || v === null ? [] : [String(v)];
    if (!texts.length || texts.some((t) => !t.trim())) { out.push(`${field} is missing`); continue; }
    for (const t of texts) {
      if (t.length > max) out.push(`${field} is too long (${t.length} characters, max ${max}): "${t.slice(0, 40)}…"`);
      if (t.includes("—")) out.push(`${field} uses an em dash`);
      if (/https?:\/\/|www\.|\b[a-z0-9-]+\.(com|app|net|org|io|co|gg|tv|ly|me)\b/i.test(t)) out.push(`${field} has a link`);
      const lower = ` ${t.toLowerCase()} `;
      for (const b of BANNED) {
        const re = new RegExp(`(^|[^a-z])${b.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^a-z]|$)`, "i");
        if (re.test(lower)) out.push(`${field} uses banned word "${b.trim()}"`);
      }
      const bad = numbersIn(t).filter((n) => !ok.has(String(n)));
      if (bad.length) out.push(`${field} uses numbers not in the facts: ${[...new Set(bad)].join(", ")}`);
    }
  }
  const caption = String(written["caption"] ?? "");
  if ((caption.match(/#\w+/g) ?? []).length > maxTags) out.push(`caption has more than ${maxTags} hashtag${maxTags === 1 ? "" : "s"}`);
  return [...new Set(out)];
}

/* ---------------------------------------------------------------- picking */

/**
 * Who a post is about, for the admin list (Cory, Dec 17 2026: wants to see what's going out before the
 * video exists): player names (and the two teams of a game) found anywhere in its facts, first seen first, at most `max`.
 */
export function postCast(facts: unknown, max = 8): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  const walk = (v: unknown, depth: number) => {
    if (out.length >= max || depth > 5 || v == null) return;
    if (Array.isArray(v)) { for (const x of v) walk(x, depth + 1); return; }
    if (typeof v !== "object") return;
    const o = v as Record<string, unknown>;
    for (const key of ["away", "home", "name", "player"]) {
      const s = o[key];
      if (typeof s === "string" && s.length >= 2 && s.length <= 40 && !seen.has(s.toLowerCase())) { seen.add(s.toLowerCase()); out.push(s); if (out.length >= max) return; }
    }
    for (const [k, x] of Object.entries(o)) if (typeof x === "object") walk(x, depth + 1); else if (k === "champion" && typeof x === "string") walk({ name: x }, depth);
  };
  walk(facts, 0);
  return out;
}

/** Small deterministic random numbers (mulberry32), so a day's videos can be rebuilt exactly. */
export function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function daySeed(day: string, salt = 0) {
  return Math.floor(Date.parse(`${day}T00:00:00Z`) / 86_400_000) * 31 + salt;
}

export const round1 = (n: number) => Math.round(n * 10) / 10;

export function ordinal(n: number) {
  const s = ["th", "st", "nd", "rd"], v = n % 100;
  return `${n}${s[(v - 20) % 10] ?? s[v] ?? s[0]}`;
}

/** Does a piece of text give the player's name away? (first or last name, 3+ letters, whole word) */
export function spoils(text: string, name: string) {
  const parts = name.replace(/\b(Jr|Sr|II|III|IV)\.?$/i, "").split(/[\s-]+/).filter((w) => w.replace(/[^a-z]/gi, "").length >= 3);
  return parts.some((w) => new RegExp(`(^|[^a-z])${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^a-z]|$)`, "i").test(text));
}

/** Why a man has no points in a week: his team had no game; it played without him; or nothing says which (never guess). */
export type WeekOff = "bye" | "out" | "none";
/** How many brackets in a hundred get their one week in which somebody didn't play. */
export const BRACKET_OFF = 1 / 5;

/**
 * Random-week bracket: 8 players seeded by PPG; each matchup is played in a random week of this season, the higher
 * score moves on, ties go to the higher seed. `weeks` = player index → week → PPR points, a week in which he played
 * (0.0 counts as played); what isn't there, he didn't play.
 *
 * The draw (Cory, Jan 2 2027: "it keeps throwing people on bye ... wouldn't be bad every now and then but it's a lot"):
 *  - a week in which both really played, any of them as likely as the next;
 *  - in one bracket of five, one matchup of the first round gets a week in which one of the two didn't play, so nobody
 *    steps into the final that way. Which bracket, matchup and week is decided before anybody has won anything. ("Only
 *    the higher seed, and never for a man who then reaches the final" was measured too: it can only be had by throwing
 *    brackets away for who won them, and then the man who went on free has lost his semifinal before it is played.)
 *  - no week twice.
 * Nothing looks at who would win. null: it can't be played by these rules (too few weeks left for a pair).
 * `off[k]` says who didn't play in matchup k (his index), or null.
 */
export function playBracket(weeks: Array<Map<number, number>>, playedWeeks: number[], rand: () => number) {
  const log: Array<[number, number, number, number, number, number]> = [], off: Array<number | null> = [];
  const gap = rand() < BRACKET_OFF ? Math.floor(rand() * 4) : -1;
  const has = (p: number, w: number) => weeks[p]?.has(w) === true;
  const game = (a: number, b: number): number | null => {
    const left = playedWeeks.filter((w) => !log.some((g) => g[2] === w));
    const both = left.filter((w) => has(a, w) && has(b, w)), one = log.length === gap ? left.filter((w) => has(a, w) !== has(b, w)) : [];
    const from = one.length ? one : both;
    if (!from.length) return null;
    const week = from[Math.floor(rand() * from.length)]!;
    const pa = round1(weeks[a]?.get(week) ?? 0), pb = round1(weeks[b]?.get(week) ?? 0);
    // (Whoever played goes past somebody who didn't, with 0.0 too.)
    const win = one.length ? (has(a, week) ? a : b) : pa > pb ? a : pb > pa ? b : Math.min(a, b);
    log.push([a, b, week, pa, pb, win]);
    off.push(one.length ? (win === a ? b : a) : null);
    return win;
  };
  const won: number[] = [];
  for (const [x, y] of [[0, 7], [3, 4], [1, 6], [2, 5], [-1, -2], [-3, -4], [-5, -6]] as const) {
    const w = x < 0 ? game(won[-x - 1]!, won[-y - 1]!) : game(x, y);
    if (w === null) return null;
    won.push(w);
  }
  return { log, champ: won[6]!, off };
}

/** Games a season needs before its points a game count for the bracket. */
export const BRACKET_GAMES = 8;

/**
 * The bracket's eight: the best seasons at a position by points a game up to a finished week, hurt now or not (it is all
 * about weeks already played; Jan 2 2027, Gibbs and McCaffrey were missing). Everybody in the snapshot goes in, not
 * the pool of healthy players the other posts pick from.
 */
export function bracketEight<P extends { id: string; pos: string }>(everyone: readonly P[], intel: Pick<LabIntel, "usage">, pos: string, through: number): Array<{ p: P; ppg: number; games: number }> {
  return everyone.filter((p) => p.pos === pos).map((p) => {
    const pts = (intel.usage?.[p.id] ?? []).filter((w) => typeof w.ppr === "number" && w.w <= through).map((w) => w.ppr);
    return { p, games: pts.length, ppg: pts.length ? pts.reduce((a, b) => a + b, 0) / pts.length : 0 };
  }).filter((x) => x.games >= BRACKET_GAMES).sort((a, b) => b.ppg - a.ppg || (a.p.id < b.p.id ? -1 : 1)).slice(0, 8);
}

/** One bracket for a seed: a draw that runs out of weeks is thrown away and drawn again, whoever was winning it. */
export function drawBracket(weeks: Array<Map<number, number>>, playedWeeks: number[], rand: () => number) {
  for (let i = 0; i < 60; i++) { const r = playBracket(weeks, playedWeeks, rand); if (r) return r; }
  return null;
}

/**
 * A player's weeks for the bracket. Played = he has a stat line, or he was on the field without one (the weekly feed
 * leaves out a man nobody threw to or handed the ball: 0.0, and he did play). `why` for the others: bye when his team
 * of that time had no game, out when it had one and he took no snap, none when there is nothing to tell by.
 */
export function bracketWeeks(p: { id: string; team: string }, intel: Pick<LabIntel, "usage" | "games" | "extra">, upTo: number) {
  const points = new Map<number, number>(), rows = [...(intel.usage?.[p.id] ?? [])].filter((w) => typeof w.ppr === "number").sort((a, b) => a.w - b.w);
  for (const w of rows) if (w.w <= upTo) points.set(w.w, w.ppr);
  const snap = intel.extra?.[p.id]?.snap;
  const teamIn = (w: number) => ([...rows].reverse().find((r) => r.w < w && r.team) ?? rows.find((r) => r.w > w && r.team))?.team ?? p.team;
  const why = (w: number): WeekOff => {
    const games = (intel.games ?? []).filter((g) => g.week === w), team = teamIn(w);
    // (A week the schedule doesn't know says nothing about anybody.)
    if (games.length >= 8 && !games.some((g) => g.home === team || g.away === team)) return "bye";
    return games.length >= 8 && snap && Object.keys(snap).length ? "out" : "none";
  };
  if (snap) for (let w = 1; w <= upTo; w++) if (!points.has(w) && (snap[String(w)] ?? 0) > 0) points.set(w, 0);
  return { points, why };
}

/**
 * Blind rank: players arrive one at a time and each is locked into a slot before the next is seen.
 * The "blind" ranker goes by reputation (the Lab's 1–99 Value Grade, which is what most people
 * remember), the reveal goes by PPG, so the misses are real. Each player takes the slot his grade
 * suggests among the position's graded players, or the nearest open one.
 */
export function blindSlots(grades: number[], poolGrades: number[]): number[] {
  const sorted = [...poolGrades].sort((a, b) => b - a);
  const taken = new Set<number>();
  return grades.map((g) => {
    const above = sorted.filter((x) => x > g).length;
    const pct = sorted.length ? above / sorted.length : 0.5;
    const want = Math.min(5, Math.max(1, 1 + Math.round(pct * 4 * 2.2)));
    let best = 0, bestGap = Infinity;
    for (let s = 1; s <= 5; s++) if (!taken.has(s) && Math.abs(s - want) < bestGap) { best = s; bestGap = Math.abs(s - want); }
    taken.add(best);
    return best;
  });
}

/** Fleece or Fair stamp from the two sides' Trade Calculator values ("get" is what you receive). */
export function tradeStamp(get: number, give: number): "FLEECE" | "FAIR" | "STEAL" {
  const total = get + give;
  if (total <= 0) return "FAIR";
  const gap = (get - give) / total;
  return gap <= -0.15 ? "FLEECE" : gap >= 0.15 ? "STEAL" : "FAIR";
}

/** Initials for badge art ("Ja'Marr Chase" → "JC", "Kenneth Walker III" → "KW"). */
export function initials(name: string) {
  const parts = name.replace(/\b(Jr|Sr|II|III|IV|V)\.?$/i, "").trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1]![0] ?? "" : "")).toUpperCase().replace(/[^A-Z]/g, "");
}

/* ---------------------------------------------------------------- team colors */

/** Primary team colors (NFL), for badges and accents. Fixed so renders never depend on a feed. */
export const NFL_COLORS: Record<string, string> = {
  ARI: "#97233f", ATL: "#a71930", BAL: "#241773", BUF: "#00338d", CAR: "#0085ca", CHI: "#0b162a", CIN: "#fb4f14", CLE: "#ff3c00",
  DAL: "#003594", DEN: "#fb4f14", DET: "#0076b6", GB: "#203731", HOU: "#03202f", IND: "#002c5f", JAX: "#006778", KC: "#e31837",
  LV: "#a5acaf", LAC: "#0080c6", LAR: "#003594", LA: "#003594", MIA: "#008e97", MIN: "#4f2683", NE: "#002244", NO: "#d3bc8d",
  NYG: "#0b2265", NYJ: "#125740", PHI: "#004c54", PIT: "#ffb612", SF: "#aa0000", SEA: "#002244", TB: "#d50a0a", TEN: "#4b92db",
  WAS: "#5a1414", WSH: "#5a1414",
};

export const teamColor = (team: string) => NFL_COLORS[team.toUpperCase()] ?? "#3a3f4b";

/** Readable on a near-black background: teams whose main color is too dark use their bright secondary (stripes, bars). Mirrors social/templates/lib/teams.py. */
export const NFL_ACCENT: Record<string, string> = {
  ...NFL_COLORS,
  BAL: "#9e7c0c", CHI: "#c83803", GB: "#ffb612", HOU: "#a71930", IND: "#a2aaad", NE: "#c60c30", NYG: "#a71930",
  SEA: "#69be28", PHI: "#a5acaf", WAS: "#ffb612", WSH: "#ffb612", DAL: "#869397", LAR: "#ffa300", LA: "#ffa300", JAX: "#d7a22a",
};

export const teamAccent = (team: string) => NFL_ACCENT[team.toUpperCase()] ?? "#8a93a3";

/* ---------------------------------------------------------------- summary */

export interface DayCounts { posted: number; dropped: number; failed: number; queued: number }

/** The one daily push: what went out yesterday, in a line. */
export function summaryLine(c: DayCounts, links: number) {
  const bits = [`${c.posted} posted`];
  if (c.queued) bits.push(`${c.queued} still waiting`);
  if (c.dropped) bits.push(`${c.dropped} dropped (didn't clear the bar)`);
  if (c.failed) bits.push(`${c.failed} failed`);
  return `${bits.join(", ")}.${links ? " Tap to see them." : ""}`;
}
