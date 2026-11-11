/**
 * Graphic designs v3 — the data side (pure, tested in tests/graphic-designs.test.ts).
 *
 * Every design (Final, Tale of the Tape, Tiers, The Climb, Cover, Receipt,
 * Ticker, Heat Map, Poster, Card) draws from one DesignPlayer built only from
 * what the post already knows: the card's headline and sections (cardContext),
 * the call and why the creator kept, and the pool row (projection, average,
 * floor/ceiling, team, opponent). Nothing is padded: a stat that isn't there
 * isn't drawn, and a design that needs something the post doesn't have says
 * so through `fits` so the builder can steer to one that does.
 */
import type { LabPlayer } from "@/lib/lab";
import type { CardContext, CardSection, Tone } from "./graphic-model";

export const DESIGN_KEYS = ["final", "tape", "tiers", "climb", "cover", "receipt", "ticker", "heat", "poster", "card"] as const;
export type DesignKey = (typeof DESIGN_KEYS)[number];
export const isDesign = (layout: string): layout is DesignKey => (DESIGN_KEYS as readonly string[]).includes(layout);

export interface DesignStat { label: string; value: string; num: number | null; tone?: Tone | undefined; /** For "3.8 → 19.0" facts: value is the newest number, from the earlier one. */ from?: string | undefined }
export interface DesignPoint { x: string; v: number; proj: number | null }
export interface DesignPlayer {
  id: string;
  name: string;
  first: string;
  last: string;
  pos: string;
  team: string;
  opp: string;
  injury: string;
  rank: number;
  call: string;
  mood: "good" | "bad" | "hold";
  hero: { value: string; unit: string; sub: string; tone?: Tone | undefined };
  /** Short, numeric-first facts in the card's own order, then projection / average. */
  stats: DesignStat[];
  /** Latest recorded game: "W10 · 9 rec, 142 yds, 1 TD" and its points. */
  latest: { w: number; line: string; ppr: number; proj: number | null } | null;
  /** Weekly series to draw (workload when the card tracks it, else points). */
  series: { label: string; points: DesignPoint[] } | null;
  schedule: { w: number; opp: string; grade: string; detail: string; tone?: Tone | undefined }[];
  why: string;
  rating: string;
  proj: number;
  avg: number;
  floor: number;
  ceiling: number;
}

const GOOD = ["START", "PLAY", "SMASH", "BOOM", "BUY", "RISING", "TARGET", "STAR", "ADD", "STASH"];
const BAD = ["SIT", "FADE", "DUD", "SELL", "BENCH", "MOVE ON"];
export const moodOf = (call: string): DesignPlayer["mood"] => (GOOD.includes(call) ? "good" : BAD.includes(call) ? "bad" : "hold");

const SUFFIX = /^(jr\.?|sr\.?|ii|iii|iv|v)$/i;
export function splitName(name: string) {
  const parts = name.trim().split(/\s+/);
  const core = parts.filter((p, i) => i === 0 || !SUFFIX.test(p));
  if (core.length < 2) return { first: "", last: name.trim() };
  return { first: core[0]!, last: core.slice(1).join(" ") };
}

/** "17.3" → 17.3, "28%" → 28, "3.8 → 19.0" → 19, "WR4" / "—" → null. */
export function numOf(value: string): number | null {
  const v = value.includes("→") ? value.split("→").pop()!.trim().split(/\s/)[0]! : value.trim();
  const m = v.match(/^[+-]?\d+(\.\d+)?(?=%?$)/);
  return m ? Number(m[0]) : null;
}

/** Labels that mean the same number, so a card never shows "Proj" and "Projection" side by side. */
const SAME: Record<string, string> = { proj: "projection", ppg: "season avg", "season ppg": "season avg" };
const keyOf = (label: string) => SAME[label.toLowerCase()] ?? label.toLowerCase();

const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

export function designPlayer(
  p: LabPlayer,
  ctx: CardContext,
  opts: {
    call: string; why: string; rank: number; rating: string; extraSchedule?: CardSection[] | undefined;
    /** Recaps: the game being recapped (from recorded usage) and its saved pre-game projection. */
    lastGame?: { w: number; line: string; ppr: number; proj: number | null } | null | undefined;
    /** Recaps leave out this week's projection — it's about the game that happened. */
    recap?: boolean | undefined;
    /** Recorded PPR by week, used when the card itself carries no weekly line. */
    seasonPoints?: DesignPoint[] | null | undefined;
  },
): DesignPlayer {
  const { first, last } = splitName(p.name);
  const stats: DesignStat[] = [];
  const seen = new Set<string>([ctx.headline.value]);
  const push = (s: { label: string; value: string; tone?: Tone | undefined }) => {
    const key = keyOf(s.label);
    if (!s.value || s.value === "—" || seen.has(key)) return;
    if (s.value.includes("→")) {
      const [from, to] = s.value.split("→").map((x) => x.trim());
      if (!from || !to || to.length > 8) return;
      seen.add(key);
      stats.push({ label: s.label.replace(/\s*·\s*season$/i, ""), value: to, from, num: numOf(to), tone: s.tone });
      return;
    }
    if (s.value.length > 14) return;
    seen.add(key);
    stats.push({ label: s.label, value: s.value, num: numOf(s.value), tone: s.tone });
  };
  for (const s of ctx.sections) {
    if (s.kind === "facts") for (const f of s.facts) push(f);
    if (s.kind === "compare") for (const r of s.rows) push({ label: r.label, value: fmt(Math.round(r.value * 10) / 10), tone: r.tone });
  }
  if (p.week > 0 && !opts.recap) push({ label: "Projection", value: p.week.toFixed(1) });
  if (p.ppg > 0) push({ label: "Season avg", value: p.ppg.toFixed(1) });

  const games = ctx.sections.find((s) => s.kind === "games");
  const chart = ctx.sections.find((s) => s.kind === "chart");
  const usage = ctx.sections.find((s) => s.kind === "usage");
  const g = games?.kind === "games" ? [...games.games].sort((a, b) => b.w - a.w)[0] : undefined;
  const cp = chart?.kind === "chart" ? chart.points.find((x) => x.w === g?.w) ?? null : null;
  const latest = g ? { w: g.w, line: g.line, ppr: g.ppr, proj: cp?.proj ?? opts.lastGame?.proj ?? null } : opts.lastGame ?? null;

  let series: DesignPlayer["series"] = null;
  if (usage?.kind === "usage" && usage.points.length >= 3) series = { label: "Touches", points: usage.points.map((u) => ({ x: `W${u.w}`, v: u.touches, proj: null })) };
  else if (chart?.kind === "chart" && chart.points.length >= 3) series = { label: "Fantasy points", points: chart.points.map((c) => ({ x: `W${c.w}`, v: c.actual, proj: c.proj })) };
  else if (games?.kind === "games" && games.games.length >= 3) series = { label: "Fantasy points", points: [...games.games].sort((x, y) => x.w - y.w).map((x) => ({ x: `W${x.w}`, v: x.ppr, proj: null })) };
  else if (opts.seasonPoints && opts.seasonPoints.length >= 3) series = { label: "Fantasy points", points: opts.seasonPoints };

  const sched = [...ctx.sections, ...(opts.extraSchedule ?? [])].find((s) => s.kind === "schedule");
  const schedule = sched?.kind === "schedule" ? sched.games.map((s) => ({ w: s.w, opp: s.opp, grade: s.grade ?? "", detail: s.detail ?? "", tone: s.tone })) : [];

  return {
    id: p.id, name: p.name, first, last, pos: p.pos, team: p.team, opp: p.opp ?? "", injury: p.injury ?? "",
    rank: opts.rank, call: opts.call, mood: moodOf(opts.call),
    hero: ctx.headline.value ? ctx.headline : { ...ctx.headline, value: opts.rating || opts.call },
    stats, latest, series, schedule, why: opts.why, rating: opts.rating,
    proj: p.week, avg: p.ppg, floor: p.floor, ceiling: p.ceiling,
  };
}

/** The poster's one number: the card's headline, unless it's a rank or a word and the card has a jump to show. */
export function posterNumber(d: DesignPlayer): { value: string; unit: string; sub: string } {
  const jump = d.stats.find((s) => s.from && s.num !== null);
  const wordy = numOf(d.hero.value) === null;
  if (jump && wordy) return { value: jump.value, unit: jump.label, sub: `Up from ${jump.from}` };
  return d.hero;
}

/** Recent form vs the season, in percent: the card's "Last 3 PPG" against "Season PPG", else the weekly line. */
export function formChange(d: DesignPlayer): number | null {
  const last = d.stats.find((s) => /^last 3 ppg$/i.test(s.label))?.num ?? null;
  const season = d.stats.find((s) => /^season (ppg|avg)$/i.test(s.label))?.num ?? (d.avg > 0 ? d.avg : null);
  if (last !== null && season) return ((last - season) / season) * 100;
  const c = d.series ? climbOf(d.series.points) : null;
  if (c && c.before !== null && c.before > 0) return ((c.recent - c.before) / c.before) * 100;
  return null;
}

/** Head-to-head rows: stats both players have with a number, plus the pool numbers every player has. Higher wins unless noted. */
export function tapeRows(a: DesignPlayer, b: DesignPlayer, max = 6) {
  const rows: { label: string; a: string; b: string; an: number; bn: number; win: "a" | "b" | null }[] = [];
  const add = (label: string, av: string, bv: string, an: number, bn: number) => {
    if (rows.some((r) => r.label.toLowerCase() === label.toLowerCase())) return;
    rows.push({ label, a: av, b: bv, an, bn, win: an === bn ? null : an > bn ? "a" : "b" });
  };
  if (a.proj > 0 && b.proj > 0) add("Projection", a.proj.toFixed(1), b.proj.toFixed(1), a.proj, b.proj);
  for (const s of a.stats) {
    const o = b.stats.find((x) => x.label.toLowerCase() === s.label.toLowerCase());
    if (o && s.num !== null && o.num !== null && !/rank|rostered|start/i.test(s.label)) add(s.label, s.value, o.value, s.num, o.num);
  }
  if (a.avg > 0 && b.avg > 0) add("Season avg", a.avg.toFixed(1), b.avg.toFixed(1), a.avg, b.avg);
  if (a.ceiling > 0 && b.ceiling > 0) add("Ceiling", a.ceiling.toFixed(1), b.ceiling.toFixed(1), a.ceiling, b.ceiling);
  if (a.floor > 0 && b.floor > 0) add("Floor", a.floor.toFixed(1), b.floor.toFixed(1), a.floor, b.floor);
  return rows.slice(0, max);
}

/** Tier rows: the creator's groups first, else players grouped by their rating label (best first), else by call. */
export function tierRows(players: DesignPlayer[], groups: { label: string; ids: string[] }[]) {
  if (groups.length) {
    const out = groups.map((g) => ({ label: g.label, players: g.ids.map((id) => players.find((p) => p.id === id)).filter((p): p is DesignPlayer => Boolean(p)) })).filter((g) => g.players.length);
    const loose = players.filter((p) => !out.some((g) => g.players.includes(p)));
    return loose.length ? [...out, { label: "Also", players: loose }] : out;
  }
  const keyOf = (p: DesignPlayer) => p.rating || p.call;
  const order: string[] = [];
  for (const p of players) if (!order.includes(keyOf(p))) order.push(keyOf(p));
  return order.map((label) => ({ label, players: players.filter((p) => keyOf(p) === label) }));
}

/** Change over the series: first vs last value, and the average of the last three vs the earlier weeks. */
export function climbOf(points: DesignPoint[]) {
  if (points.length < 2) return null;
  const first = points[0]!, last = points[points.length - 1]!;
  const recent = points.slice(-3), before = points.slice(0, -3);
  const avg = (xs: DesignPoint[]) => xs.reduce((s, p) => s + p.v, 0) / xs.length;
  const peak = points.reduce((m, p) => (p.v > m.v ? p : m), first);
  return { from: first, to: last, peak, recent: avg(recent), before: before.length ? avg(before) : null, change: last.v - first.v };
}

/** Which designs this post can fill honestly. */
export function designFits(key: DesignKey, players: DesignPlayer[]): boolean {
  if (!players.length) return false;
  switch (key) {
    case "tape": return players.length === 2;
    case "final": return players.some((p) => p.latest);
    case "climb": return players.length <= 3 && players.every((p) => p.series);
    case "heat": return players.some((p) => p.schedule.length >= 3);
    case "ticker": return players.length >= 2 && players.length <= 6;
    case "cover": case "poster": return players.length <= 4;
    case "receipt": return players.length <= 2;
    case "card": return players.length <= 4;
    case "tiers": return players.length >= 3;
  }
}
