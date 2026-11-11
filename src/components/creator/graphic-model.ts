import { z } from "zod";
import { statSheet } from "./stat-sheet";
import { DESIGN_KEYS } from "./graphic-design-model";
import { isOut, type LabPlayer } from "@/lib/lab";
import type { LabIntel, UsageWeek } from "@/lib/lab-boards";

export const GRAPHIC_TEMPLATES = [
  { key: "booms", question: "Who beat expectations most?", title: "Biggest booms of the week", category: "Weekly recap", tone: "success", cta: "Follow the performances. Win the next decision." },
  { key: "duds", question: "Who let you down, and should you worry?", title: "Biggest duds of the week", category: "Weekly recap", tone: "destructive", cta: "Go beyond the box score with BB Sports." },
  { key: "top_performers", question: "Who ran this game or week?", title: "Top performers", category: "Game recap", tone: "lab", cta: "Every game's best, ranked. Free on BB Sports." },
  { key: "waiver", question: "Who do I claim first?", title: "Waiver wire priorities", category: "Roster moves", tone: "dynasty", cta: "Find your next difference-maker. Free on BB Sports." },
  { key: "buy_low", question: "Whose trade value is too low?", title: "Top buy-low targets", category: "Trade radar", tone: "lab", cta: "Check the value. Analyze your trade on BB Sports." },
  { key: "sell_high", question: "Whose trade value is too high?", title: "Top sell-high candidates", category: "Trade radar", tone: "warning", cta: "Know what your players are worth. Try the trade analyzer." },
  { key: "smash", question: "Who has the best matchup?", title: "Matchup watch", category: "Start / Sit", tone: "success", cta: "Better lineup decisions start with better intel." },
  { key: "tough", question: "Who should sit this week?", title: "Sit 'em: tough matchups", category: "Start / Sit", tone: "destructive", cta: "Know when to bench a name. Free on BB Sports." },
  { key: "panic", question: "Hold, bench or move on?", title: "Panic meter", category: "Roster moves", tone: "destructive", cta: "See the workload behind the score on BB Sports." },
  { key: "plays", question: "Who are my favorite starts?", title: "My plays of the week", category: "Picks", tone: "dynasty", cta: "Set the lineup that wins. Free on BB Sports." },
  { key: "risers", question: "Who's moving up, and why?", title: "Players on the rise", category: "Rankings", tone: "lab", cta: "Follow ranking movement and the reasons behind it." },
  { key: "playoffs", question: "Who wins you weeks 15–17?", title: "Fantasy playoff targets", category: "Long view", tone: "dynasty", cta: "Build for the playoff run with BB Sports intel." },
  { key: "spotlight", question: "What's the full picture on one player?", title: "Player deep dive", category: "Deep dive", tone: "lab", cta: "Your players. The full picture. Free on BB Sports." },
  { key: "stat_sheet", question: "What do the numbers say about one player?", title: "Player stat sheet", category: "Deep dive", tone: "lab", cta: "Every number that matters. Free on BB Sports." },
  { key: "outlook", question: "Now, the season and the future?", title: "Fantasy outlook", category: "Full outlook", tone: "dynasty", cta: "Now, the season and the future. All on BB Sports." },
  { key: "start_sit", question: "Player A or player B?", title: "Who gets the start?", category: "Start / Sit", tone: "lab", cta: "Compare the matchup, the workload and the upside." },
  { key: "waiver_tiers", question: "How do this week's adds stack up?", title: "Waiver tier sheet", category: "Roster moves", tone: "dynasty", cta: "Your Tuesday shortlist. Free on BB Sports." },
  { key: "matchup_tiers", question: "Who do I start, tier by tier?", title: "Weekly start / sit tiers", category: "Start / Sit", tone: "success", cta: "The role. The matchup. The decision. BB Sports." },
  { key: "shock", question: "Which number should people notice?", title: "One stat worth a second look", category: "Deep dive", tone: "lab", cta: "More than the final score. Free on BB Sports." },
  { key: "superlatives", question: "Who did the quiet work?", title: "Weekly unsung heroes", category: "Weekly recap", tone: "dynasty", cta: "Give the overlooked performances their flowers." },
] as const;
export type GraphicTemplate = typeof GRAPHIC_TEMPLATES[number]["key"];

/**
 * Visual looks, all black + gold BB Sports. The calendar rotates them so a
 * feed never shows the same design twice in a row; the builder lets you pick.
 */
export const GRAPHIC_LOOKS = [
  { key: "metal", label: "Metal", detail: "The classic: gold rule, framed cards" },
  { key: "blitz", label: "Blitz", detail: "Angled gold banner, bold ghost numbers" },
  { key: "scoreboard", label: "Scoreboard", detail: "Stadium board: flat rows, gold digits" },
  { key: "headline", label: "Headline", detail: "Huge two-tone title, BB watermark" },
  { key: "carbon", label: "Carbon", detail: "Carbon weave, hairline gold frames" },
] as const;
export type GraphicLook = typeof GRAPHIC_LOOKS[number]["key"];
const LOOK_KEYS = GRAPHIC_LOOKS.map((l) => l.key) as [GraphicLook, ...GraphicLook[]];
const TEMPLATE_KEYS = GRAPHIC_TEMPLATES.map((t) => t.key) as [GraphicTemplate, ...GraphicTemplate[]];

/** Rating per player: 1–5 on the topic's scale, or a direct Hold/Bench/Move on call. */
export const ratingSchema = z.union([z.number().int().min(1).max(5), z.enum(["hold", "bench", "move"])]);
export type GraphicRating = z.infer<typeof ratingSchema>;

export const graphicConfigSchema = z.object({
  kind: z.literal("social_graphic"),
  // "rankings" was renamed to "plays"; old saved graphics keep loading.
  template: z.preprocess((v) => (v === "rankings" ? "plays" : v), z.enum(TEMPLATE_KEYS)),
  preset: z.enum(["ppr", "half", "std", "sf", "tep"]), ids: z.array(z.string().min(1).max(40)).max(5),
  headline: z.string().max(100), caption: z.string().max(280), week: z.number().int().min(1).max(18),
  format: z.enum(["story", "portrait", "square"]), layout: z.enum(["stack", "hero", "list", "editorial", ...DESIGN_KEYS]), position: z.string().max(8),
  notes: z.record(z.string().max(320)), tags: z.record(z.string().max(40)).default({}), ratings: z.record(ratingSchema).default({}), qr: z.boolean(), safe: z.boolean(),
  /** Outlook tiles the creator chose to call out (tile keys from outlook-model). */
  highlights: z.array(z.string().max(20)).max(8).default([]),
  gameId: z.string().max(40).default(""),
  stat: z.enum(["targets", "carries", "yards", "points", "snap"]).default("targets"),
  look: z.enum(LOOK_KEYS).default("metal"),
  /** Editorial call per player (START, SIT, ADD, BUY…) and the one-line why, from post-brief. */
  calls: z.record(z.string().max(12)).default({}),
  whys: z.record(z.string().max(160)).default({}),
  /** Bands on the post ("Start them" / "Sit them"), in order. */
  groups: z.array(z.object({ label: z.string().max(30), ids: z.array(z.string().max(40)).max(6) })).max(4).default([]),
}).superRefine((c, ctx) => {
  if (new Set(c.ids).size !== c.ids.length) ctx.addIssue({ code: "custom", message: "A player can only appear once." });
});
export type GraphicConfig = z.infer<typeof graphicConfigSchema>;
/** A blank, valid post of one topic — used by Quick create. Players are picked in the builder. */
export function starterConfig(template: GraphicTemplate): GraphicConfig {
  const info = GRAPHIC_TEMPLATES.find((t) => t.key === template) ?? GRAPHIC_TEMPLATES[0];
  return { kind: "social_graphic", template, preset: "ppr", ids: [], headline: info.title, caption: "", week: 1, format: "story", layout: "editorial", position: "ALL", notes: {}, tags: {}, ratings: {}, qr: false, safe: true, highlights: [], gameId: "", stat: "targets", look: "metal", calls: {}, whys: {}, groups: [] };
}
export const templateInfo = (key: GraphicTemplate) => GRAPHIC_TEMPLATES.find((t) => t.key === key) ?? GRAPHIC_TEMPLATES[0];
export const numberLabel = (n: number | null | undefined, suffix = "") => typeof n === "number" && Number.isFinite(n) ? `${n.toFixed(1)}${suffix}` : "—";
export const percentLabel = (n: number | null | undefined) => typeof n === "number" && Number.isFinite(n) ? `${Math.round(n <= 1 ? n * 100 : n)}%` : "—";
const signed = (n: number) => `${n >= 0 ? "+" : ""}${n.toFixed(1)}`;
const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const mean = (values: (number | null | undefined)[]) => { const n = values.filter(isNum); return n.length ? n.reduce((s, v) => s + v, 0) / n.length : null; };

/* ---------- Topic rating scales ---------- */
export const RATING_SCALES: Record<GraphicTemplate, { name: string; labels: string[] }> = {
  booms: { name: "Boom level", labels: ["Fluke", "Nice day", "Big game", "League-winner", "Season-best"] },
  duds: { name: "Concern level", labels: ["Shrug it off", "Mild concern", "Worrying", "Red flag", "Panic"] },
  top_performers: { name: "Performance", labels: ["Solid", "Strong", "Star", "Dominant", "Historic"] },
  waiver: { name: "Priority", labels: ["Deep add", "Speculative", "Worth a claim", "High priority", "Top priority"] },
  buy_low: { name: "Buy rating", labels: ["Kick the tires", "Light buy", "Solid buy", "Strong buy", "Smash buy"] },
  sell_high: { name: "Sell rating", labels: ["Hold firm", "Listen to offers", "Shop him", "Sell now", "Sell yesterday"] },
  smash: { name: "Spot rating", labels: ["Slight edge", "Good spot", "Strong spot", "Smash", "Elite smash"] },
  tough: { name: "Fade level", labels: ["Slight downgrade", "Tough spot", "Lower expectations", "Sit if you can", "Must sit"] },
  panic: { name: "The call", labels: ["Hold", "Bench", "Move on"] },
  plays: { name: "Confidence", labels: ["Lean", "Like", "Love", "Lock", "Max confidence"] },
  risers: { name: "Rise level", labels: ["Watch", "Rising", "Surging", "Breakout", "Must-roster"] },
  playoffs: { name: "Target level", labels: ["Nice-to-have", "Useful", "Target", "Priority", "League-winner"] },
  stat_sheet: { name: "Outlook", labels: ["Fade", "Cautious", "Steady", "Rising", "Elite"] },
  spotlight: { name: "Outlook", labels: ["Fade", "Cautious", "Steady", "Rising", "Elite"] },
  outlook: { name: "Overall outlook", labels: ["Fade", "Cautious", "Steady", "Rising", "Elite"] },
  start_sit: { name: "Confidence", labels: ["Coin flip", "Lean", "Confident", "Strong", "No-brainer"] },
  waiver_tiers: { name: "Waiver tier", labels: ["Deep stash", "Speculative", "Useful add", "Priority add", "Top priority"] },
  matchup_tiers: { name: "Lineup tier", labels: ["Bench watch", "Fringe flex", "Starter", "Strong start", "Must start"] },
  shock: { name: "Your read", labels: ["Concern", "Watch", "Neutral", "Encouraging", "Standout"] },
  superlatives: { name: "Award", labels: ["Unsung hero", "No-TD hero", "Workload warrior", "Biggest surprise", "Performance of the week"] },
};
export const PANIC_CALLS = ["hold", "bench", "move"] as const;
export const FAAB_RANGE = ["0–1%", "2–5%", "6–12%", "15–25%", "25–40%"];
export function ratingLabel(template: GraphicTemplate, rating: GraphicRating) {
  if (typeof rating === "string") return ({ hold: "Hold", bench: "Bench", move: "Move on" } as const)[rating];
  return RATING_SCALES[template].labels[Math.max(0, Math.min(4, rating - 1))] ?? "";
}

/* ---------- Evidence helpers ---------- */
export function weekEvidence(player: LabPlayer, intel: LabIntel | null | undefined, week: number) {
  const rows = intel?.usage[player.id] ?? [];
  const game = rows.find((u) => u.w === week) ?? null;
  const previous = rows.filter((u) => u.w < week);
  const baseline = previous.length ? previous.reduce((sum, u) => sum + u.ppr, 0) / previous.length : null;
  const projected = intel?.projByWeek?.[player.id]?.[String(week)] ?? null;
  return { game, baseline, delta: game && baseline !== null ? game.ppr - baseline : null, sample: previous.length, projected, vsProjection: game && projected !== null ? game.ppr - projected : null };
}
/** Outcome vs the saved pre-game projection, falling back to the earlier average (labeled). */
export function recapDelta(player: LabPlayer, intel: LabIntel | null | undefined, week: number) {
  const e = weekEvidence(player, intel, week);
  if (e.vsProjection !== null) return { value: e.vsProjection, basis: "projection" as const, against: e.projected };
  if (e.delta !== null) return { value: e.delta, basis: "average" as const, against: e.baseline };
  return null;
}
export function recentEvidence(player: LabPlayer, intel: LabIntel | null | undefined, n = 3) {
  const rows = [...(intel?.usage[player.id] ?? [])].sort((a, b) => a.w - b.w).slice(-n);
  return { rows, ppr: mean(rows.map((u) => u.ppr)), targets: mean(rows.map((u) => u.tgt)), carries: mean(rows.map((u) => u.car)), share: mean(rows.map((u) => u.tgtShare)), snap: mean(rows.map((u) => snapOf(player, intel, u.w))) };
}
export function snapOf(player: LabPlayer, intel: LabIntel | null | undefined, week: number) {
  const v = intel?.extra?.[player.id]?.snap[String(week)];
  return isNum(v) ? (v <= 1 ? v * 100 : v) : null;
}
export function upcomingGames(player: LabPlayer, intel: LabIntel | null | undefined, week: number, n = 3) {
  return [...(intel?.games ?? [])].filter((g) => g.week >= week && (g.home === player.team || g.away === player.team)).sort((a, b) => a.week - b.week).slice(0, n).map((g) => ({ week: g.week, opp: g.home === player.team ? g.away : g.home }));
}
export function workload(game: UsageWeek | null) {
  if (!game) return "No recorded workload for this week";
  const facts = [game.tgt != null ? `${game.tgt} targets` : null, game.car > 0 ? `${game.car} carries` : null, game.recYd != null ? `${game.recYd} receiving yds` : null, game.rushYd != null && game.rushYd > 0 ? `${game.rushYd} rushing yds` : null, game.tds != null ? `${game.tds} TD` : null].filter(Boolean);
  return facts.join(" · ") || "Detailed workload unavailable";
}
const touches = (u: UsageWeek) => (u.tgt ?? 0) + u.car;
/** Compact box-score line for one game, position-aware. */
export function gameLine(u: UsageWeek, pos: string) {
  const parts: string[] = [];
  if (pos === "QB") {
    if (isNum(u.x?.["pass_yd"])) parts.push(`${u.x["pass_yd"]} pass yd`);
    if (isNum(u.x?.["pass_td"])) parts.push(`${u.x["pass_td"]} pass TD`);
    if (isNum(u.att)) parts.push(`${u.att} att`);
    if (u.car > 0) parts.push(`${u.car} car${isNum(u.rushYd) ? ` ${u.rushYd} yd` : ""}`);
  } else if (pos === "RB") {
    if (u.car > 0) parts.push(`${u.car} car${isNum(u.rushYd) ? ` ${u.rushYd} yd` : ""}`);
    if (isNum(u.rec)) parts.push(`${u.rec} rec${isNum(u.recYd) ? ` ${u.recYd} yd` : ""}`);
  } else {
    if (isNum(u.rec)) parts.push(`${u.rec}${isNum(u.tgt) ? `/${u.tgt}` : ""} rec`);
    if (isNum(u.recYd)) parts.push(`${u.recYd} yd`);
  }
  if (u.tds) parts.push(`${u.tds} TD`);
  return parts.join(" · ") || "Line unavailable";
}
/** Opponent's PPR allowed to a position, with league rank (1 = gives up the most). */
export function defenseVs(intel: LabIntel | null | undefined, team: string | null | undefined, pos: string) {
  if (!team || !intel?.allowed) return null;
  const rows = intel.allowed.filter((r) => r.pos === pos && isNum(r.season)).sort((a, b) => (b.season ?? 0) - (a.season ?? 0));
  const i = rows.findIndex((r) => r.team === team);
  if (i < 0) return null;
  const row = rows[i]!;
  return { season: row.season, last3: row.last3, rank: i + 1, of: rows.length, grade: gradeFromRank(i + 1, rows.length) };
}
export function gradeFromRank(rank: number, of: number) {
  const pct = (rank - 1) / Math.max(1, of - 1);
  return pct < 0.12 ? "A+" : pct < 0.25 ? "A" : pct < 0.38 ? "B+" : pct < 0.5 ? "B" : pct < 0.62 ? "C+" : pct < 0.75 ? "C" : pct < 0.88 ? "D" : "F";
}
export const ordinal = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
function gameEnv(player: LabPlayer, intel: LabIntel | null | undefined) {
  const odds = intel?.odds.find((o) => o.home === player.team || o.away === player.team);
  const home = odds?.home === player.team;
  const implied = odds ? (home ? odds.impliedHome : odds.impliedAway) : null;
  const spread = odds && isNum(odds.spreadHome) ? (home ? odds.spreadHome : -odds.spreadHome) : null;
  const wx = intel?.weather.find((w) => w.home === (odds?.home ?? (player.opp && intel.games.find((g) => g.week === intel.week && (g.home === player.team || g.away === player.team))?.home)));
  return { total: odds?.total ?? null, implied, spread, weather: wx ?? null };
}
const weatherLabel = (w: LabIntel["weather"][number] | null) => !w ? null : w.dome ? "Dome" : [isNum(w.tempF) ? `${Math.round(w.tempF)}°` : null, isNum(w.windMph) ? `${Math.round(w.windMph)} mph wind` : null, isNum(w.precipPct) && w.precipPct >= 30 ? `${Math.round(w.precipPct)}% precip` : null].filter(Boolean).join(" · ") || null;

/* ---------- Card model ---------- */
export type Tone = "good" | "bad" | "neutral";
export type CardSection =
  | { kind: "compare"; title: string; rows: { label: string; value: number; tone?: Tone  | undefined}[]; note?: string  | undefined}
  | { kind: "facts"; title: string; facts: { label: string; value: string; tone?: Tone  | undefined}[] }
  | { kind: "games"; title: string; games: { w: number; line: string; ppr: number; tone?: Tone  | undefined}[] }
  | { kind: "schedule"; title: string; games: { w: number; opp: string; grade?: string | undefined; detail?: string | undefined; tone?: Tone  | undefined}[] }
  | { kind: "bullets"; title: string; items: string[] }
  | { kind: "chart"; title: string; points: { w: number; actual: number; proj: number | null }[] }
  | { kind: "usage"; title: string; points: { w: number; touches: number; snap: number | null }[] }
  | { kind: "split"; title: string; parts: { label: string; value: number }[] };
export interface CardContext {
  headline: { value: string; unit: string; sub: string; tone?: Tone  | undefined};
  sections: CardSection[];
  /** Plain facts the summary composer may use; absent facts stay absent. */
  facts: SummaryFacts;
  caution?: string | undefined;
}
export interface SummaryFacts {
  name: string; last: string; pos: string; team: string; opp?: string | null | undefined;
  points?: number | undefined; projected?: number | null | undefined; delta?: number | undefined; basis?: "projection" | "average" | undefined;
  line?: string | undefined; tdPoints?: number | undefined; snap?: number | null | undefined; seasonRank?: { rank: number; of: number } | undefined;
  recentPpr?: number | null | undefined; ppg?: number | undefined; recentTouches?: number | null | undefined; seasonTouches?: number | null | undefined;
  xfp?: number | null | undefined; tdShare?: number | null | undefined; rostered?: number | null | undefined; snapJump?: number | null | undefined; touchTrend?: number | null | undefined;
  defense?: ReturnType<typeof defenseVs> | undefined; nextOpps?: { opp: string; grade?: string | undefined }[] | undefined; easyAhead?: number | undefined; hardAhead?: number | undefined;
  implied?: number | null | undefined; total?: number | null | undefined; spread?: number | null | undefined; weather?: string | null | undefined;
  projection?: number | undefined; ceiling?: number | undefined; floor?: number | undefined; boom?: number | undefined;
  rankFrom?: number | undefined; rankTo?: number | undefined; projMove?: number | undefined; reasons?: string[] | undefined; ros?: number | undefined;
  playoffTotal?: number | undefined; playoffGrade?: string | undefined; slump?: number | undefined; injury?: string | undefined;
}

function scheduleAhead(player: LabPlayer, intel: LabIntel | null | undefined, n = 3) {
  // Next unplayed week: on a Monday the current week is already in the books.
  const from = Math.max(intel?.week ?? 1, (intel?.lastWeek ?? 0) + 1);
  return upcomingGames(player, intel, from, n).map((g) => {
    const d = defenseVs(intel, g.opp, player.pos);
    return { w: g.week, opp: g.opp, grade: d?.grade, detail: d && isNum(d.season) ? `${d.season.toFixed(1)} allowed` : undefined, tone: d ? (d.rank <= d.of / 3 ? "good" : d.rank > (d.of * 2) / 3 ? "bad" : "neutral") as Tone : undefined };
  });
}
/** Expected points only when every recent game carries it — partial coverage reads as a fake gap. */
function xfpRecent(rows: UsageWeek[]) { return rows.length && rows.every((r) => isNum(r.x?.["xfp"])) ? mean(rows.map((r) => r.x?.["xfp"])) : null; }
/** Blend usage-based expectation with season scoring so one noisy input can't drive a call. */
function baseline(p: LabPlayer, rows: UsageWeek[]) { const x = xfpRecent(rows); return isNum(x) ? (x + p.ppg) / 2 : p.ppg; }
function tdPts(rows: UsageWeek[]) { return rows.reduce((s, r) => s + (r.tds ?? 0) * 6, 0); }

export function cardContext(player: LabPlayer, intel: LabIntel | null | undefined, template: GraphicTemplate, week: number, stat: GraphicConfig["stat"] = "targets"): CardContext {
  if (template === "waiver_tiers") return cardContext(player, intel, "waiver", week);
  if (template === "matchup_tiers") return cardContext(player, intel, "plays", week);
  if (template === "superlatives") return cardContext(player, intel, "top_performers", week);
  if (template === "stat_sheet") {
    const sheet = statSheet(player, intel);
    return { headline: sheet.headline, sections: sheet.sections as CardSection[], facts: { name: player.name, last: player.name.split(" ").slice(1).join(" ") || player.name, pos: player.pos, team: player.team, opp: player.opp, ppg: player.ppg, injury: player.injury || undefined } };
  }
  if (template === "shock") {
    const row = weekEvidence(player, intel, week).game;
    const value = recordedShockStat(player, intel, week, stat);
    const label = { targets: "Targets", carries: "Carries", yards: "Scrimmage yards", points: "PPR points", snap: "Snap share" }[stat];
    return { headline: { value: value === null ? "—" : `${Number.isInteger(value) ? value : value.toFixed(1)}${stat === "snap" ? "%" : ""}`, unit: label, sub: `Week ${week} · Recorded result` }, sections: row ? [{ kind: "facts", title: "The full line", facts: [{ label: "Box score", value: gameLine(row, player.pos) }] }] : [], facts: { name: player.name, last: player.name.split(" ").slice(1).join(" "), pos: player.pos, team: player.team, ...(row && value !== null ? { line: gameLine(row, player.pos), points: row.ppr } : {}) }, caution: value === null ? "This stat is unavailable in the recorded feed" : "Recorded weekly evidence · Not a projection" };
  }
  const last = player.name.split(" ").slice(1).join(" ") || player.name;
  const base: SummaryFacts = { name: player.name, last, pos: player.pos, team: player.team, opp: player.opp, ppg: player.ppg, injury: player.injury || undefined };
  const all = [...(intel?.usage[player.id] ?? [])].sort((a, b) => a.w - b.w);
  const recent = recentEvidence(player, intel);
  const earlier = all.slice(0, -3);
  const seasonTouches = mean(all.map(touches)), recentTouches = mean(recent.rows.map(touches));
  const injuryNote = player.injury ? `${player.injury} · Check final availability` : undefined;

  if (template === "top_performers") {
    const e = weekEvidence(player, intel, week), d = recapDelta(player, intel, week);
    const game = e.game, played = all.filter((r) => r.w <= week);
    const rank = game ? [...played].sort((a, b) => b.ppr - a.ppr).findIndex((r) => r.w === week) + 1 : 0;
    const snap = snapOf(player, intel, week);
    const opp = intel?.games.find((g) => g.week === week && (g.home === player.team || g.away === player.team));
    const oppTeam = opp ? (opp.home === player.team ? opp.away : opp.home) : null;
    const sections: CardSection[] = [];
    if (game) sections.push({ kind: "facts", title: `The line${oppTeam ? ` vs ${oppTeam}` : ""}`, facts: [{ label: "Box score", value: gameLine(game, player.pos) }, ...(isNum(snap) ? [{ label: "Snaps", value: `${Math.round(snap)}%` }] : []), ...(rank ? [{ label: "Season rank", value: `${ordinal(rank)} of ${played.length}` }] : [])] });
    if (game && d) sections.push({ kind: "compare", title: d.basis === "projection" ? "Projected vs actual" : "Season average vs actual", rows: [{ label: d.basis === "projection" ? "Projected" : "Avg before", value: d.against ?? 0 }, { label: "Scored", value: game.ppr, tone: "good" }] });
    return {
      headline: { value: numberLabel(game?.ppr), unit: "Points", sub: d && game ? `${d.basis === "projection" ? "Projected" : "Averaging"} ${numberLabel(d.against)} → scored ${game.ppr.toFixed(1)}` : "No baseline recorded", tone: "good" },
      sections, caution: d?.basis === "average" ? "No saved projection for this game · Compared to his earlier average" : undefined,
      facts: { ...base, opp: oppTeam, points: game?.ppr, projected: d?.against ?? null, delta: d?.value, basis: d?.basis, line: game ? gameLine(game, player.pos) : undefined, snap, seasonRank: rank ? { rank, of: played.length } : undefined },
    };
  }

  if (template === "booms" || template === "duds") {
    const e = weekEvidence(player, intel, week), d = recapDelta(player, intel, week);
    const game = e.game, played = all.filter((r) => r.w <= week);
    const rank = game ? [...played].sort((a, b) => b.ppr - a.ppr).findIndex((r) => r.w === week) + 1 : 0;
    const snap = snapOf(player, intel, week);
    const td = game ? (game.tds ?? 0) * 6 : 0;
    const prevTgt = mean(all.filter((r) => r.w < week).slice(-3).map((r) => r.tgt));
    const drivers: string[] = [];
    if (game && td >= 6) drivers.push(`${game.tds} TD = ${td} of his ${game.ppr.toFixed(1)} pts`);
    if (game && isNum(game.tgt) && isNum(prevTgt) && Math.abs(game.tgt - prevTgt) >= 3) drivers.push(`${game.tgt} targets (${signed(game.tgt - prevTgt).replace(".0", "")} vs his recent norm)`);
    if (game && rank === 1 && played.length >= 3) drivers.push(`Season-best game`);
    if (game && rank === played.length && played.length >= 3) drivers.push(`Season-low game`);
    if (isNum(snap) && snap < 50) drivers.push(`Only ${Math.round(snap)}% of snaps`);
    if (game && template === "duds" && (game.tds ?? 0) === 0 && touches(game) >= 15) drivers.push(`${touches(game)} touches but no TD`);
    const opp = intel?.games.find((g) => g.week === week && (g.home === player.team || g.away === player.team));
    const oppTeam = opp ? (opp.home === player.team ? opp.away : opp.home) : null;
    const sections: CardSection[] = [];
    if (game) sections.push({ kind: "compare", title: d?.basis === "projection" ? "Projected vs actual" : "Season average vs actual", rows: [{ label: d?.basis === "projection" ? "Projected" : "Avg before", value: d?.against ?? 0 }, { label: "Scored", value: game.ppr, tone: template === "booms" ? "good" : "bad" }] });
    if (game) sections.push({ kind: "facts", title: `The line${oppTeam ? ` vs ${oppTeam}` : ""}`, facts: [{ label: "Box score", value: gameLine(game, player.pos) }, ...(isNum(snap) ? [{ label: "Snaps", value: `${Math.round(snap)}%` }] : []), ...(rank ? [{ label: "Season rank", value: `${ordinal(rank)} of ${played.length}` }] : [])] });
    if (drivers.length) sections.push({ kind: "bullets", title: template === "booms" ? "What drove it" : "What went wrong", items: drivers.slice(0, 3) });
    return {
      headline: d ? { value: signed(d.value), unit: d.basis === "projection" ? "vs projection" : "vs his avg", sub: game ? `${d.basis === "projection" ? "Projected" : "Averaging"} ${numberLabel(d.against)} → scored ${game.ppr.toFixed(1)}` : "", tone: d.value >= 0 ? "good" : "bad" } : { value: numberLabel(game?.ppr), unit: "Points", sub: "No baseline recorded" },
      sections, caution: d?.basis === "average" ? "No saved projection for this game · Compared to his earlier average" : undefined,
      facts: { ...base, opp: oppTeam, points: game?.ppr, projected: d?.against ?? null, delta: d?.value, basis: d?.basis, line: game ? gameLine(game, player.pos) : undefined, tdPoints: td, snap, seasonRank: rank ? { rank, of: played.length } : undefined },
    };
  }

  const ahead = scheduleAhead(player, intel);
  const nextOpps = ahead.map((g) => ({ opp: g.opp, grade: g.grade }));
  const easyAhead = ahead.filter((g) => g.tone === "good").length, hardAhead = ahead.filter((g) => g.tone === "bad").length;
  const lastGames: CardSection = { kind: "games", title: `Last ${recent.rows.length} games`, games: [...recent.rows].reverse().map((r) => ({ w: r.w, line: gameLine(r, player.pos), ppr: r.ppr, tone: r.ppr >= player.ppg * 1.15 ? "good" : r.ppr <= player.ppg * 0.85 ? "bad" : "neutral" })) };
  const xfp = xfpRecent(recent.rows);
  const recentTd = recent.rows.length ? tdPts(recent.rows) / Math.max(1, recent.rows.reduce((s, r) => s + r.ppr, 0)) : null;

  if (template === "waiver") {
    const rostered = intel?.rostered[player.id] ?? null;
    const snapNow = recent.snap, snapBefore = mean(earlier.map((r) => snapOf(player, intel, r.w)));
    const snapJump = isNum(snapNow) && isNum(snapBefore) ? snapNow - snapBefore : null;
    const touchTrend = isNum(recentTouches) && earlier.length ? recentTouches - (mean(earlier.map(touches)) ?? 0) : null;
    const why: string[] = [];
    if (isNum(snapJump) && snapJump >= 8) why.push(`Snaps up to ${Math.round(snapNow!)}% (from ${Math.round(snapBefore!)}%)`);
    if (isNum(touchTrend) && touchTrend >= 2.5) why.push(`${recentTouches!.toFixed(1)} touches a game lately, +${touchTrend.toFixed(1)} vs earlier`);
    if ((player.rankMove ?? 0) > 0) why.push(`Up ${player.rankMove} spots in this week's ${player.pos} rankings`);
    if ((player.projMove ?? 0) > 0.5) why.push(`Projection up ${player.projMove!.toFixed(1)} pts since the week opened`);
    for (const r of player.why ?? []) if (why.length < 3) why.push(r);
    return {
      headline: { value: percentLabel(rostered), unit: "Rostered", sub: "On other platforms" },
      sections: [
        ...(why.length ? [{ kind: "bullets", title: "Why he's worth a claim", items: why.slice(0, 3) } as CardSection] : []),
        { kind: "usage", title: "Usage trend", points: all.slice(-4).map((r) => ({ w: r.w, touches: touches(r), snap: snapOf(player, intel, r.w) })) },
        { kind: "schedule", title: "Next 3 matchups", games: ahead },
      ],
      caution: "Roster % from other platforms · Check your league",
      facts: { ...base, rostered, snapJump, touchTrend, recentTouches, projection: player.week, nextOpps, easyAhead, reasons: player.why },
    };
  }

  if (template === "buy_low" || template === "sell_high") {
    const buy = template === "buy_low";
    const gap = isNum(xfp) && isNum(recent.ppr) ? recent.ppr - xfp : null;
    const facts: { label: string; value: string; tone?: Tone | undefined }[] = [
      { label: "Last 3 PPG", value: numberLabel(recent.ppr), tone: isNum(recent.ppr) ? (recent.ppr < player.ppg ? "bad" : "good") : undefined },
      { label: "Season PPG", value: numberLabel(player.ppg) },
    ];
    if (isNum(xfp) && isNum(recent.ppr)) facts.push({ label: "Expected pts/g", value: numberLabel(xfp), tone: buy ? (xfp > recent.ppr ? "good" : undefined) : (xfp < recent.ppr ? "bad" : undefined) });
    if (player.pos !== "QB" && isNum(recentTouches) && isNum(seasonTouches)) facts.push({ label: "Touches/g · season", value: `${recentTouches.toFixed(1)} · ${seasonTouches.toFixed(1)}` });
    if (player.pos !== "QB" && isNum(recentTd)) facts.push({ label: "Pts from TDs", value: `${Math.round(recentTd * 100)}%`, tone: buy ? undefined : recentTd >= 0.35 ? "bad" : undefined });
    return {
      headline: { value: "", unit: RATING_SCALES[template].name, sub: isNum(recent.ppr) ? `${numberLabel(recent.ppr)} lately vs ${numberLabel(player.ppg)} season` : "" },
      sections: [lastGames, { kind: "facts", title: buy ? "Opportunity vs results" : "What's carrying it", facts: facts.slice(0, 4) }, { kind: "schedule", title: "What's ahead", games: ahead }],
      caution: injuryNote,
      facts: { ...base, recentPpr: recent.ppr, recentTouches, seasonTouches, xfp, tdShare: player.pos === "QB" ? null : recentTd, nextOpps, easyAhead, hardAhead, delta: gap ?? undefined },
    };
  }

  if (template === "smash" || template === "tough" || template === "start_sit" || template === "plays") {
    const dv = defenseVs(intel, player.opp, player.pos), env = gameEnv(player, intel), wx = weatherLabel(env.weather);
    const envFacts: { label: string; value: string; tone?: Tone | undefined }[] = [];
    // No betting-line numbers (spread, game total) on graphics; expected team points is the one scoring signal shown.
    if (isNum(env.implied)) envFacts.push({ label: `${player.team} expected pts`, value: env.implied.toFixed(1), tone: env.implied >= 25 ? "good" : env.implied <= 19 ? "bad" : undefined });
    if (wx) envFacts.push({ label: "Conditions", value: wx });
    const dFacts: { label: string; value: string; tone?: Tone | undefined }[] = dv ? [
      { label: `${player.pos} pts allowed`, value: numberLabel(dv.season) },
      { label: "Last 3 allowed", value: numberLabel(dv.last3) },
      { label: "League rank", value: `${ordinal(dv.rank)} most`, tone: dv.rank <= dv.of / 3 ? "good" : dv.rank > (dv.of * 2) / 3 ? "bad" : undefined },
    ] : [];
    const role = recent.rows.length ? player.pos === "QB" ? `${numberLabel(mean(recent.rows.map((r) => r.att)))} att/g · ${numberLabel(recent.ppr)} PPG last ${recent.rows.length}` : `${numberLabel(recentTouches)} touches/g${isNum(recent.snap) ? ` · ${Math.round(recent.snap)}% snaps` : ""} · ${numberLabel(recent.ppr)} PPG last ${recent.rows.length}` : null;
    const sections: CardSection[] = [];
    if (template === "plays") {
      const reasons: string[] = [];
      if (dv && dv.rank <= dv.of / 3) reasons.push(`${player.opp} give up the ${ordinal(dv.rank)}-most points to ${player.pos}s`);
      if (isNum(env.implied) && env.implied >= 24) reasons.push(`${player.team} expected to score ${env.implied.toFixed(1)} points`);
      if (isNum(player.boom) && player.boom > 0) reasons.push(`Big games (1.5× his average) in ${Math.round(player.boom <= 1 ? player.boom * 100 : player.boom)}% of his starts`);
      if (role) reasons.push(role);
      sections.push({ kind: "compare", title: "This week's range", rows: [{ label: "Floor", value: Math.min(player.floor, player.week) }, { label: "Projection", value: player.week, tone: "good" }, { label: "Ceiling", value: player.ceiling, tone: "good" }] });
      if (reasons.length) sections.push({ kind: "bullets", title: "Why he pops", items: reasons.slice(0, 3) });
    } else {
      if (dFacts.length) sections.push({ kind: "facts", title: `${player.opp} defense vs ${player.pos}s`, facts: dFacts });
      if (envFacts.length) sections.push({ kind: "facts", title: "Game environment", facts: envFacts.slice(0, 4) });
      if (role) sections.push({ kind: "bullets", title: "His role", items: [role] });
    }
    return {
      headline: template === "smash" ? { value: dv?.grade ?? "—", unit: "Matchup grade", sub: player.opp ? `vs ${player.opp}${dv ? ` · ${ordinal(dv.rank)}-most to ${player.pos}s` : ""}` : "No matchup listed", tone: "good" }
        : template === "tough" ? { value: dv?.grade ?? "—", unit: "Matchup grade", sub: player.opp ? `vs ${player.opp}${dv ? ` · ${ordinal(dv.of - dv.rank + 1)}-fewest to ${player.pos}s` : ""}` : "No matchup listed", tone: "bad" }
        : { value: numberLabel(player.week), unit: "Projected", sub: `Range ${numberLabel(Math.min(player.floor, player.week))}–${numberLabel(player.ceiling)}${player.opp ? ` · vs ${player.opp}` : ""}` },
      sections, caution: injuryNote,
      facts: { ...base, defense: dv, implied: env.implied, total: env.total, spread: env.spread, weather: wx, projection: player.week, ceiling: player.ceiling, floor: player.floor, boom: player.boom, recentTouches, recentPpr: recent.ppr },
    };
  }

  if (template === "panic") {
    let slump = 0;
    for (const r of [...all].reverse()) { if (r.ppr < player.ppg) slump += 1; else break; }
    const snapNow = recent.snap, snapBefore = mean(earlier.map((r) => snapOf(player, intel, r.w)));
    const earlierTouches = mean(earlier.map(touches));
    const trend = (now: number | null, before: number | null, unit: string) => isNum(now) && isNum(before) ? `${now.toFixed(unit === "%" ? 0 : 1)}${unit} ${now - before >= 1 ? "▲" : now - before <= -1 ? "▼" : "▬"} from ${before.toFixed(unit === "%" ? 0 : 1)}${unit}` : null;
    const role = [
      trend(recentTouches, earlierTouches, "") ? { label: "Touches/g", value: trend(recentTouches, earlierTouches, "")!, tone: (recentTouches! - earlierTouches! <= -1.5 ? "bad" : recentTouches! - earlierTouches! >= 1.5 ? "good" : "neutral") as Tone } : null,
      trend(snapNow, snapBefore, "%") ? { label: "Snap share", value: trend(snapNow, snapBefore, "%")!, tone: (snapNow! - snapBefore! <= -5 ? "bad" : "neutral") as Tone } : null,
      player.injury ? { label: "Status", value: player.injury, tone: "bad" as Tone } : null,
    ].filter((x): x is NonNullable<typeof x> => Boolean(x));
    const roleShrinking = (isNum(recentTouches) && isNum(earlierTouches) && recentTouches - earlierTouches <= -1.5) || (isNum(snapNow) && isNum(snapBefore) && snapNow - snapBefore <= -5);
    return {
      headline: { value: "", unit: "The call", sub: slump ? `${slump} straight game${slump > 1 ? "s" : ""} under his ${numberLabel(player.ppg)} avg` : `${numberLabel(recent.ppr)} lately vs ${numberLabel(player.ppg)} avg` },
      sections: [lastGames, ...(role.length ? [{ kind: "facts", title: roleShrinking ? "Role is shrinking" : "Role check", facts: role } as CardSection] : []), { kind: "schedule", title: "Next 2", games: ahead.slice(0, 2) }],
      caution: undefined,
      facts: { ...base, slump, recentPpr: recent.ppr, recentTouches, seasonTouches: earlierTouches, touchTrend: isNum(recentTouches) && isNum(earlierTouches) ? recentTouches - earlierTouches : null, snapJump: isNum(snapNow) && isNum(snapBefore) ? snapNow - snapBefore : null, nextOpps: nextOpps.slice(0, 2), easyAhead, hardAhead },
    };
  }

  if (template === "risers") {
    const to = player.posRank, from = to && player.rankMove ? to + player.rankMove : undefined;
    const before = all.slice(-6, -2), after = all.slice(-2);
    const bT = mean(before.map(touches)), aT = mean(after.map(touches)), bS = mean(before.map((r) => snapOf(player, intel, r.w))), aS = mean(after.map((r) => snapOf(player, intel, r.w)));
    const cmp: { label: string; value: string; tone?: Tone | undefined }[] = [];
    if (isNum(bT) && isNum(aT)) cmp.push({ label: "Touches/g", value: `${bT.toFixed(1)} → ${aT.toFixed(1)}`, tone: aT > bT ? "good" : undefined });
    if (isNum(bS) && isNum(aS)) cmp.push({ label: "Snap share", value: `${Math.round(bS)}% → ${Math.round(aS)}%`, tone: aS > bS ? "good" : undefined });
    const bP = mean(before.map((r) => r.ppr)), aP = mean(after.map((r) => r.ppr));
    if (isNum(bP) && isNum(aP)) cmp.push({ label: "PPG", value: `${bP.toFixed(1)} → ${aP.toFixed(1)}`, tone: aP > bP ? "good" : undefined });
    if (isNum(player.projMove) && player.projMove !== 0) cmp.push({ label: "Projection move", value: `${signed(player.projMove)} pts`, tone: player.projMove > 0 ? "good" : "bad" });
    return {
      headline: { value: to ? `${player.pos}${to}` : `+${player.rankMove ?? 0}`, unit: from ? `Up from ${player.pos}${from}` : "Rank this week", sub: `Up ${player.rankMove ?? 0} spots · ROS ${numberLabel(player.perWeek)}/wk`, tone: "good" },
      sections: [...(player.why?.length ? [{ kind: "bullets", title: "What's driving it", items: player.why.slice(0, 3) } as CardSection] : []), ...(cmp.length ? [{ kind: "facts", title: "Before vs now", facts: cmp } as CardSection] : []), { kind: "usage", title: "Usage trend", points: all.slice(-5).map((r) => ({ w: r.w, touches: touches(r), snap: snapOf(player, intel, r.w) })) }],
      caution: injuryNote,
      facts: { ...base, rankFrom: from, rankTo: to, projMove: player.projMove, reasons: player.why, ros: player.perWeek, touchTrend: isNum(aT) && isNum(bT) ? aT - bT : null, recentPpr: aP },
    };
  }

  if (template === "playoffs") {
    const grade = player.schedule >= 80 ? "A+" : player.schedule >= 68 ? "A" : player.schedule >= 58 ? "B+" : player.schedule >= 50 ? "B" : player.schedule >= 42 ? "C+" : player.schedule >= 32 ? "C" : player.schedule >= 20 ? "D" : "F";
    const games = player.playoff.map((g) => { const d = g.opp ? defenseVs(intel, g.opp, player.pos) : null; return { w: g.week, opp: g.opp ?? "BYE", grade: d?.grade, detail: g.opp ? `${g.proj.toFixed(1)} proj${d && isNum(d.season) ? ` · ${d.season.toFixed(1)} allowed` : ""}` : "No game", tone: (d ? (d.rank <= d.of / 3 ? "good" : d.rank > (d.of * 2) / 3 ? "bad" : "neutral") : "neutral") as Tone }; });
    return {
      headline: { value: grade, unit: "Playoff schedule", sub: `${numberLabel(player.playoffTotal)} projected pts in the playoffs`, tone: "good" },
      sections: [{ kind: "schedule", title: "Fantasy playoff path", games }, { kind: "facts", title: "Current form", facts: [{ label: "Last 3 PPG", value: numberLabel(recent.ppr) }, { label: "Season PPG", value: numberLabel(player.ppg) }, { label: "ROS / week", value: numberLabel(player.perWeek) }] }],
      caution: injuryNote,
      facts: { ...base, playoffTotal: player.playoffTotal, playoffGrade: grade, nextOpps: player.playoff.filter((g) => g.opp).map((g) => ({ opp: g.opp!, grade: g.opp ? defenseVs(intel, g.opp, player.pos)?.grade : undefined })), recentPpr: recent.ppr },
    };
  }

  // Deep dive
  const proj = intel?.projByWeek?.[player.id] ?? {};
  const recPts = all.reduce((s, r) => s + (r.rec ?? 0), 0), ydPts = all.reduce((s, r) => s + ((r.recYd ?? 0) + (r.rushYd ?? 0)) * 0.1, 0), tdP = tdPts(all), total = all.reduce((s, r) => s + r.ppr, 0);
  const other = Math.max(0, total - recPts - ydPts - tdP);
  const beat = all.filter((r) => isNum(proj[String(r.w)]) && r.ppr >= proj[String(r.w)]!).length, withProj = all.filter((r) => isNum(proj[String(r.w)])).length;
  return {
    headline: { value: numberLabel(player.ppg), unit: "PPG", sub: `${player.posRank ? `${player.pos}${player.posRank} this week · ` : ""}${all.length} games${withProj ? ` · beat projection ${beat}/${withProj}` : ""}` },
    sections: [
      { kind: "chart", title: "Points vs projection, week by week", points: all.map((r) => ({ w: r.w, actual: r.ppr, proj: proj[String(r.w)] ?? null })) },
      { kind: "usage", title: "Touches & snaps", points: all.map((r) => ({ w: r.w, touches: touches(r), snap: snapOf(player, intel, r.w) })) },
      ...(total > 0 ? [{ kind: "split", title: "Where his points come from · PPR", parts: [{ label: player.pos === "QB" ? "Passing" : "Receptions", value: player.pos === "QB" ? other : recPts }, { label: "Yards", value: ydPts }, { label: "TDs", value: tdP }, ...(player.pos !== "QB" && other > 0.5 ? [{ label: "Other", value: other }] : [])].filter((p) => p.value > 0) } as CardSection] : []),
      { kind: "compare", title: "This week's range", rows: [{ label: "Floor", value: Math.min(player.floor, player.week) }, { label: "Proj", value: player.week, tone: "good" }, { label: "Ceiling", value: player.ceiling, tone: "good" }] },
      { kind: "schedule", title: "Up next", games: ahead },
    ],
    caution: injuryNote,
    facts: { ...base, recentPpr: recent.ppr, projection: player.week, ceiling: player.ceiling, floor: player.floor, boom: player.boom, tdShare: total ? tdP / total : null, recentTouches, seasonTouches, nextOpps, easyAhead, hardAhead, ros: player.perWeek },
  };
}

/** Data-backed starting rating; the creator can change it in one tap. */
export function suggestRating(template: GraphicTemplate, f: SummaryFacts): GraphicRating {
  if (template === "waiver_tiers") return suggestRating("waiver", f);
  if (template === "matchup_tiers") return suggestRating("plays", f);
  if (template === "superlatives" || template === "shock") return 3;
  const clamp = (n: number) => Math.max(1, Math.min(5, Math.round(n)));
  switch (template) {
    case "booms": return clamp(1 + ((f.delta ?? 0) / Math.max(6, f.projected ?? 10)) * 2);
    case "top_performers": return clamp(1 + (f.points ?? 0) / 8);
    case "duds": return clamp(1 + (-(f.delta ?? 0) / Math.max(6, f.projected ?? 10)) * 4 + ((f.snap ?? 100) < 50 ? 1 : 0));
    case "waiver": return clamp(1 + (f.projection ?? 0) / 3.5 + ((f.snapJump ?? 0) >= 10 ? 1 : 0));
    case "buy_low": return clamp(1.5 + ((isNum(f.xfp) ? (f.xfp + (f.ppg ?? 0)) / 2 : f.ppg ?? 0) - (f.recentPpr ?? 0)) / 4 + (f.easyAhead ?? 0) * 0.4);
    case "sell_high": return clamp(1.5 + ((f.recentPpr ?? 0) - (isNum(f.xfp) ? (f.xfp + (f.ppg ?? 0)) / 2 : f.ppg ?? 0)) / 4 + (f.hardAhead ?? 0) * 0.4);
    case "smash": return clamp(f.defense ? 5.5 - (f.defense.rank / f.defense.of) * 5 : 2);
    case "tough": return clamp(f.defense ? 0.5 + (f.defense.rank / f.defense.of) * 5 : 2);
    case "panic": return (f.injury && isOut(f.injury)) || (f.touchTrend ?? 0) <= -3 ? "move" : (f.slump ?? 0) >= 2 || (f.touchTrend ?? 0) <= -1.5 ? "bench" : "hold";
    case "plays": return clamp((f.projection ?? 0) / 5);
    case "risers": return clamp(1 + ((f.rankFrom ?? 0) - (f.rankTo ?? 0)) / 6 + ((f.rankTo ?? 99) <= 12 ? 1 : 0));
    case "playoffs": return clamp(1 + (f.playoffTotal ?? 0) / 14);
    default: return 3;
  }
}

const r0 = (p: LabPlayer, intel: LabIntel | null | undefined) => recentEvidence(p, intel).ppr;
const RISER_CAP: Record<string, number> = { QB: 20, TE: 20, RB: 40, WR: 48 };
export function graphicCandidates(players: LabPlayer[], intel: LabIntel | null | undefined, template: GraphicTemplate, week: number, position: string): LabPlayer[] {
  if (template === "waiver_tiers") return graphicCandidates(players, intel, "waiver", week, position);
  if (template === "matchup_tiers") return graphicCandidates(players, intel, "plays", week, position);
  if (template === "superlatives") return graphicCandidates(players, intel, "top_performers", week, position).filter((p) => (intel?.rostered[p.id] ?? 100) < 50);
  if (template === "shock") return graphicCandidates(players, intel, "top_performers", week, position);
  const pool = players.filter((p) => ["QB", "RB", "WR", "TE"].includes(p.pos) && (position === "ALL" || p.pos === position));
  if (template === "booms" || template === "duds") {
    return pool.map((p) => ({ p, d: weekEvidence(p, intel, week).game ? recapDelta(p, intel, week) : null })).filter(({ d }) => d && (template === "booms" ? d.value > 0 : d.value < 0)).sort((a, b) => template === "booms" ? (b.d!.value) - (a.d!.value) : (a.d!.value) - (b.d!.value)).map(({ p }) => p);
  }
  if (template === "top_performers") {
    return pool.map((p) => ({ p, g: weekEvidence(p, intel, week).game })).filter(({ g }) => g).sort((a, b) => b.g!.ppr - a.g!.ppr).map(({ p }) => p);
  }
  const healthy = pool.filter((p) => !isOut(p.injury) && p.week > 0);
  if (template === "waiver") return healthy.filter((p) => intel?.rostered[p.id] !== undefined && (intel.rostered[p.id] ?? 100) < 50).sort((a, b) => b.vor - a.vor);
  if (template === "risers") return healthy.filter((p) => (p.rankMove ?? 0) > 0 && (p.posRank ?? 999) <= (RISER_CAP[p.pos] ?? 40)).sort((a, b) => (b.rankMove ?? 0) - (a.rankMove ?? 0));
  if (template === "buy_low" || template === "sell_high" || template === "panic") {
    return healthy.filter((p) => {
      const r = recentEvidence(p, intel); return r.rows.length >= 3 && r.ppr !== null && (template === "sell_high" ? r.ppr > p.ppg : r.ppr < p.ppg);
    }).map((p) => { const r = recentEvidence(p, intel), gap = (r.ppr ?? 0) - baseline(p, r.rows); return { p, gap, slump: (r.ppr ?? 0) - p.ppg }; })
      // Buy: biggest shortfall vs expected/season among real starters. Sell: running hottest vs expected.
      .filter(({ p, gap, slump }) => template === "sell_high" ? p.ppg >= 8 && gap > 2.5 : p.ppg >= 9 && (template === "panic" ? (r0(p, intel) ?? p.ppg) < p.ppg * 0.8 : gap < -2))
      .sort((a, b) => template === "sell_high" ? b.gap - a.gap : template === "panic" ? b.p.ppg - a.p.ppg : (a.gap + a.slump) - (b.gap + b.slump)).map(({ p }) => p);
  }
  if (template === "smash") return healthy.map((p) => ({ p, d: defenseVs(intel, p.opp, p.pos) })).filter(({ d, p }) => d && d.rank <= 8 && p.week >= 8).sort((a, b) => b.p.week - a.p.week).map(({ p }) => p);
  // Fantasy starters walking into the stingiest defenses for their position.
  if (template === "tough") return healthy.map((p) => ({ p, d: defenseVs(intel, p.opp, p.pos) })).filter(({ d, p }) => d && d.rank > d.of - 8 && p.week >= 8).sort((a, b) => b.p.week - a.p.week).map(({ p }) => p);
  if (template === "plays") return healthy.filter((p) => p.ceiling > p.week * 1.3).sort((a, b) => b.ceiling - a.ceiling);
  if (template === "playoffs") return healthy.filter((p) => p.playoff.length > 0).sort((a, b) => b.playoffTotal - a.playoffTotal);
  return healthy.sort((a, b) => b.week - a.week);
}

/** Missing stat fields stay missing, including incomplete yardage categories. */
export function recordedShockStat(p: LabPlayer, intel: LabIntel | null | undefined, week: number, stat: GraphicConfig["stat"]) {
  const r = weekEvidence(p, intel, week).game;
  if (!r) return null;
  const value = stat === "targets" ? r.tgt : stat === "carries" ? r.car : stat === "points" ? r.ppr : stat === "snap" ? snapOf(p, intel, week) : isNum(r.recYd) && isNum(r.rushYd) ? r.recYd + r.rushYd : null;
  return isNum(value) ? value : null;
}
