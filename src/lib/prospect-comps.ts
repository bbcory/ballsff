/**
 * Players like him (pure): each prospect against past draft picks at his position, by size
 * and last college season, with what those players became. The past classes come from
 * src/lib/prospect-data/past-classes.ts (public feeds: pre-draft profile and college
 * seasons; nflverse for the pro outcome, joined by year + pick).
 *
 * Similar numbers are not a scouting comparison, and the screen says so: this is "players
 * who looked like him on paper", useful for the base rate of what that profile becomes.
 */
import { poolGroup, statNumber } from "./prospects";
import type { PastFile } from "./prospect-data/types";

export interface PastPlayer {
  year: number; pick: number; round: number; name: string; pos: string; group: string; school: string;
  heightIn: number; weightLb: number; grade: number; ovr: number; seasons: number;
  season: Record<string, Record<string, number>>;
  outcome: { wAv: number; games: number; started: number; proBowls: number; allPro: number; age: number } | null;
}

export function fromPastFile(file: PastFile): PastPlayer[] {
  return file.rows.flatMap((r) => {
    const group = poolGroup(r[4]);
    if (!group) return [];
    const season: Record<string, Record<string, number>> = {};
    for (const [cat, values] of Object.entries(r[12] ?? {})) {
      const labels = file.labels[cat] ?? [];
      const row: Record<string, number> = {};
      labels.forEach((l, i) => { const v = statNumber(values[i]); if (v != null && !(l in row)) row[l.toUpperCase()] = v; });
      season[cat] = row;
    }
    const o = r[13];
    return [{ year: r[0], pick: r[1], round: r[2], name: r[3], pos: r[4], group, school: r[5], heightIn: r[6], weightLb: r[7], grade: r[9], ovr: r[10], seasons: r[11], season, outcome: o ? { wAv: o[0], games: o[1], started: o[2], proBowls: o[3], allPro: o[4], age: o[5] } : null }];
  });
}

const OPENS: Record<string, string> = { CMP: "passing", CAR: "rushing", REC: "receiving", TOT: "defensive", FUM: "fumbles", FGM: "kicking", PUNTS: "punting", KR: "returns", PR: "returns" };
/** A flat season line (receiving, then rushing, then fumbles…) into the same categories the past classes use. */
export function categorize(labels: string[], values: string[]): Record<string, Record<string, number>> {
  const out: Record<string, Record<string, number>> = {};
  let cat = "";
  labels.forEach((label, i) => {
    const up = label.toUpperCase();
    if (OPENS[up] && OPENS[up] !== cat) cat = OPENS[up]!;
    else if (cat && out[cat] && up in out[cat]!) cat = "";
    if (!cat) return;
    const v = statNumber(values[i]);
    if (v != null) (out[cat] ??= {})[up] = v;
  });
  return out;
}

/** What two players are compared on, by position group: [category, column, weight]. Size is added for everyone. */
const FEATURES: Record<string, [string, string, number][]> = {
  QB: [["passing", "YDS", 1], ["passing", "TD", 1], ["passing", "CMP%", 1], ["passing", "AVG", 1], ["passing", "INT", 0.5], ["rushing", "YDS", 1]],
  RB: [["rushing", "YDS", 1.2], ["rushing", "AVG", 1], ["rushing", "TD", 0.8], ["receiving", "REC", 1], ["receiving", "YDS", 0.8]],
  WR: [["receiving", "REC", 1], ["receiving", "YDS", 1.2], ["receiving", "AVG", 1], ["receiving", "TD", 0.8]],
  TE: [["receiving", "REC", 1], ["receiving", "YDS", 1.2], ["receiving", "AVG", 0.8], ["receiving", "TD", 0.8]],
  DL: [["defensive", "TOT", 1], ["defensive", "SACK", 1.2]], EDGE: [["defensive", "TOT", 1], ["defensive", "SACK", 1.2]],
  LB: [["defensive", "TOT", 1.2], ["defensive", "SACK", 0.8], ["defensive", "INT", 0.6], ["defensive", "PD", 0.6]],
  DB: [["defensive", "TOT", 1], ["defensive", "INT", 1], ["defensive", "PD", 1]], OL: [],
};

export interface CompTarget { group: string; heightIn: number | null; weightLb: number | null; season: Record<string, Record<string, number>>; /** Where the outside board has him; compared with the past player's pre-draft rank. */ rank?: number | null }

/** "6' 3\"" or "6-3" → 75; "215 lbs" → 215. */
export function parseSize(height: string, weight: string): { heightIn: number | null; weightLb: number | null } {
  const h = /(\d)\s*['’\-]\s*(\d{1,2}(?:\.\d+)?)/.exec(String(height ?? ""));
  const w = /(\d{3})/.exec(String(weight ?? ""));
  return { heightIn: h ? Number(h[1]) * 12 + Number(h[2]) : null, weightLb: w ? Number(w[1]) : null };
}
export interface Comp { player: PastPlayer; similarity: number; shared: number }

/**
 * The most similar past picks at his position. Each number is measured in spreads of the
 * past pool (so yards and inches are comparable), and a pair needs at least three numbers
 * in common, one of them a stat (linemen: size and rank, so only ranked linemen get matches). When the prospect is on the
 * outside board, how highly each past player was ranked before his draft counts too, so a
 * top-five prospect is matched with players who were thought of the same way. Only classes with three or
 * more seasons played count, so every match has an outcome worth reading.
 */
export function findComps(t: CompTarget, pool: PastPlayer[], nowYear: number, n = 5): Comp[] {
  const peers = pool.filter((p) => p.group === t.group && p.outcome && nowYear - p.year >= 2);
  if (peers.length < 12) return [];
  type Side = { heightIn: number | null; weightLb: number | null; season: Record<string, Record<string, number>>; rank: number | null };
  type F = { get: (s: Side) => number | null; w: number; stat: boolean };
  const side = (p: PastPlayer): Side => ({ heightIn: p.heightIn, weightLb: p.weightLb, season: p.season, rank: p.ovr > 0 ? p.ovr : null });
  const me: Side = { heightIn: t.heightIn, weightLb: t.weightLb, season: t.season, rank: t.rank ?? null };
  const feats: F[] = [
    { get: (s) => (s.heightIn && s.heightIn > 0 ? s.heightIn : null), w: 1, stat: false },
    { get: (s) => (s.weightLb && s.weightLb > 0 ? s.weightLb : null), w: 1, stat: false },
    // How highly he was thought of going in. Log scale: No. 3 against No. 10 matters, No. 150 against No. 157 doesn't.
    { get: (s) => (s.rank && s.rank > 0 ? Math.log(s.rank) : null), w: 1.5, stat: false },
    ...(FEATURES[t.group] ?? []).map(([cat, label, w]): F => ({ get: (s) => s.season[cat]?.[label] ?? null, w, stat: true })),
  ];
  const scale = feats.map((f) => {
    const xs = peers.map((p) => f.get(side(p))).filter((x): x is number => x != null);
    if (xs.length < 8) return null;
    const mean = xs.reduce((a, b) => a + b, 0) / xs.length;
    const sd = Math.sqrt(xs.reduce((a, b) => a + (b - mean) ** 2, 0) / xs.length);
    return sd > 0 ? sd : null;
  });
  const needStat = (FEATURES[t.group] ?? []).length > 0;
  const out: Comp[] = [];
  for (const p of peers) {
    let sum = 0, wsum = 0, shared = 0, stats = 0;
    feats.forEach((f, i) => {
      const a = f.get(me), b = f.get(side(p)), sd = scale[i];
      if (a == null || b == null || !sd) return;
      sum += f.w * ((a - b) / sd) ** 2; wsum += f.w; shared++; if (f.stat) stats++;
    });
    // Linemen have no stat line, so size alone would match half the league: they need the rank too.
    if (shared < 3 || (needStat && stats < 1)) continue;
    // A ranked prospect is only matched with players who were ranked.
    if (me.rank != null && side(p).rank == null) continue;
    const d = Math.sqrt(sum / wsum);
    out.push({ player: p, similarity: Math.round(100 * Math.exp(-0.5 * d)), shared });
  }
  return out.sort((a, b) => b.similarity - a.similarity || a.player.pick - b.player.pick).slice(0, n);
}

export type OutcomeTier = "star" | "starter" | "contributor" | "backup";
/** What a past pick became, from seasons since his draft. */
export function outcomeOf(p: PastPlayer, nowYear: number): { tier: OutcomeTier; label: string; line: string } {
  const o = p.outcome!;
  const seasons = Math.max(1, nowYear - p.year + 1);
  const tier: OutcomeTier = o.allPro >= 1 || o.proBowls >= 2 ? "star" : o.proBowls >= 1 || o.started * 2 > seasons ? "starter" : o.games >= seasons * 8 ? "contributor" : "backup";
  const label = { star: "Star", starter: "Starter", contributor: "Contributor", backup: "Backup or out of the league" }[tier];
  const bits = [`${o.started} of ${seasons} seasons as a starter`, `${o.games} games`, o.allPro ? `${o.allPro} All-Pro` : "", o.proBowls ? `${o.proBowls} Pro Bowl${o.proBowls > 1 ? "s" : ""}` : ""].filter(Boolean);
  return { tier, label, line: bits.join(", ") };
}

/** One sentence on how the group turned out. */
export function compSummary(comps: Comp[], nowYear: number): string {
  if (comps.length < 3) return "";
  const tiers = comps.map((c) => outcomeOf(c.player, nowYear).tier);
  const good = tiers.filter((t) => t === "star" || t === "starter").length, stars = tiers.filter((t) => t === "star").length;
  const picks = comps.map((c) => c.player.pick);
  const became = good === 0 ? "none became a starter" : good === 1 ? `one became a ${stars ? "star" : "starter"}` : `${good} became starters${stars ? `, ${stars} of them a star` : ""}`;
  return `Of the ${comps.length} past picks most like him on paper, ${became}. They went between picks ${Math.min(...picks)} and ${Math.max(...picks)}.`;
}

/** Rank correlation (−1 to 1): how well one list's order predicts another's. For checking the grade against real drafts. */
export function spearman(xs: number[], ys: number[]): number | null {
  const n = Math.min(xs.length, ys.length);
  if (n < 10) return null;
  const rank = (v: number[]) => { const idx = v.map((x, i) => [x, i] as const).sort((a, b) => a[0] - b[0]); const r = new Array<number>(n); for (let i = 0; i < n;) { let j = i; while (j + 1 < n && idx[j + 1]![0] === idx[i]![0]) j++; for (let k = i; k <= j; k++) r[idx[k]![1]] = (i + j) / 2 + 1; i = j + 1; } return r; };
  const a = rank(xs.slice(0, n)), b = rank(ys.slice(0, n));
  const ma = a.reduce((s, x) => s + x, 0) / n, mb = b.reduce((s, x) => s + x, 0) / n;
  const cov = a.reduce((s, x, i) => s + (x - ma) * (b[i]! - mb), 0), va = a.reduce((s, x) => s + (x - ma) ** 2, 0), vb = b.reduce((s, x) => s + (x - mb) ** 2, 0);
  return va && vb ? Math.round((cov / Math.sqrt(va * vb)) * 1000) / 1000 : null;
}

export interface PastClassRow { pick: number; round: number; name: string; pos: string; school: string; preRank: number | null; tier: OutcomeTier | null; label: string; line: string }
export interface PastClassView { years: number[]; year: number; rows: PastClassRow[]; lines: string[] }
/** One past draft class: every pick, where he was ranked going in, and what he has become. */
export function pastClassView(pool: PastPlayer[], wantYear: number | undefined, nowYear: number): PastClassView {
  const years = [...new Set(pool.map((p) => p.year))].sort((a, b) => b - a);
  const year = wantYear && years.includes(wantYear) ? wantYear : years.find((y) => nowYear - y >= 2) ?? years[0] ?? nowYear;
  const judged = nowYear - year >= 2;
  const list = pool.filter((p) => p.year === year).sort((a, b) => a.pick - b.pick);
  const rows = list.map((p): PastClassRow => {
    const o = judged && p.outcome ? outcomeOf(p, nowYear) : null;
    return { pick: p.pick, round: p.round, name: p.name, pos: p.pos, school: p.school, preRank: p.ovr > 0 ? p.ovr : null, tier: o?.tier ?? null, label: o?.label ?? "", line: o?.line ?? "" };
  });
  const lines: string[] = [];
  if (!judged) lines.push("Too early to judge this class. Results show once it has played two seasons.");
  else {
    const hit = (xs: PastClassRow[]) => xs.filter((r) => r.tier === "star" || r.tier === "starter").length;
    const r1 = rows.filter((r) => r.round === 1), late = rows.filter((r) => r.round >= 4);
    const top = rows.filter((r) => r.preRank != null && r.preRank <= 32);
    if (r1.length) lines.push(`${hit(r1)} of ${r1.length} first-round picks became starters or better.`);
    if (top.length >= 10) lines.push(`${hit(top)} of the ${top.length} players ranked in the top 32 before the draft did.`);
    if (late.length) lines.push(`${hit(late)} of ${late.length} picks from round 4 on did.`);
    const steal = rows.filter((r) => r.round >= 3 && r.tier === "star").slice(0, 3).map((r) => `${r.name} (pick ${r.pick})`);
    if (steal.length) lines.push(`Stars found after round 2: ${steal.join(", ")}.`);
  }
  return { years, year, rows, lines };
}
