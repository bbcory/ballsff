/**
 * Which fun TikTok goes out next (Dec 26, 2026). Pure, tested in tests/post-agent-rotation.test.ts.
 *
 * There used to be a fixed list per weekday, plus four backups always tried in the same order without looking at
 * what had already gone out. On Dec 25 two planned videos couldn't be made, both fell through to the Random Week
 * Bracket, and with the planned one that night it went out three times in a day (twice as the same bracket).
 *
 * Now every pick, planned or backup, comes from one list: all the templates that suit the day, the one that has
 * waited longest first. Never twice in a day, and three days apart whenever anything else can be made.
 *
 * Since Jan 1, 2027 the account's own numbers (post-agent-learn.ts) choose inside those rules: most picks go to what
 * is watched most, the rest to what is new or rarely tried. A new template needs one line in FUN_TEMPLATES here.
 */
import { seeded, type VideoTemplate } from "./post-agent";
import { EXPLORE, type Taste } from "./post-agent-learn";

/**
 * Sunday = 0. Left out = any day. `sundayNight` = can be made while Sunday's games are still being counted.
 * `perWeek` = at most so many in any seven days; `family` = two of one family never go out on the same day.
 */
interface Fit { days?: readonly number[]; sundayNight?: true; perWeek?: number; family?: string }

/**
 * Off until somebody has a better idea (Cory, Jan 2 2027; middle views since Dec 16: nuclear 153, power 133, sim 115, guess 113,
 * spotlight 104, against 430 for the best). Nothing here is planned or made, and a post already planned with one gets another video.
 * To bring one back, take it off this list.
 */
export const OFF_TEMPLATES: readonly VideoTemplate[] = ["app-spotlight", "guess-the-player", "sim-10000", "power-12", "go-nuclear"];
export const isOff = (t: string) => (OFF_TEMPLATES as readonly string[]).includes(t);

export const FUN_TEMPLATES = {
  // Tied to the football week.
  "points-replay": { days: [1, 2] },
  "perfect-lineup": { days: [2, 3] },
  "power-12": { days: [2, 3, 4] },
  "go-nuclear": { days: [4, 5, 6, 0] },
  "sim-10000": { days: [3, 4, 5, 6, 0] },
  "would-you-rather": { days: [2, 3, 4, 5, 6, 0] },
  // Any day.
  "draft-clock": {}, "trade-chain": {}, "four-doors": {},
  "fleece-or-fair": {}, "blind-rank": {}, "random-week-bracket": { perWeek: 2, family: "bracket" }, "guess-the-player": {}, "birthday-picks": {}, "stat-shock": {},
  "random-year-bracket": { sundayNight: true, perWeek: 1, family: "bracket" },   // (history: nothing in it is being played)
  "stat-by-stat": { sundayNight: true }, "odd-one-out": { sundayNight: true }, "perfect-season": { sundayNight: true },
} as const satisfies Partial<Record<VideoTemplate, Fit>>;
export type FunTemplate = keyof typeof FUN_TEMPLATES;
const ALL = (Object.keys(FUN_TEMPLATES) as FunTemplate[]).filter((t) => !isOff(t));
export const isFun = (t: string): t is FunTemplate => t in FUN_TEMPLATES;

/** The slots these fill (post-agent-schedule.ts picks their times). */
export const FUN_SLOTS = [11, 12, 13] as const;
/** The same on a seven-a-day day. */
export const FUN_SLOTS_SEVEN = [11, 12, 13, 16, 17] as const;
/** On a Sunday these go out at night, while the games are still being counted. */
const SUNDAY_NIGHT_SLOTS = [13, 15, 17];

/** A video already made, or planned. */
export interface Use { day: string; slot: number; template: string }

/** Days between two posts of one template: what we want, then what we'll accept before leaving a slot empty. Never 0. */
export const GAPS = [3, 2, 1] as const;
/** How far back to look. */
export const LOOK_BACK_DAYS = 21;

const dayNo = (day: string) => Math.round(Date.parse(`${day}T12:00:00Z`) / 86_400_000);
const dow = (day: string) => new Date(`${day}T12:00:00Z`).getUTCDay();

/** Days to the nearest other post of this template, before or after. */
export function gapTo(template: string, day: string, uses: readonly Use[]): number {
  let gap = Infinity;
  for (const u of uses) if (u.template === template) gap = Math.min(gap, Math.abs(dayNo(u.day) - dayNo(day)));
  return gap;
}

const fits = (t: FunTemplate, day: string, slot: number) => {
  const f: Fit = FUN_TEMPLATES[t], d = dow(day);
  return (!f.days || f.days.includes(d)) && (d !== 0 || !SUNDAY_NIGHT_SLOTS.includes(slot) || f.sundayNight === true);
};

/** Its own limits (perWeek, family), which hold even when a slot would stay empty. */
export function allowed(t: FunTemplate, day: string, uses: readonly Use[]): boolean {
  const f: Fit = FUN_TEMPLATES[t], d = dayNo(day), on = uses.filter((u) => u.template === t).map((u) => dayNo(u.day));
  if (f.family && uses.some((u) => u.day === day && u.template !== t && isFun(u.template) && (FUN_TEMPLATES[u.template] as Fit).family === f.family)) return false;
  // Every seven days this one would be in.
  if (f.perWeek) for (let from = d - 6; from <= d; from++) if (on.filter((x) => x >= from && x < from + 7).length >= f.perWeek) return false;
  return true;
}

/**
 * Every template worth trying for a slot, best first. Templates that suit the day come first at each gap; ones that
 * don't are only there so a slot isn't lost (their builders say no when the day really is wrong for them).
 */
export function rankFun(day: string, slot: number, uses: readonly Use[], taste?: Taste): FunTemplate[] {
  const rand = seeded(dayNo(day) * 31 + slot * 97);
  const known = taste && Object.keys(taste.value).length > 0;
  // One pick in three or so goes to whatever has the fewest posts, so a new one gets its chance.
  const explore = known && seeded(dayNo(day) * 131 + slot * 7 + 1)() < EXPLORE;
  const list = ALL.filter((t) => allowed(t, day, uses)).map((t) => {
    const gap = gapTo(t, day, uses), f: Fit = FUN_TEMPLATES[t];
    // One that only suits a few days a week goes ahead of one that can wait for tomorrow.
    const wait = Math.min(gap, 14) + (f.days && f.days.length <= 3 ? 4 : 0);
    return { t, gap, ok: fits(t, day, slot), wait, tie: rand() };
  });
  const tier = (x: (typeof list)[number]) => { const i = GAPS.findIndex((g) => x.gap >= g); return i < 0 ? 99 : i * 2 + (x.ok ? 0 : 1); };
  const broken = (x: (typeof list)[number]) => (taste?.broken.has(x.t) ? 100 : 0);
  const posts = (t: string) => taste?.value[t]?.n ?? 0;
  // A little for having waited, so a middling one isn't shut out for good.
  const worth = (x: (typeof list)[number]) => (taste?.value[x.t]?.score ?? 0) + 0.02 * Math.min(x.wait, 10);
  const within = (a: (typeof list)[number], b: (typeof list)[number]) =>
    !known ? b.wait - a.wait : explore ? posts(a.t) - posts(b.t) || b.wait - a.wait : worth(b) - worth(a);
  return list.filter((x) => tier(x) < 99).sort((a, b) => broken(a) + tier(a) - (broken(b) + tier(b)) || within(a, b) || a.tie - b.tie).map((x) => x.t);
}

/** The day's three, in slot order. Slots already in `uses` keep what they have. */
export function planFun(day: string, uses: readonly Use[] = [], taste?: Taste, slots: readonly number[] = FUN_SLOTS): FunTemplate[] {
  const seen = [...uses];
  const out = new Map<number, FunTemplate>();
  for (const s of slots) {
    const has = uses.find((u) => u.day === day && u.slot === s);
    if (has && isFun(has.template)) out.set(s, has.template);
  }
  // Sunday night has the shortest list, so it picks first.
  const night = (s: number) => (dow(day) === 0 && SUNDAY_NIGHT_SLOTS.includes(s) ? 0 : 1);
  const order = [...slots].sort((a, b) => night(a) - night(b));
  for (const s of order) {
    if (out.has(s)) continue;
    const t = rankFun(day, s, seen, taste)[0]!;
    out.set(s, t);
    seen.push({ day, slot: s, template: t });
  }
  return slots.map((s) => out.get(s)!);
}

/**
 * What to try, in order, when a slot is written. The planned one goes first unless a video already made is too close
 * to it (`made`); everything after it also keeps clear of what is still planned (`planned`).
 */
export function tryOrder(planned: string, day: string, slot: number, made: readonly Use[], stillPlanned: readonly Use[], taste?: Taste): FunTemplate[] {
  const rest = rankFun(day, slot, [...made, ...stillPlanned], taste).filter((t) => t !== planned);
  return isFun(planned) && !isOff(planned) && gapTo(planned, day, made) >= GAPS[1] && allowed(planned, day, made) ? [planned, ...rest] : rest;
}
