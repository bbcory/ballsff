/**
 * What we can say about a prospect (pure). Cory, Dec 4, 2026: the pages read as "here are his
 * numbers, he's a riser"; they should tell you something that matters about the player.
 *
 * buildFacts turns stored data into statements: where his production ranks among the class at
 * his position, how it has moved season to season, his best games and how often he hits a
 * real day, how he is built, and how he is used and where he wins (from charting, as WORDS
 * only: tiers against the class, never a charting number). quickRead writes a short read
 * from those facts with no AI; the AI report (prospect-report.server.ts) is written from the
 * same facts and checked by checkReport, so neither can say anything the data doesn't hold.
 */
import { poolGroup, statNumber, type StatLine } from "./prospects";

export interface ProfileInput {
  name: string; pos: string; school: string; size: string; age: string; classYear: string;
  rank: number | null; posRank: number | null; mockPick: number | null; mockTeam: string | null; trend: number | null;
  season: StatLine | null;
  career: { labels: string[]; rows: { season: string; team: string; values: string[] }[] } | null;
  gameLog: { labels: string[]; rows: { date: string; opponent: string; values: string[] }[] };
  /** Season lines of the class at his position group (his own included or not; both work). */
  peers: StatLine[];
  /** His charting season and the class's at his group. Behind the scenes: only tier words come out. */
  charting: Record<string, number> | null;
  peerCharting: Record<string, number>[];
}
export interface ProductionFact { label: string; name: string; value: string; rank: number | null; of: number }
export interface Facts {
  who: string;
  standing: string[];
  production: ProductionFact[];
  trend: string[];
  games: string[];
  traits: string[];
  concerns: string[];
}
export interface Read { headline: string; summary: string; wins: string[]; concerns: string[]; projection: string; watch: string }

/** How the people who cover the draft see him, from the research pass. */
export const TIERS = ["generational", "blue_chip", "first_round", "day_two", "day_three", "unknown"] as const;
export type Tier = (typeof TIERS)[number];
export const TIER_LABEL: Record<Tier, string> = { generational: "Generational talent", blue_chip: "Blue-chip prospect", first_round: "First-round talent", day_two: "Day 2 prospect", day_three: "Day 3 prospect", unknown: "" };
export interface Research {
  tier: Tier;
  /** One or two sentences: where he stands and why people say so. */
  standing: string;
  strengths: string[];
  concerns: string[];
  /** Awards, records, injuries, transfers, role, anything that frames him. */
  context: string[];
  sources: { title: string; url: string }[];
}

/**
 * Research as it came back, made safe to store and use: known tier only, short lists, https
 * sources. "Generational" is the rarest label there is, so it only stands for a player the
 * outside board has in its top three; anyone else is brought down to blue-chip.
 */
export function cleanResearch(raw: unknown, boardRank: number | null, fromMemory = false): Research | null {
  const r = (raw ?? {}) as Record<string, unknown>;
  const s = (v: unknown, max = 400) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
  const list = (v: unknown, n: number) => (Array.isArray(v) ? v.map((x) => s(x, 260)).filter(Boolean).slice(0, n) : []);
  let tier: Tier = (TIERS as readonly string[]).includes(String(r["tier"])) ? (r["tier"] as Tier) : "unknown";
  if (tier === "generational" && !(boardRank != null && boardRank <= 3)) tier = "blue_chip";
  const sources = (Array.isArray(r["sources"]) ? r["sources"] : []).map((x) => ({ title: s((x as Record<string, unknown>)?.["title"], 120), url: s((x as Record<string, unknown>)?.["url"], 300) })).filter((x) => /^https:\/\//.test(x.url) && x.title).slice(0, 5);
  const out: Research = { tier, standing: s(r["standing"], 500), strengths: list(r["strengths"], 5), concerns: list(r["concerns"], 4), context: list(r["context"], 5), sources };
  // Research with nothing in it, or nothing it can point to, is no research.
  // (Research from the model's own memory has no pages to point to; an unknown tier there means it didn't know him.)
  if (!out.standing || (!out.strengths.length && !out.context.length)) return null;
  if (fromMemory ? out.tier === "unknown" : !out.sources.length) return null;
  return out;
}

const GROUP_WORD: Record<string, string> = { QB: "quarterbacks", RB: "running backs", WR: "receivers", TE: "tight ends", OL: "offensive linemen", DL: "defensive linemen", EDGE: "edge rushers", LB: "linebackers", DB: "defensive backs" };
const ONE: Record<string, string> = { QB: "quarterback", RB: "running back", WR: "receiver", TE: "tight end", OL: "offensive lineman", DL: "defensive lineman", EDGE: "edge rusher", LB: "linebacker", DB: "defensive back" };
const ordinal = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
const fmt = (n: number) => (Number.isInteger(n) ? n.toLocaleString("en-US") : String(n));

/** Plain names for the stat columns, by position group (the first column of each name is the group's own). */
function statName(label: string, group: string): string {
  const l = label.toUpperCase();
  const per = group === "QB" ? "yards per attempt" : group === "RB" ? "yards per carry" : "yards per catch";
  const map: Record<string, string> = {
    YDS: group === "QB" ? "passing yards" : group === "RB" ? "rushing yards" : "receiving yards",
    TD: group === "QB" ? "touchdown passes" : "touchdowns", AVG: per, "CMP%": "completion rate", CMP: "completions", ATT: "attempts",
    INT: group === "QB" ? "interceptions thrown" : "interceptions", REC: "catches", CAR: "carries", RTG: "passer rating", SACK: group === "QB" ? "sacks taken" : "sacks", SACKS: "sacks",
    TOT: "tackles", SOLO: "solo tackles", TFL: "tackles for loss", PD: "passes defended", FF: "forced fumbles",
  };
  return map[l] ?? label;
}
/** The columns worth a sentence for a group, most telling first. */
const KEY_LABELS: Record<string, string[]> = {
  QB: ["YDS", "TD", "CMP%", "AVG", "INT"], RB: ["YDS", "TD", "AVG", "REC"], WR: ["YDS", "REC", "TD", "AVG"], TE: ["YDS", "REC", "TD"],
  DL: ["SACK", "SACKS", "TFL", "TOT"], EDGE: ["SACK", "SACKS", "TFL", "TOT"], LB: ["TOT", "TFL", "SACK", "SACKS", "INT"], DB: ["INT", "PD", "TOT"], OL: [],
};
const LOWER_BETTER = new Set(["INT:QB", "SACK:QB"]);
const BIG_DAY: Record<string, number> = { QB: 275, RB: 100, WR: 100, TE: 70 };

/* ---------------- Charting → words ---------------- */

interface TraitRule { key: string; high?: string; low?: string; top?: string; flip?: boolean }
const TRAITS: Record<string, TraitRule[]> = {
  WR: [
    { key: "rec_yprr", top: "is one of the most productive receivers in the class for every route he runs", high: "gets more out of each route than most receivers in the class", low: "produces less per route than most of the class" },
    { key: "rec_avg_depth_of_target", high: "is thrown to downfield more than most", low: "is fed mostly on short throws" },
    { key: "rec_slot_rate", high: "plays out of the slot more than most" }, { key: "rec_wide_rate", high: "lines up outside most of the time" },
    { key: "rec_contested_catch_rate", top: "wins contested catches as well as anyone in the class", high: "wins more contested catches than most", low: "loses more contested catches than he wins against this class" },
    { key: "rec_yards_after_catch_per_reception", top: "is one of the best in the class after the catch", high: "adds more after the catch than most", low: "adds little after the catch" },
    { key: "rec_drop_rate", high: "drops more passes than most", flip: true },
  ],
  TE: [
    { key: "rec_yprr", top: "is one of the most productive pass-catching tight ends in the class per route", high: "produces more per route than most tight ends", low: "produces less per route than most tight ends" },
    { key: "rec_inline_rate", high: "plays attached to the line more than most", low: "is moved off the line more than most tight ends" },
    { key: "rec_yards_after_catch_per_reception", high: "adds more after the catch than most", low: "adds little after the catch" },
    { key: "rec_contested_catch_rate", high: "wins more contested catches than most" },
  ],
  RB: [
    { key: "rush_elusive_rating", top: "is one of the hardest backs in the class to bring down", high: "is harder to tackle than most backs in the class", low: "goes down on first contact more than most" },
    { key: "rush_yco_attempt", top: "gains more after contact than almost any back in the class", high: "gains more after contact than most", low: "gains little after contact" },
    { key: "rush_breakaway_percent", high: "gets more of his yards on long runs than most", low: "rarely breaks the long one" },
    { key: "rush_yprr", high: "is a real factor as a receiver", low: "offers little as a receiver so far" },
  ],
  QB: [
    { key: "pass_btt_rate", top: "makes high-end throws as often as anyone in the class", high: "makes more high-end throws than most", low: "rarely makes the high-end throw" },
    { key: "pass_twp_rate", high: "puts the ball in danger more than most", low: "protects the ball better than most", flip: true },
    { key: "pass_accuracy_percent", top: "is one of the most accurate passers in the class", high: "is more accurate than most", low: "is less accurate than most of the class" },
    { key: "pass_avg_time_to_throw", high: "holds the ball longer than most", low: "gets the ball out faster than most" },
    { key: "pass_pressure_to_sack_rate", high: "turns pressure into sacks more than most", low: "avoids sacks under pressure better than most", flip: true },
    { key: "pres_pressure_grades_pass", top: "is one of the best in the class when pressured", high: "holds up under pressure better than most", low: "falls off under pressure more than most" },
  ],
  OL: [
    { key: "pblk_grades_pass_block", top: "is one of the best pass protectors in the class", high: "pass protects better than most", low: "is a below-average pass protector against this class" },
    { key: "rblk_grades_run_block", top: "is one of the best run blockers in the class", high: "run blocks better than most", low: "is a below-average run blocker against this class" },
  ],
  DL: [
    { key: "prsh_grades_pass_rush_defense", top: "is one of the best interior pass rushers in the class", high: "rushes the passer better than most interior linemen", low: "offers little as a pass rusher so far" },
    { key: "rdef_grades_run_defense", top: "is one of the best run defenders in the class", high: "defends the run better than most", low: "is a below-average run defender against this class" },
  ],
  EDGE: [
    { key: "prsh_grades_pass_rush_defense", top: "is one of the best pass rushers in the class", high: "wins as a pass rusher more than most", low: "is a below-average pass rusher against this class" },
    { key: "rdef_grades_run_defense", high: "sets the edge against the run better than most", low: "is a below-average run defender against this class" },
  ],
  LB: [
    { key: "rdef_grades_run_defense", top: "is one of the best run-defending linebackers in the class", high: "defends the run better than most", low: "is a below-average run defender against this class" },
    { key: "cov_grades_coverage_defense", top: "is one of the best coverage linebackers in the class", high: "covers better than most linebackers", low: "is a liability in coverage against this class" },
    { key: "prsh_grades_pass_rush_defense", high: "adds real value as a blitzer" },
  ],
  DB: [
    { key: "cov_grades_coverage_defense", top: "is one of the best cover men in the class", high: "covers better than most", low: "is a below-average cover man against this class" },
    { key: "rdef_grades_run_defense", high: "is better against the run than most defensive backs", low: "is a below-average run defender for the position" },
  ],
};

/** The only charting columns the profile reads; everything else stays in the database. */
export const CHARTING_KEYS: string[] = [...new Set(Object.values(TRAITS).flatMap((rules) => rules.map((r) => r.key)))];

/** Share of the class at or below his value (0–1). Null with fewer than 12 peers who have the number. */
export function percentile(value: number, peers: number[]): number | null {
  const xs = peers.filter((x) => Number.isFinite(x));
  if (xs.length < 12) return null;
  return xs.filter((x) => x <= value).length / xs.length;
}

/**
 * How he is used and where he wins, as words. `good` and `bad` keep strengths and weak spots
 * apart; a "flip" rule's high phrase is a weakness and its low phrase a strength.
 */
export function chartingTraits(group: string, mine: Record<string, number> | null, peers: Record<string, number>[]): { good: string[]; bad: string[]; style: string[] } {
  const out = { good: [] as string[], bad: [] as string[], style: [] as string[] };
  if (!mine) return out;
  for (const r of TRAITS[group] ?? []) {
    const v = mine[r.key];
    if (typeof v !== "number") continue;
    const pct = percentile(v, peers.map((p) => p[r.key]).filter((x): x is number => typeof x === "number"));
    if (pct == null) continue;
    const isStyle = /slot_rate|wide_rate|inline_rate|depth_of_target|time_to_throw|breakaway/.test(r.key);
    const hi = pct >= 0.9 && r.top ? r.top : pct >= 0.72 ? r.high : undefined;
    const lo = pct <= 0.22 ? r.low : undefined;
    if (hi) (isStyle ? out.style : r.flip ? out.bad : out.good).push(hi);
    if (lo) (isStyle ? out.style : r.flip ? out.good : out.bad).push(lo);
  }
  return out;
}

/* ---------------- Facts ---------------- */

const first = (labels: string[], want: string[]) => { for (const w of want) { const i = labels.findIndex((l) => l.toUpperCase() === w); if (i >= 0) return i; } return -1; };

export function buildFacts(p: ProfileInput): Facts {
  const group = poolGroup(p.pos) ?? p.pos.toUpperCase();
  const one = ONE[group] ?? p.pos, many = GROUP_WORD[group] ?? `${p.pos}s`;
  const who = [`${p.name} is a ${[p.classYear.toLowerCase(), one].filter(Boolean).join(" ")}${p.school ? ` at ${p.school}` : ""}`, p.size ? `listed at ${p.size.replace(" · ", ", ")}` : "", p.age ? `age ${p.age}` : ""].filter(Boolean).join(", ") + ".";

  const standing: string[] = [];
  if (p.rank) standing.push(`No. ${p.rank} on the outside board${p.posRank ? `, No. ${p.posRank} at his position` : ""}.`);
  else standing.push("Not on the outside board's top 50 yet.");
  if (p.mockPick) standing.push(`Our weekly mock has him going ${ordinal(p.mockPick)} overall${p.mockTeam ? ` to ${p.mockTeam}` : ""}.`);
  if (p.trend) standing.push(p.trend > 0 ? `Up ${p.trend} board spots in a week.` : `Down ${-p.trend} board spots in a week.`);

  const production: ProductionFact[] = [];
  const peers = p.peers.filter((x) => x.labels.length);
  if (p.season) {
    for (const want of KEY_LABELS[group] ?? []) {
      const i = p.season.labels.findIndex((l) => l.toUpperCase() === want);
      const v = i >= 0 ? statNumber(p.season.values[i]) : null;
      if (v == null || production.some((f) => f.label === want)) continue;
      const others = peers.map((s) => { const k = s.labels.findIndex((l) => l.toUpperCase() === want); return k >= 0 ? statNumber(s.values[k]) : null; }).filter((x): x is number => x != null);
      const lower = LOWER_BETTER.has(`${want}:${group}`);
      const rank = others.length >= 8 ? 1 + others.filter((x) => (lower ? x < v : x > v)).length : null;
      production.push({ label: want, name: statName(want, group), value: p.season.values[i]!, rank, of: others.length });
    }
  }

  const trend: string[] = [];
  const mainLabel = (KEY_LABELS[group] ?? [])[0];
  if (p.career && mainLabel) {
    const i = first(p.career.labels, [mainLabel, "SACKS"]);
    const pts = i >= 0 ? p.career.rows.map((r) => ({ season: r.season, v: statNumber(r.values[i]) })).filter((x): x is { season: string; v: number } => x.v != null && /\d{4}/.test(x.season)) : [];
    if (pts.length >= 2) {
      const name = statName(p.career.labels[i]!, group);
      trend.push(`${name[0]!.toUpperCase()}${name.slice(1)} by season: ${pts.map((x) => `${fmt(x.v)} in ${x.season}`).join(", ")}.`);
      const a = pts[pts.length - 2]!, b = pts[pts.length - 1]!;
      if (a.v > 0 && b.v >= a.v * 1.4) trend.push(`This season is a jump: ${fmt(b.v)} against ${fmt(a.v)} the year before.`);
      else if (a.v > 0 && b.v <= a.v * 0.7) trend.push(`This season is a step back: ${fmt(b.v)} against ${fmt(a.v)} the year before.`);
      else if (pts.length >= 3 && pts.every((x, k) => k === 0 || x.v >= pts[k - 1]!.v)) trend.push("He has produced more every season.");
    }
    if (p.career.rows.length === 1) trend.push("This is his only season with numbers on record.");
  }

  const games: string[] = [];
  const gi = mainLabel ? first(p.gameLog.labels, [mainLabel, "SACKS"]) : -1;
  if (gi >= 0) {
    const rows = p.gameLog.rows.map((g) => ({ g, v: statNumber(g.values[gi]) })).filter((x): x is { g: (typeof p.gameLog.rows)[number]; v: number } => x.v != null);
    if (rows.length >= 3) {
      const name = statName(p.gameLog.labels[gi]!, group);
      const best = [...rows].sort((a, b) => b.v - a.v)[0]!;
      if (best.v > 0) games.push(`Best game: ${fmt(best.v)} ${name}${best.g.opponent ? ` against ${best.g.opponent}` : ""}.`);
      const bar = BIG_DAY[group];
      if (bar) { const n = rows.filter((x) => x.v >= bar).length; games.push(`${n} of his ${rows.length} games reached ${bar} ${name}.`); }
      const quiet = rows.filter((x) => x.v <= (bar ? bar * 0.3 : 0)).length;
      if (bar && quiet >= Math.max(2, rows.length * 0.3)) games.push(`${quiet} of ${rows.length} games were quiet (${Math.round(bar * 0.3)} or fewer).`);
    }
  }

  const t = chartingTraits(group, p.charting, p.peerCharting);
  const traits = [...t.style, ...t.good].map((x) => `He ${x}.`);
  const concerns = t.bad.map((x) => `He ${x}.`);
  for (const f of production) if (f.rank && f.of >= 12 && f.rank > f.of * 0.7 && !LOWER_BETTER.has(`${f.label}:${group}`)) concerns.push(`His ${f.name} (${f.value}) rank ${ordinal(f.rank)} of ${f.of} ${many} in the class.`);
  if (!p.season) concerns.push("No college numbers are on record for him this season.");
  return { who, standing, production, trend, games, traits, concerns };
}

/** Every number the facts contain, the only numbers a written read may use. */
export function factNumbers(f: Facts): Set<string> {
  const text = [f.who, ...f.standing, ...f.trend, ...f.games, ...f.traits, ...f.concerns, ...f.production.map((x) => `${x.value} ${x.rank ?? ""} ${x.of}`)].join(" ");
  return new Set((text.match(/\d[\d,]*(?:\.\d+)?/g) ?? []).map((n) => n.replace(/,/g, "")));
}

/**
 * The read with no AI: his identity line, the most telling production fact, and whatever the
 * data adds (trajectory, big games, how he wins, the worry). Short on purpose.
 */
export function quickRead(f: Facts, group: string): Read {
  const many = GROUP_WORD[group] ?? "players at his position";
  const top = [...f.production].filter((x) => x.rank).sort((a, b) => a.rank! / a.of - b.rank! / b.of)[0] ?? f.production[0];
  const prod = top ? (top.rank ? `${top.value} ${top.name}, ${ordinal(top.rank)} of ${top.of} ${many} we track in this class` : `${top.value} ${top.name} this season`) : "";
  const trait = f.traits[0]?.replace(/^He /, "").replace(/\.$/, "");
  // Who he is comes first: a player the outside board has near the top is that before he is any stat.
  const m = /^No\. (\d+) on the outside board(?:, No\. (\d+) at his position)?/.exec(f.standing[0] ?? "");
  const rank = m ? Number(m[1]) : null, posRank = m?.[2] ? Number(m[2]) : null;
  const one = ONE[group] ?? "player";
  const verdict = rank == null ? "" : rank === 1 ? "The top prospect in the class" : rank <= 10 ? `The No. ${rank} prospect in the class${posRank === 1 ? `, and the top ${one}` : ""}` : posRank === 1 ? `The top ${one} in the class` : rank <= 32 ? `A first-round ${one}, No. ${rank} on the board` : "";
  const statHead = trait && top?.rank && top.rank <= Math.max(3, top.of * 0.1) ? `${top.value} ${top.name}, and he ${trait}` : prod ? prod.split(",")[0]! : f.standing[0] ?? "";
  const headline = verdict || statHead;
  const lead = verdict && top?.rank === 1 ? `${verdict}, and the numbers back it: ${prod}.` : verdict ? `${verdict}.${prod ? ` ${prod[0]!.toUpperCase()}${prod.slice(1)}.` : ""}` : prod ? `${prod[0]!.toUpperCase()}${prod.slice(1)}.` : "";
  const summary = [f.who, lead, f.trend[1] ?? f.trend[0] ?? ""].filter(Boolean).join(" ");
  // Cut at a word, never mid-word.
  const short = (t: string) => { if (t.length <= 64) return t; const cut = t.slice(0, 62); return `${cut.slice(0, Math.max(30, cut.lastIndexOf(" "))).replace(/[,;:]$/, "")}…`; };
  return {
    headline: short(headline),
    summary,
    wins: [...f.traits.slice(0, 3), ...f.games.slice(0, 2)].slice(0, 4),
    concerns: f.concerns.slice(0, 3),
    projection: "",
    watch: "",
  };
}

/* ---------------- Checking a written read ---------------- */

const BANNED = /\b(boasts?|showcas\w+|poised|testament|dynamic playmaker|high motor|game[- ]changer|sky is the limit|x[- ]factor|pff|charting|percentile|it'?s worth noting|in conclusion|overall,|needless to say|at the end of the day|according to|reports? (say|suggest)|analysts? (say|believe)|scouts? (say|believe))\b/i;

/**
 * Problems with a written read, empty when it can be published. Numbers must come from the
 * facts or from the research it was given.
 */
export function checkReport(r: Read, f: Facts, research?: Research | null): string[] {
  const problems: string[] = [];
  const allowed = factNumbers(f);
  if (research) for (const n of [research.standing, ...research.strengths, ...research.concerns, ...research.context].join(" ").match(/\d[\d,]*(?:\.\d+)?/g) ?? []) allowed.add(n.replace(/,/g, ""));
  const parts: [string, string][] = [["headline", r.headline], ["summary", r.summary], ["projection", r.projection], ["watch", r.watch], ...r.wins.map((w, i) => [`wins[${i}]`, w] as [string, string]), ...r.concerns.map((w, i) => [`concerns[${i}]`, w] as [string, string])];
  for (const [where, text] of parts) {
    for (const n of text.match(/\d[\d,]*(?:\.\d+)?/g) ?? []) if (!allowed.has(n.replace(/,/g, ""))) problems.push(`${where}: the number ${n} is not in the facts or the research.`);
    const bad = BANNED.exec(text);
    if (bad) problems.push(`${where}: don't use "${bad[0]}".`);
  }
  if (r.headline.length > 70) problems.push("headline: over 70 characters.");
  if (r.summary.length < 120) problems.push("summary: too thin; say who he is and why he matters.");
  if (r.summary.length > 520) problems.push("summary: too long.");
  if (r.wins.length < 1) problems.push("wins: at least one.");
  const starts = [r.summary, r.projection, ...r.wins, ...r.concerns].map((s) => s.trim().split(/\s+/).slice(0, 2).join(" ").toLowerCase());
  if (starts.filter((s, i) => starts.indexOf(s) !== i).length > 1) problems.push("Too many lines open with the same two words; vary them.");
  return problems;
}

/** A short fingerprint of the facts: a report is rewritten when this changes. */
export function factsHash(f: Facts): string {
  const s = JSON.stringify([f.who, f.standing[0], f.production.map((x) => [x.label, x.value, x.rank]), f.trend, f.games[0], f.traits, f.concerns]);
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(36);
}
