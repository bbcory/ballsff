/**
 * The BB Sports posting plan (pure, tested): which post goes on which app at
 * what time, every day of the week, built from 2026 posting-time research and
 * the fantasy week's own rhythm (recaps Monday, waivers Tuesday, trades
 * Wednesday, start/sit Thursday, last calls Sunday morning).
 *
 * Times are Eastern (most US fantasy players are Eastern or Central). Slots
 * sit a few minutes off the hour on purpose: on-the-hour is when the most
 * scheduled posts go out, so the feed is most crowded.
 */
import type { GraphicTemplate } from "@/components/creator/graphic-model";
import { APP_KINDS, FAN_KINDS, inSeason, isAppKind, isFanKind, SPORT_LABEL, type AppKind, type DailySport, type FanMode } from "./app-post-kinds";
import { streamOn } from "./stream-plan";

export type Platform = "x" | "tiktok" | "instagram";
export type TradeKind = "trade_fair" | "trade_idea" | "trade_trap";
export type SlotKind = GraphicTemplate | TradeKind | FanMode | AppKind;
export type Lane = "fantasy" | "app";

export const PLATFORMS: { key: Platform; label: string; enabled: boolean; format: "story" | "portrait"; detail: string }[] = [
  { key: "x", label: "X", enabled: true, format: "portrait", detail: "4:5 image + short post. Posts itself once approved." },
  { key: "tiktok", label: "TikTok", enabled: true, format: "story", detail: "9:16 photo carousel + caption. Posted by hand from the phone." },
  { key: "instagram", label: "Instagram", enabled: false, format: "portrait", detail: "Coming later: 4:5 carousel." },
];

export const TRADE_KINDS: Record<TradeKind, { title: string; headline: string; question: string }> = {
  trade_fair: { title: "Fair or fleece?", headline: "Fair or fleece? You make the call", question: "A close trade the audience votes on" },
  trade_idea: { title: "Trade idea of the day", headline: "Trade idea: sell high, buy low", question: "Sell a hot player for a cold one at about the same value" },
  trade_trap: { title: "Looks even. Isn't.", headline: "Looks even. The calculator disagrees.", question: "Similar-looking players, very different value" },
};

export const isTradeKind = (k: string): k is TradeKind => k === "trade_fair" || k === "trade_idea" || k === "trade_trap";

export interface PlanSlot { time: string; platform: Platform; kind: SlotKind; why: string; sport?: string; lane?: Lane }

/* ------------------------------------------------------------------ */
/* Research behind the times (shown in the calendar's "Why these times") */
/* ------------------------------------------------------------------ */

export const POSTING_RESEARCH: { title: string; finding: string; source: string; url: string }[] = [
  { title: "X: midweek mornings", finding: "Across 8.7M posts, Tuesday 9 AM was the top slot, with Wednesday 9–10 AM next; Wednesday, Tuesday and Thursday were the best days.", source: "Buffer, 2026", url: "https://buffer.com/resources/best-time-to-post-on-twitter-x/" },
  { title: "X: midday to evening", finding: "Nearly 2B engagements put X's best window at 12–6 PM, Tuesday through Thursday.", source: "Sprout Social, 2026", url: "https://sproutsocial.com/insights/best-times-to-post-on-twitter/" },
  { title: "X: sports is different", finding: "Sports content on X peaked 7–9 PM every day, and weekends beat weekdays by about 16% for sports accounts.", source: "Comscore", url: "https://www.comscore.com/Insights/Blog/The-Best-and-Worst-Times-for-Sports-Brands-to-Post-on-Social-Media" },
  { title: "TikTok: midweek afternoons", finding: "Tuesday–Thursday 2–6 PM was the most consistent window across 2B engagements.", source: "Sprout Social, 2026", url: "https://sproutsocial.com/insights/best-times-to-post-on-tiktok/" },
  { title: "TikTok: evenings and Sunday night", finding: "Views concentrate 6–8 PM all week, with Sunday 8 PM the biggest traffic point.", source: "Metricool, 2026", url: "https://metricool.com/best-time-post-tiktok/" },
  { title: "TikTok: mornings work too", finding: "In 4,500+ scheduled videos, 9 AM–noon beat 6–9 PM on six of seven days; Tuesday was best, Friday weakest.", source: "PostEverywhere, 2026", url: "https://posteverywhere.ai/blog/best-time-to-post-on-tiktok" },
];

export const PLAN_PRINCIPLES = [
  "X gets the morning and lunch posts (midweek research) plus a 7–9 PM sports post every day.",
  "TikTok gets a morning post, an afternoon post (2–6 PM) and an evening post (7–9 PM); Sunday's last post lands at 8 PM.",
  "Sunday TikToks stay out of 1–7 PM: live games own people's attention and the For You page.",
  "The fantasy week sets the topic: recaps Monday, waivers Tuesday, trades Wednesday, start/sit Thursday–Saturday, final calls Sunday before 1 PM.",
  "Trade calculator posts run every day on both apps: people argue about trades, and every one shows the calculator working.",
  "NFL fantasy is the majority in football season (at least three posts a day per app); basketball, hockey, baseball and college football fantasy join when they're in season.",
  "Every app gets one app post a day: last night's scores on X each morning (a BB Sports Games post on Fridays), and a rotation of card pulls, Games, new features, scores and tonight's games on TikTok at lunch.",
  "Big moments jump the line: a huge individual night in any sport becomes a ready post within 10 minutes, on top of the plan (four a day at most).",
  "No app ever goes past five planned posts a day; when the extras would push it over, the lightest football post of the day gives way.",
  "No two posts in a row on one app share a design, and no player repeats within three days.",
  "Posts go out a few minutes off the hour, when fewer scheduled posts compete.",
];

/* ------------------------------------------------------------------ */
/* The weekly plan. Index 0 = Sunday.                                   */
/* ------------------------------------------------------------------ */

const S = (time: string, platform: Platform, kind: SlotKind, why: string): PlanSlot => ({ time, platform, kind, why });

/** In-season week (September – mid January). */
export const IN_SEASON_WEEK: PlanSlot[][] = [
  // Sunday: last calls before 1 PM kickoffs, then the big Sunday-night window.
  [
    S("09:14", "x", "matchup_tiers", "Final start/sit tiers while people set lineups"),
    S("09:32", "tiktok", "matchup_tiers", "Sunday-morning scroll before games"),
    S("11:16", "tiktok", "tough", "Last sit calls before inactives"),
    S("11:44", "x", "start_sit", "Inactives window: last lineup questions"),
    S("16:05", "x", "trade_trap", "Between game windows; sports X is busiest on weekends"),
    S("20:06", "tiktok", "top_performers", "Sunday 8 PM is TikTok's biggest traffic point"),
    S("20:34", "x", "top_performers", "Sports X peaks 7–9 PM"),
    S("21:24", "tiktok", "trade_trap", "Games are over: Sunday-night trade talk while traffic is still high"),
  ],
  // Monday: recap day. Monday is TikTok's weakest day, so three posts there.
  [
    S("09:08", "x", "booms", "Morning recap while people check scores"),
    S("09:41", "tiktok", "booms", "Morning recap carousel"),
    S("12:22", "x", "duds", "Lunch scroll"),
    S("16:14", "tiktok", "trade_fair", "After-work scroll: a trade to argue about"),
    S("17:28", "x", "trade_fair", "Fair or fleece before Monday Night Football"),
    S("19:46", "x", "panic", "Sports X evening peak, before MNF kickoff"),
    S("20:12", "tiktok", "panic", "Evening views peak"),
  ],
  // Tuesday: waiver day (claims run overnight). Best X slot of the week: 9 AM.
  [
    S("09:04", "x", "waiver", "Tuesday 9 AM: X's top slot of the week, and waiver day"),
    S("09:26", "tiktok", "waiver", "Morning: best TikTok day for morning posts"),
    S("11:38", "x", "waiver_tiers", "Late morning, still inside the 9–11 AM window"),
    S("14:46", "tiktok", "risers", "Midweek afternoon window"),
    S("16:08", "tiktok", "trade_idea", "Tuesday 4 PM is a top TikTok slot"),
    S("17:32", "x", "risers", "Inside the 12–6 PM window"),
    S("19:24", "x", "trade_idea", "Evening sports peak, before claims lock"),
    S("21:08", "tiktok", "waiver_tiers", "Last call before waivers run overnight"),
  ],
  // Wednesday: trade day. The strongest day on both apps.
  [
    S("09:12", "x", "buy_low", "Wednesday 9–10 AM: next-best X slots"),
    S("09:44", "tiktok", "buy_low", "Morning window"),
    S("10:36", "x", "trade_fair", "Still the midweek-morning X peak"),
    S("13:18", "x", "sell_high", "Midday window"),
    S("14:24", "tiktok", "trade_fair", "Wednesday 2–5 PM TikTok window"),
    S("17:06", "tiktok", "sell_high", "After-work scroll"),
    S("19:38", "x", "trade_trap", "Sports X evening peak"),
    S("20:16", "tiktok", "trade_trap", "Evening views peak"),
  ],
  // Thursday: start/sit opens (TNF kicks off 8:15 PM).
  [
    S("09:22", "x", "matchup_tiers", "Midweek morning window"),
    S("09:34", "tiktok", "start_sit", "Morning window"),
    S("12:16", "x", "smash", "Lunch scroll"),
    S("14:42", "tiktok", "smash", "Thursday 1–5 PM TikTok window"),
    S("16:28", "x", "trade_fair", "Afternoon window"),
    S("17:44", "tiktok", "trade_idea", "After-work scroll"),
    S("19:18", "x", "start_sit", "Before Thursday Night Football"),
  ],
  // Friday: weakest TikTok day; keep it to the strongest topics.
  [
    S("09:28", "x", "tough", "Morning window"),
    S("09:46", "tiktok", "tough", "Mornings beat evenings on Fridays"),
    S("13:04", "x", "plays", "Lunch scroll"),
    S("15:36", "tiktok", "plays", "Friday 3–5 PM window"),
    S("19:52", "x", "trade_trap", "Sports X evening peak"),
    S("20:08", "tiktok", "trade_fair", "Evening views: a trade to argue about going into the weekend"),
  ],
  // Saturday: sports X does well on weekends; TikTok is contested, keep it light.
  [
    S("10:58", "x", "playoffs", "Weekend late morning"),
    S("11:34", "tiktok", "start_sit", "Weekend late-morning scroll"),
    S("15:02", "x", "trade_idea", "Weekend afternoon"),
    S("17:06", "tiktok", "trade_fair", "Saturday 5 PM: a top TikTok slot in Buffer's data"),
    S("19:48", "tiktok", "smash", "Saturday 7–9 PM window"),
    S("20:12", "x", "start_sit", "Sports X evening peak, the night before games"),
  ],
];

/** Offseason (mid January – August): dynasty, rankings and trades. Three posts a day per app. */
export const OFFSEASON_WEEK: PlanSlot[][] = [0, 1, 2, 3, 4, 5, 6].map((d) => {
  const morning: SlotKind = (["outlook", "risers", "spotlight", "outlook", "buy_low", "spotlight", "risers"] as SlotKind[])[d]!;
  const trade: TradeKind = (["trade_fair", "trade_trap", "trade_idea", "trade_fair", "trade_trap", "trade_idea", "trade_fair"] as TradeKind[])[d]!;
  const evening: SlotKind = (["sell_high", "outlook", "buy_low", "risers", "sell_high", "outlook", "spotlight"] as SlotKind[])[d]!;
  return [
    S("09:16", "x", morning, "Morning window"),
    S("09:38", "tiktok", morning, "Morning window"),
    S(d >= 2 && d <= 4 ? "14:26" : "15:12", "tiktok", trade, "Afternoon window"),
    S("12:42", "x", trade, "Midday window"),
    S("19:34", "x", evening, "Sports X evening peak"),
    S("20:06", "tiktok", evening, "Evening views peak"),
  ];
});

/* ------------------------------------------------------------------ */
/* Other sports and app posts, mixed into the football plan.            */
/* ------------------------------------------------------------------ */

const FAN_ROTATION: FanMode[] = ["fan_hot", "fan_adds", "fan_breakouts", "fan_hot", "fan_adds", "fan_hot", "fan_breakouts"];
// Sunday → Saturday. Games on Monday and Friday.
const TIKTOK_APP: AppKind[] = ["app_cards", "app_games", "app_cards", "app_scores", "app_feature", "app_games", "app_tonight"];

/** Which daily sport fills an other-sport fantasy slot that day. */
export function otherSport(day: string, prefer?: DailySport): DailySport | null {
  const live = (["nba", "nhl", "mlb"] as DailySport[]).filter((s) => inSeason(s, day));
  if (prefer && live.includes(prefer)) return prefer;
  if (!live.length) return null;
  return live[(dayIndex(day) % live.length + live.length) % live.length]!;
}

/** Extra posts for one day: other sports in season and one app post per app. */
export function mixSlots(day: string): PlanSlot[] {
  const w = weekdayOf(day), nfl = inSeason("nfl", day), out: PlanSlot[] = [];
  const add = (time: string, platform: Platform, kind: SlotKind, why: string, sport: string, lane: Lane) => out.push({ time, platform, kind, why, sport, lane });
  // X: last night's finals every morning (sports X readers check scores first thing); Fridays it's a Games post (the daily puzzles reset at midnight).
  if (w === 5) add("08:36", "x", "app_games", "Friday morning: today's puzzles just reset", "all", "app");
  else add("08:36", "x", "app_scores", "Morning scores check, before the 9 AM X peak", "all", "app");
  // TikTok: an app post at lunch, rotating cards, features, scores and tonight's slate.
  add("12:18", "tiktok", TIKTOK_APP[w]!, "Lunch scroll (TikTok's 12–1 PM check-in)", "all", "app");
  if (nfl && w === 2) add("21:36", "x", "app_feature", "Late-evening X: what's new in the app", "all", "app");
  if (nfl && w === 6) add("22:06", "x", "app_cards", "Saturday night: the day's best pulls", "all", "app");
  // TikTok LIVE days (stream-plan.ts): a teaser before each stream, kept ahead of every other extra.
  const live = streamOn(day);
  if (live) add(live.teaser, "tiktok", "app_live", `Teaser: ${live.title} at ${live.time} ET. ${live.why}`, "nfl", "app");
  // Other sports' fantasy, when they're in season.
  if (nfl) {
    if (w === 6 && inSeason("ncaaf", day)) add("10:24", "x", "fan_hot", "College football Saturday morning", "ncaaf", "fantasy");
    // Wednesdays go to hockey while it's in season; other days to basketball.
    else { const s = otherSport(day, w === 3 ? "nhl" : "nba"); if (s) add("17:14", "x", FAN_ROTATION[w]!, "Before evening tip-offs and puck drops", s, "fantasy"); }
    if ([2, 4, 6].includes(w)) { const s = otherSport(day, "nba"); if (s) add("18:22", "tiktok", FAN_ROTATION[w]!, "Evening views, before games start", s, "fantasy"); }
  } else {
    const s = otherSport(day);
    if (s) { add("17:14", "x", FAN_ROTATION[w]!, "Before evening games", s, "fantasy"); add("18:22", "tiktok", FAN_ROTATION[(w + 2) % 7]!, "Evening views, before games start", s, "fantasy"); }
  }
  return out;
}

/** When a day runs past five posts on one app, the lightest football post gives way first. */
export const DROP_ORDER: SlotKind[] = ["duds", "risers", "waiver_tiers", "plays", "panic", "tough", "smash", "sell_high", "matchup_tiers", "booms", "playoffs", "spotlight", "outlook", "buy_low", "waiver", "start_sit", "top_performers", "trade_idea", "trade_trap", "trade_fair"];
export const MAX_PER_APP = 5;

/** NFL regular season runs early September to early January. */
export function seasonPhase(day: string): "in_season" | "offseason" {
  const [, m, d] = day.split("-").map(Number) as [number, number, number];
  if (m >= 9) return "in_season";
  if (m === 1 && d <= 11) return "in_season";
  return "offseason";
}

export function weekdayOf(day: string) {
  return new Date(`${day}T12:00:00Z`).getUTCDay();
}

/* ------------------------------------------------------------------ */
/* Looks: rotate so the same app never shows the same design twice in a row. */
/* ------------------------------------------------------------------ */

export const LOOK_ORDER = ["metal", "blitz", "scoreboard", "headline", "carbon"] as const;

export function dayIndex(day: string) {
  return Math.floor(Date.parse(`${day}T00:00:00Z`) / 86_400_000);
}

/** The n-th post of the day on one app gets look (day + n), so consecutive posts always differ. */
export function lookFor(day: string, platform: Platform, nthOnPlatform: number) {
  const offset = platform === "tiktok" ? 2 : platform === "instagram" ? 4 : 0;
  return LOOK_ORDER[(dayIndex(day) * 3 + nthOnPlatform + offset) % LOOK_ORDER.length]!;
}

export interface PlannedItem { day: string; slot: number; time: string; platform: Platform; kind: SlotKind; look: string; why: string; format: "story" | "portrait"; sport: string; lane: Lane }

/** Football posts plus the day's other sports and app posts, at most five per app. */
export function daySlots(day: string): PlanSlot[] {
  const week = seasonPhase(day) === "in_season" ? IN_SEASON_WEEK : OFFSEASON_WEEK;
  const football: PlanSlot[] = (week[weekdayOf(day)] ?? []).map((s) => ({ ...s, sport: "nfl", lane: "fantasy" as Lane }));
  const extra = mixSlots(day);
  const out: PlanSlot[] = [];
  for (const app of PLATFORMS.map((p) => p.key)) {
    const f = football.filter((s) => s.platform === app), x = extra.filter((s) => s.platform === app);
    // Football keeps at least three a day; extras fill the rest up to five.
    while (f.length + x.length > MAX_PER_APP && f.length > 3) {
      const rank = (k: SlotKind) => { const i = DROP_ORDER.indexOf(k); return i === -1 ? Infinity : i; };
      let worst = 0;
      f.forEach((s, i) => { if (rank(s.kind) < rank(f[worst]!.kind)) worst = i; });
      f.splice(worst, 1);
    }
    // Over five even then: app extras give way before other-sport fantasy, the morning scores last.
    const keep = (s: PlanSlot) => (s.kind === "app_live" ? 4 : s.lane === "fantasy" ? 3 : s.kind === "app_scores" || s.kind === "app_games" ? 2 : 1);
    while (f.length + x.length > MAX_PER_APP) { let low = 0; x.forEach((s, i) => { if (keep(s) < keep(x[low]!)) low = i; }); x.splice(low, 1); }
    out.push(...f, ...x);
  }
  return out;
}

/**
 * TikTok Studio's scheduler only offers 5-minute marks, and TikToks are
 * scheduled by hand there, so their times sit on the nearest mark. X keeps its
 * exact minute (it posts itself).
 */
export function snapTime(time: string, step = 5, up = false) {
  const [h, m] = time.split(":").map(Number) as [number, number];
  let t = h * 60 + m;
  t = up ? Math.ceil(t / step) * step : Math.round(t / step) * step;
  t = Math.min(t, 23 * 60 + 55);
  return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
}
export const handScheduled = (platform: string) => platform !== "x";

/** Every planned post for one day, enabled apps only. */
export function planDay(day: string, enabled: Platform[] = PLATFORMS.filter((p) => p.enabled).map((p) => p.key)): PlannedItem[] {
  const slots = daySlots(day).filter((s) => enabled.includes(s.platform)).map((s) => (handScheduled(s.platform) ? { ...s, time: snapTime(s.time) } : s)).sort((a, b) => a.time.localeCompare(b.time));
  const seen: Record<string, number> = {};
  return slots.map((s, slot) => {
    const n = seen[s.platform] ?? 0;
    seen[s.platform] = n + 1;
    const format = PLATFORMS.find((p) => p.key === s.platform)?.format ?? "portrait";
    return { day, slot, time: s.time, platform: s.platform, kind: s.kind, look: lookFor(day, s.platform, n), why: s.why, format, sport: s.sport ?? "nfl", lane: s.lane ?? "fantasy" };
  });
}

export function slotTitle(kind: string, sport = "nfl") {
  if (isTradeKind(kind)) return TRADE_KINDS[kind].title;
  if (isFanKind(kind)) return `${SPORT_LABEL[sport] ?? sport.toUpperCase()}: ${FAN_KINDS[kind].title.toLowerCase()}`;
  if (isAppKind(kind)) return APP_KINDS[kind].title;
  return "";
}

/** Fantasy playoff weeks (15–17) have no "playoff targets" left to chase. */
export function adjustKind(kind: SlotKind, nflWeek: number): SlotKind {
  if (kind === "playoffs" && nflWeek >= 14) return "plays";
  return kind;
}

/* ------------------------------------------------------------------ */
/* Time zone: Eastern wall-clock time → UTC instant.                    */
/* ------------------------------------------------------------------ */

function easternParts(ms: number) {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(new Date(ms));
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? "0");
  return { y: get("year"), m: get("month"), d: get("day"), h: get("hour") % 24, min: get("minute") };
}

export function easternToUtc(day: string, time: string): string {
  const [y, m, d] = day.split("-").map(Number) as [number, number, number];
  const [h, min] = time.split(":").map(Number) as [number, number];
  const target = Date.UTC(y, m - 1, d, h, min);
  // Eastern is UTC-5 or UTC-4; try both and keep the one that reads back right.
  for (const offset of [5, 4]) {
    const guess = target + offset * 3_600_000;
    const p = easternParts(guess);
    if (Date.UTC(p.y, p.m - 1, p.d, p.h, p.min) === target) return new Date(guess).toISOString();
  }
  return new Date(target + 5 * 3_600_000).toISOString();
}

export function easternDay(ms = Date.now()) {
  const p = easternParts(ms);
  return `${p.y}-${String(p.m).padStart(2, "0")}-${String(p.d).padStart(2, "0")}`;
}

export function addDays(day: string, n: number) {
  return new Date(Date.parse(`${day}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
}

/* ------------------------------------------------------------------ */
/* Captions                                                            */
/* ------------------------------------------------------------------ */

const TAGS: Partial<Record<SlotKind, string[]>> = {
  waiver: ["waiverwire", "fantasyfootballadvice"],
  waiver_tiers: ["waiverwire", "fantasyfootballadvice"],
  start_sit: ["startsit", "fantasyfootballadvice"],
  matchup_tiers: ["startsit", "fantasyfootballadvice"],
  smash: ["startsit", "fantasyfootballadvice"],
  tough: ["startsit", "fantasyfootballadvice"],
  buy_low: ["fantasytrades", "dynastyfootball"],
  sell_high: ["fantasytrades", "dynastyfootball"],
  trade_fair: ["fantasytrades", "tradecalculator"],
  trade_idea: ["fantasytrades", "tradecalculator"],
  trade_trap: ["fantasytrades", "tradecalculator"],
  outlook: ["dynastyfootball", "fantasyfootballadvice"],
  booms: ["fantasyfootballrecap", "nfl"],
  duds: ["fantasyfootballrecap", "nfl"],
  top_performers: ["fantasyfootballrecap", "nfl"],
};

const SPORT_TAGS: Record<string, string[]> = { nba: ["fantasybasketball", "nba"], nhl: ["fantasyhockey", "nhl"], mlb: ["fantasybaseball", "mlb"], ncaaf: ["collegefootball", "cfb"] };
const APP_TAGS: Record<AppKind, string[]> = { app_scores: ["sports", "scores"], app_tonight: ["sports", "gamenight"], app_cards: ["sportscards", "packopening"], app_feature: ["sportsapp", "fantasysports"], app_moment: ["sports", "highlights"], app_games: ["sportstrivia", "sportsgames"], app_live: ["fantasyfootball", "tiktoklive"] };

export function hashtagsFor(kind: SlotKind, platform: Platform, sport = "nfl") {
  const base = kind === "app_moment" ? [SPORT_TAGS[sport]?.[1] ?? sport, "highlights", "bbsports"] : isAppKind(kind) ? [...APP_TAGS[kind], "bbsports"] : sport !== "nfl" && SPORT_TAGS[sport] ? [...SPORT_TAGS[sport]!, "fantasysports"] : ["fantasyfootball", ...(TAGS[kind] ?? ["fantasyfootballadvice"])];
  // X: two tags read as natural; TikTok: four or five help discovery.
  return (platform === "x" ? base.slice(0, 2) : [...new Set([...base, sport === "nfl" ? "nfl" : "sports", "bbsports"])].slice(0, 5)).map((t) => `#${t}`);
}

const ASK: Partial<Record<SlotKind, string>> = {
  trade_fair: "Who wins this one?",
  trade_trap: "Would you have taken it?",
  trade_idea: "Would you make this move?",
  start_sit: "Who are you starting?",
  waiver: "Who's your first claim?",
  buy_low: "Buying or passing?",
  sell_high: "Selling or riding it out?",
  panic: "Hold or move on?",
  fan_adds: "Who are you adding?",
  fan_hot: "Who's on your roster?",
  app_cards: "What's the best card you've pulled?",
  app_tonight: "Which one are you watching?",
  app_scores: "Best finish of the night?",
  app_moment: "Where does this one rank?",
  app_games: "How far would you get?",
  app_live: "Who are you stuck between?",
};

/** X post: a hook line, up to three names, a question, two tags. Always 280 characters or fewer, no link (links cost more to post). */
export function xPostText(kind: SlotKind, headline: string, names: string[], line?: string, sport = "nfl", askText?: string) {
  const parts = [headline.trim()];
  if (line?.trim()) parts.push(line.trim());
  if (names.length) parts.push(names.slice(0, 3).join(" · "));
  const ask = askText ?? ASK[kind];
  if (ask) parts.push(ask);
  parts.push(`Free on BB Sports ${hashtagsFor(kind, "x", sport).join(" ")}`);
  let text = parts.join("\n\n");
  while (text.length > 280 && parts.length > 2) { parts.splice(1, 1); text = parts.join("\n\n"); }
  return text.slice(0, 280);
}

/** TikTok caption: hook, one line per player, a question, then tags. */
export function tiktokCaption(kind: SlotKind, headline: string, lines: string[], sport = "nfl", askText?: string) {
  const ask = askText ?? ASK[kind];
  return [headline.trim(), lines.slice(0, 5).join("\n"), ask ?? "", "Free on the App Store: BB Sports (link in bio)", hashtagsFor(kind, "tiktok", sport).join(" ")].filter((p) => p.trim()).join("\n\n").slice(0, 2200);
}

/** What a post shows, for writing its caption: the headline, one line per player or item, and an optional closing question. */
export interface CaptionFacts { headline: string; lines: string[]; names: string[]; line?: string; ask?: string }

/** The caption for a post as it stands (the calendar rewrites it whenever the post changes). */
export function captionFromFacts(kind: SlotKind, platform: Platform, sport: string, f: CaptionFacts): string {
  if (platform === "x") return xPostText(kind, f.headline, f.names, f.line, sport, f.ask || undefined);
  return tiktokCaption(kind, f.headline, f.lines, sport, f.ask || undefined);
}
