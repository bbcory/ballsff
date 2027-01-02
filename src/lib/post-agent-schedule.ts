/**
 * When the TikToks go out, and how many (Jan 1, 2027). Pure, tested in tests/post-agent-schedule.test.ts.
 *
 * Times: the two promo videos take the two hours that have reached the most people so far; the others move through
 * the rest evenly, and every third day every hour is rotated, the best ones too, so each hour keeps being measured.
 * With the few posts there are, the order starts from a default and only consistent numbers move it.
 *
 * How many: five a day. Seven is tried under the rule written in docs/videos-5-or-7.md, which this file applies.
 */
import { MAX_AGE, type Readings, type Scored } from "./post-agent-learn";

/** Eastern. Nothing earlier than 10:44: a post is written at most 12 hours ahead and the render job can be 9 hours apart. */
export const HOURS = ["10:44", "11:46", "13:24", "16:12", "18:48", "20:36", "22:24"] as const;
/** The order until the numbers say otherwise: late morning and night led the first two weeks, barely. */
const DEFAULT_BEST: readonly string[] = ["11:46", "20:36", "13:24", "18:48", "16:12", "22:24", "10:44"];
/** Posts' worth of "average" every hour starts with. */
const HOUR_PRIOR = 8;

const minutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const dayNo = (day: string) => Math.round(Date.parse(`${day}T12:00:00Z`) / 86_400_000);

/** How far above or below the usual reach (views at the same age) each hour has been. Give it the fun videos only. */
export function hourValues(posts: readonly Scored[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const h of HOURS) {
    const mine = posts.filter((p) => p.time && HOURS.reduce((a, b) => (Math.abs(minutes(b) - minutes(p.time!)) < Math.abs(minutes(a) - minutes(p.time!)) ? b : a)) === h);
    if (mine.length) out[h] = mine.reduce((a, p) => a + p.reach, 0) / (mine.length + HOUR_PRIOR);
  }
  return out;
}

const rank = (values: Record<string, number>): string[] => [...HOURS].sort((a, b) => (values[b] ?? 0) - (values[a] ?? 0) || DEFAULT_BEST.indexOf(a) - DEFAULT_BEST.indexOf(b));
const turn = <T>(xs: readonly T[], by: number) => xs.map((_, i) => xs[(i + by) % xs.length]!);

/**
 * `count` times for a day's videos, the first two being the promo ones (best first). `taken` = the informative
 * video's time, which is tied to the day's games and stays where it is.
 */
export function dayTimes(day: string, taken: string | null, count: number, values: Record<string, number> = {}, /** The first of them is a film's: a best time on every day. */ film = false): string[] {
  const clear = (gap: number): string[] => HOURS.filter((h) => !taken || Math.abs(minutes(h) - minutes(taken)) >= gap);
  const free = clear(60).length >= count ? clear(60) : clear(30).length >= count ? clear(30) : [...HOURS];
  const n = dayNo(day);
  // Every third day nobody is favoured.
  if (n % 3 === 0) {
    if (!film) return turn(free, Math.floor(n / 3) % free.length).slice(0, count);
    const top = rank(values).find((h) => free.includes(h))!, others = free.filter((h) => h !== top);
    return [top, ...turn(others, Math.floor(n / 3) % others.length).slice(0, count - 1)];
  }
  const best = rank(values).filter((h) => free.includes(h)).slice(0, 2);
  const rest = free.filter((h) => !best.includes(h));
  return [...best, ...turn(rest, n % rest.length).slice(0, count - 2)];
}

/* --------------------------------------------------------------- five or seven */

export const TRIAL_DAYS = 28;
/** A video's numbers are compared this many days after it went out. */
const AT_AGE = 3;

export interface TrialPost { day: string; readings: Readings }
export interface Trial {
  state: "off" | "running" | "stop" | "keep7" | "keep5";
  /** Median views and seconds watched per video, and total views a day, for the five-a-day and seven-a-day days. */
  five?: Sum; seven?: Sum;
}
interface Sum { days: number; views: number; watch: number; perDay: number }

const since = (from: string, day: string) => dayNo(day) - dayNo(from);
/** Weeks 2 and 4 of the trial run seven a day, weeks 1 and 3 five, so both see the same weekdays. */
const isSeven = (from: string, day: string) => Math.floor(since(from, day) / 7) % 2 === 1;

export function videosOn(day: string, s: { perDay: 5 | 7; trialFrom: string }, trial: Trial["state"] = "running"): 5 | 7 {
  if (s.trialFrom) {
    const d = since(s.trialFrom, day);
    if (d >= 0 && d < TRIAL_DAYS) return trial !== "stop" && isSeven(s.trialFrom, day) ? 7 : 5;
  }
  return s.perDay;
}

const median = (xs: number[]) => {
  const v = [...xs].sort((a, b) => a - b), m = v.length >> 1;
  return v.length ? (v.length % 2 ? v[m]! : (v[m - 1]! + v[m]!) / 2) : 0;
};

function sum(posts: readonly TrialPost[]): Sum {
  const read = posts.flatMap((p) => {
    for (const d of [0, 1, -1, 2, -2]) {
      const age = AT_AGE + d;
      const r = age >= 1 && age <= MAX_AGE ? p.readings[String(age)] : undefined;
      if (r) return [{ day: p.day, views: r[0], watch: r[1] }];
    }
    return [];
  });
  const days = [...new Set(read.map((p) => p.day))];
  return {
    days: days.length, views: median(read.map((p) => p.views)), watch: median(read.map((p) => p.watch)),
    perDay: days.length ? median(days.map((d) => read.filter((p) => p.day === d).reduce((a, p) => a + p.views, 0))) : 0,
  };
}

/** Where the 5-or-7 trial stands. The numbers that end it are in docs/videos-5-or-7.md. */
export function trialVerdict(posts: readonly TrialPost[], trialFrom: string, today: string): Trial {
  if (!trialFrom || since(trialFrom, today) < 0) return { state: "off" };
  // Only days old enough to have been read at AT_AGE.
  const inside = posts.filter((p) => { const d = since(trialFrom, p.day); return d >= 0 && d < TRIAL_DAYS && since(p.day, today) > AT_AGE; });
  const five = sum(inside.filter((p) => !isSeven(trialFrom, p.day))), seven = sum(inside.filter((p) => isSeven(trialFrom, p.day)));
  const out = { five, seven };
  if (five.days >= 5 && seven.days >= 5 && seven.views < 0.7 * five.views) return { state: "stop", ...out };
  if (since(trialFrom, today) < TRIAL_DAYS + AT_AGE) return { state: "running", ...out };
  const pass = five.days >= 10 && seven.days >= 10 && seven.views >= 0.9 * five.views && seven.watch >= 0.9 * five.watch && seven.perDay >= 1.1 * five.perDay;
  return { state: pass ? "keep7" : "keep5", ...out };
}
