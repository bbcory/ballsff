/**
 * "Make a post" from a message (pure, tested in tests/post-request.test.ts).
 *
 * The creator types something like "waiver post Audric Estime, Kaleb Johnson
 * and Corey Kiner" or "start/sit Chase vs Nacua". parseRequest picks the topic
 * from its words and finds each player in the loaded pool (a name that could be
 * two people comes back with options to tap, never a guess). selectionBrief then
 * lays out every point backing the pick — and the honest points against it —
 * from the same evidence the post and the Lab use. Nothing is invented: a fact
 * the data doesn't have is left out.
 */
import { isOut, type LabPlayer } from "@/lib/lab";
import type { LabIntel } from "@/lib/lab-boards";
import { depthChart } from "@/lib/player-context";
import type { Forecast } from "@/lib/prediction-engine";
import { openingFor, recentJob, waiverBoard, WAIVER_MAX_ROSTERED, type MarketSignal } from "@/lib/waiver-picks";
import { templateInfo, type GraphicTemplate } from "./graphic-model";
import { buildSlate, formLine, isBorderline, isLock, lensFor, matchupLine, usageLine, type Slate } from "./post-brief";

/* ------------------------------------------------------------ topic */

/** Words that pick a topic, most specific first. */
const TOPIC_WORDS: [GraphicTemplate, RegExp][] = [
  ["waiver_tiers", /waiver tiers?|tier sheet/],
  ["matchup_tiers", /start\s*\/?\s*sit tiers?|matchup tiers?/],
  ["start_sit", /start\s*(\/|or|vs\.?)?\s*sit|who (do i|should i|to) start|should i start|\bor\b.*\bstart\b|\bstart\b.*\b(or|vs\.?|versus)\b/],
  ["buy_low", /buy[- ]?low|\bbuy\b/],
  ["sell_high", /sell[- ]?high|\bsell\b/],
  ["waiver", /waiver|pick ?ups?|adds?\b|grab|claim|faab|wire/],
  ["smash", /smash|great matchup|best matchups?|matchup watch/],
  ["tough", /tough matchups?|sit 'em|sit em|fade|bad matchups?/],
  ["panic", /panic|worried|worry/],
  ["booms", /booms?|beat (the )?projection|blew up/],
  ["duds", /duds?|let (you|me) down|busts?/],
  ["top_performers", /top performers?|best games?|studs? of the week/],
  ["risers", /risers?|rising|on the rise|moving up/],
  ["playoffs", /playoffs?|weeks? 15|championship/],
  ["stat_sheet", /stat ?sheet|stats? (post|card|graphic)|numbers on|all (his|the) stats|target share|routes?|advanced stats/],
  ["outlook", /outlook|rest of (the )?season|dynasty/],
  ["spotlight", /deep dive|spotlight|breakdown|full picture/],
  ["plays", /my plays|favorite starts|plays of the week|\bplays\b/],
  ["superlatives", /unsung|superlatives?|quiet work/],
  ["shock", /one stat|shock stat|crazy stat/],
];

export function topicFrom(text: string): GraphicTemplate | null {
  const t = text.toLowerCase();
  for (const [key, re] of TOPIC_WORDS) if (re.test(t)) return key;
  return null;
}

/* ------------------------------------------------------------ players */

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[.'’]/g, "").replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
const SUFFIX = /\b(jr|sr|ii|iii|iv|v)\b/g;
const bare = (s: string) => norm(s).replace(SUFFIX, "").replace(/\s+/g, " ").trim();

/** Words that are never part of a name: topic words, filler, positions. */
const FILLER = new Set(("post posts make me a an the for of on with and or vs versus about do give create build tiktok x graphic graphics please " +
  "waiver waivers wire tiers tier sheet pickup pickups add adds grab claim start sit buy sell low high smash matchup matchups watch tough fade panic meter " +
  "booms boom duds dud top performers performer risers riser rising playoff playoffs targets target outlook rest season dynasty deep dive spotlight breakdown " +
  "stat stats sheet numbers advanced share routes route card my plays play week weekly this these guys players player who should i is are qb rb wr te fantasy football nfl em 'em unsung superlatives one stat shock crazy " +
  "being be been best good great top bottom worst why because as at in to from that it its they them their he his him so than then up down new now today tonight next last " +
  "can could would will might must just really very more most less all any some every each other others guy dudes options option names pick picks").split(" "));

/** Split a message into the name chunks it mentions. */
export function nameChunks(text: string): string[] {
  const parts = text.replace(/\bvs\.?\b|\bversus\b|\bor\b|\band\b|&|\+|\/|,|;|\n/gi, "|").split("|");
  const out: string[] = [];
  for (const part of parts) {
    const words = norm(part).split(" ").filter((w) => w && !FILLER.has(w) && !/^\d+$/.test(w));
    if (words.length) out.push(words.join(" "));
  }
  return out;
}

export interface NameMatch {
  query: string;
  /** The player, when the name points to exactly one. */
  player: LabPlayer | null;
  /** Possible players to tap when it doesn't (best first, at most 4). */
  options: LabPlayer[];
}

function editDistance(a: string, b: string) {
  if (a === b) return 0;
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0]!; row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = row[j]!;
      row[j] = Math.min(row[j]! + 1, row[j - 1]! + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = tmp;
    }
  }
  return row[b.length]!;
}

const POS = ["QB", "RB", "WR", "TE"];
const relevance = (p: LabPlayer) => Math.max(p.week, p.perWeek, p.ppg);

/**
 * Find one name in the pool: full name, then last name, then first+last start,
 * then a close spelling. `strict` (used while scanning a sentence) skips the
 * loose steps so ordinary words never turn into players.
 */
export function matchName(query: string, players: LabPlayer[], strict = false): NameMatch {
  const q = bare(query);
  const pool = players.filter((p) => POS.includes(p.pos));
  const byRelevance = (list: LabPlayer[]) => [...list].sort((a, b) => relevance(b) - relevance(a));
  const done = (list: LabPlayer[]): NameMatch | null => {
    if (!list.length) return null;
    const sorted = byRelevance(list);
    // One clear name, or one fantasy-relevant player among obscure namesakes.
    if (sorted.length === 1 || (relevance(sorted[0]!) >= 6 && relevance(sorted[1]!) < 2)) return { query, player: sorted[0]!, options: [] };
    return { query, player: null, options: sorted.slice(0, 4) };
  };
  const full = pool.filter((p) => bare(p.name) === q);
  const exact = done(full);
  if (exact) return exact;
  const words = q.split(" ");
  const last = words[words.length - 1] ?? q;
  if (words.length === 1) {
    const r = done(pool.filter((p) => bare(p.name).split(" ").slice(1).join(" ") === q || bare(p.name).split(" ").pop() === q));
    if (r) return r;
    const first = done(pool.filter((p) => bare(p.name).split(" ")[0] === q));
    if (first) return first;
  } else {
    const r = done(pool.filter((p) => { const n = bare(p.name).split(" "); return n[n.length - 1] === last && (n[0] ?? "").startsWith(words[0]!.slice(0, 1)); }));
    if (r) return r;
    if (!strict) {
      const contains = done(pool.filter((p) => bare(p.name).includes(q)));
      if (contains) return contains;
    }
  }
  if (strict && words.length === 1) return { query, player: null, options: [] };
  // Close spelling ("Estimey", "Nakua"): within 2 edits of the full or last name.
  const close = pool
    .map((p) => { const n = bare(p.name); return { p, d: Math.min(editDistance(q, n), words.length === 1 ? editDistance(q, n.split(" ").pop() ?? n) : 99) }; })
    .filter((x) => x.d <= Math.max(1, Math.min(2, Math.floor(q.length / 4))))
    .sort((a, b) => a.d - b.d || relevance(b.p) - relevance(a.p));
  if (close.length && (close.length === 1 || close[0]!.d < close[1]!.d)) return { query, player: close[0]!.p, options: [] };
  return { query, player: null, options: close.slice(0, 4).map((x) => x.p) };
}

export interface PostRequest {
  template: GraphicTemplate | null;
  matches: NameMatch[];
}

/**
 * Every player named in one chunk of the message. Walks the words left to right
 * and takes the longest run (up to 4 words) that is a player, so "kaleb johnson
 * corey kiner" and "audric estime being the best" both read right. A chunk with
 * no clean match falls back to the loose search, which offers choices.
 */
export function namesIn(chunk: string, players: LabPlayer[]): NameMatch[] {
  const words = chunk.split(" ").filter(Boolean);
  const out: NameMatch[] = [];
  for (let i = 0; i < words.length;) {
    let hit: NameMatch | null = null, len = 0;
    for (let n = Math.min(4, words.length - i); n >= 1 && !hit; n--) {
      const m = matchName(words.slice(i, i + n).join(" "), players, true);
      if (m.player || m.options.length) { hit = m; len = n; }
    }
    if (hit) { out.push(hit); i += len; } else i++;
  }
  return out.length ? out : [matchName(chunk, players)];
}

export function parseRequest(text: string, players: LabPlayer[]): PostRequest {
  const seen = new Set<string>();
  const matches = nameChunks(text).flatMap((c) => namesIn(c, players)).filter((m) => {
    const key = m.player?.id ?? `?${m.query}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  return { template: topicFrom(text), matches };
}

/* ------------------------------------------------------------ the case */

export type PointTone = "for" | "against" | "context";
export interface BriefPoint { tone: PointTone; text: string }
export interface SelectionBrief {
  id: string;
  name: string;
  call: string;
  /** One-line why that goes on the graphic. */
  why: string;
  /** Every point backing the pick, then the context, then what cuts against it. */
  points: BriefPoint[];
  /** Would our own model have put him on this post? */
  modelAgrees: boolean;
}

const CALL: Partial<Record<GraphicTemplate, string>> = {
  waiver: "ADD", waiver_tiers: "ADD", buy_low: "BUY", sell_high: "SELL", smash: "SMASH", tough: "FADE", panic: "HOLD",
  plays: "PLAY", matchup_tiers: "START", risers: "RISING", playoffs: "TARGET", booms: "BOOM", duds: "DUD", top_performers: "STAR", superlatives: "STAR",
};
const r1 = (n: number) => (Math.round(n * 10) / 10).toFixed(1);
const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

export interface BriefInput {
  template: GraphicTemplate;
  chosen: LabPlayer[];
  players: LabPlayer[];
  intel: LabIntel | null | undefined;
  forecasts?: Forecast[] | undefined;
  market?: Map<string, MarketSignal> | undefined;
  week: number;
  now: number;
}

/**
 * The case for each chosen player on this topic. Runs the topic's own picker
 * over the whole pool to see whether the model agrees, takes its call and why
 * when it does, and lists the evidence either way.
 */
export function selectionBrief(input: BriefInput): SelectionBrief[] {
  const { template, chosen, players, intel, forecasts = [], market, week, now } = input;
  const slate: Slate = buildSlate(template, players, intel, { now, week, ...(market ? { market } : {}) }, forecasts);
  const L = lensFor(players, intel);
  const roles = depthChart(players, intel?.usage);
  const waivers = template === "waiver" || template === "waiver_tiers" ? waiverBoard(players, intel, roles, { forecasts, market }) : [];
  return chosen.map((p, i) => {
    const pts: BriefPoint[] = [];
    const add = (tone: PointTone, text: string | null | undefined) => { const t = (text ?? "").trim(); if (t && !pts.some((x) => x.text === t)) pts.push({ tone, text: t.endsWith(".") ? t : `${t}.` }); };
    const inSlate = slate.ids.includes(p.id);
    const rostered = L.rostered(p), started = L.started(p), rank = L.rank(p);
    const role = roles.get(p.id);
    const job = recentJob(p, intel);
    const f = forecasts.find((x) => x.id === p.id);
    const m = matchupLine(p, intel), form = formLine(p, intel), use = usageLine(p, intel);
    const open = openingFor(p, roles, players);
    const mk = market?.get(p.id);

    // What the topic itself needs.
    if (template === "waiver" || template === "waiver_tiers") {
      const w = waivers.find((x) => x.player.id === p.id);
      if (w) add("for", w.reason);
      if (isNum(rostered)) add(rostered < WAIVER_MAX_ROSTERED ? "for" : "against", rostered < WAIVER_MAX_ROSTERED ? `Only ${Math.round(rostered)}% rostered, so he's on most waiver wires` : `${Math.round(rostered)}% rostered — gone in most leagues already`);
      if (open) add("for", `Next man up: ${open.lead.name} is ${open.status === "long" ? "on IR" : /doubt/i.test(open.lead.injury) ? "doubtful" : open.status === "out" ? "out" : "questionable"}, who was averaging ${r1(Math.max(open.lead.perWeek, open.lead.ppg))} a week`);
      if (role?.fillIn && !open) add("against", role.note ?? "Only starting while the lead is out");
    }
    if ((template === "buy_low" || template === "sell_high") && f) {
      for (const e of f.support.slice(0, 4)) add("for", `${e.label}: ${e.value}${e.detail ? ` — ${e.detail}` : ""}`);
      for (const e of f.against.slice(0, 2)) add("against", `${e.label}: ${e.value}${e.detail ? ` — ${e.detail}` : ""}`);
      for (const r of f.risks.slice(0, 2)) add("against", r);
    }
    if (["start_sit", "plays", "matchup_tiers", "smash", "tough"].includes(template)) {
      if (m) add(m.soft ? "for" : m.hard ? (template === "tough" ? "for" : "against") : "context", m.text);
      if (isLock(p, L)) add("against", `${p.pos}${rank} this week${isNum(started) ? `, started in ${Math.round(started)}% of leagues` : ""} — readers already start him`);
      else if (isBorderline(p, L)) add("for", `A real decision: ${p.pos}${rank} this week${isNum(started) ? `, started in ${Math.round(started)}% of leagues` : ""}`);
      if (/questionable/i.test(p.injury)) add("against", `Listed questionable — check before kickoff`);
    }
    if (template === "risers" && isNum(p.rankMove) && p.rankMove) add(p.rankMove > 0 ? "for" : "against", `${p.rankMove > 0 ? "Up" : "Down"} ${Math.abs(p.rankMove)} spots at ${p.pos} this week`);
    if (template === "playoffs" && p.playoff.length) add("for", `${r1(p.playoffTotal)} projected over weeks 15–17; playoff schedule ease ${Math.round(p.schedule)}/100`);

    // The numbers behind him, for any topic.
    if (p.week > 0) add("context", `Projected ${r1(p.week)} this week${p.opp ? ` vs ${p.opp}` : ""}, ${r1(p.perWeek)} a week rest of season`);
    if (form) add(form.hot ? "for" : form.cold ? (template === "buy_low" || template === "tough" || template === "panic" ? "for" : "against") : "context", form.text);
    if (use) add("context", use);
    if (job.games && isNum(job.snap)) add("context", `${Math.round(job.snap)}% of snaps over his last ${job.games} games`);
    if (p.pos !== "QB" && isNum(job.tgtShare) && job.tgtShare > 0) add("context", `${Math.round(job.tgtShare * 100)}% target share lately`);
    if (p.pos === "RB" && isNum(job.carShare) && job.carShare > 0) add("context", `${Math.round(job.carShare * 100)}% of the team's carries lately`);
    if (role?.note && !open) add("context", role.note);
    if (mk) {
      if (isNum(mk.change) && Math.abs(mk.change) >= 1) add(mk.change > 0 ? "for" : "against", `${mk.change > 0 ? "Up" : "Down"} ${r1(Math.abs(mk.change))}% in rostered leagues this week`);
      if (isNum(mk.adds) && mk.adds > 0) add("for", `Among the most-added players over the last two days`);
    }
    if (isNum(rostered) && template !== "waiver" && template !== "waiver_tiers") add("context", `${Math.round(rostered)}% rostered${isNum(started) ? `, ${Math.round(started)}% started` : ""}`);
    if (isOut(p.injury)) add("against", `Listed ${p.injury}`);
    else if (p.injury && !/questionable/i.test(p.injury)) add("against", `Injury status: ${p.injury}`);
    if (p.week <= 0 && !["booms", "duds", "top_performers", "superlatives", "shock"].includes(template)) add("against", "No projection this week (bye or not expected to play)");

    // Does our model agree?
    if (inSlate) add("for", `Our model picks him for this post too`);
    else add("against", `Our model wouldn't put him on this post${slate.issues[0] ? ` (${slate.issues[0].replace(/\.$/, "")})` : ""}`);

    const call = slate.calls[p.id] ?? (template === "start_sit" ? (i === 0 ? "START" : "SIT") : CALL[template] ?? "STAR");
    const why = slate.whys[p.id] || pts.filter((x) => x.tone === "for").slice(0, 2).map((x) => x.text.replace(/\.$/, "")).join("; ") || pts.find((x) => x.tone === "context")?.text || "";
    const order: PointTone[] = ["for", "context", "against"];
    return { id: p.id, name: p.name, call, why: why.endsWith(".") || !why ? why : `${why}.`, points: [...pts].sort((a, b) => order.indexOf(a.tone) - order.indexOf(b.tone)), modelAgrees: inSlate };
  });
}

/** How many players the topic holds (start/sit is a pair, deep dives one). */
export function playersFor(template: GraphicTemplate) {
  return template === "start_sit" ? 2 : template === "spotlight" || template === "outlook" || template === "shock" || template === "stat_sheet" ? 1 : 5;
}

export const topicTitle = (t: GraphicTemplate) => templateInfo(t).title;
