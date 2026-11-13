/**
 * Automatic "Trade Alert" stories.
 *
 * When a trade actually goes through we run it through the exact same grading
 * engine the trade calculator uses (rest-of-season points above replacement in
 * this league's scoring, blended 75/25 with the public market) and freeze the
 * result into a story: a headline, a letter grade for each side, and a written
 * breakdown of what the deal does to both starting lineups.
 */
import { computeTradeGrade } from "./trade-grade.server";
import type { TradeGrade, TradePlayerValue } from "./trade-value";
import { tradeValueGrade } from "./trade-scale";

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

export interface TradeNewsPlayer {
  id: string;
  name: string;
  position: string;
  nflTeam: string;
  headshot: string | null;
  ros: number;
  vor: number;
  role: string;
}

export interface TradeNewsSide {
  teamId: string;
  teamName: string;
  letter: string;
  score: number;
  receives: TradeNewsPlayer[];
  gives: TradeNewsPlayer[];
  valueIn: number;
  valueOut: number;
  deltaPerWeek: number;
  warning: string;
  note: string;
}

export interface TradeNewsStory {
  id: string;
  tradeId: string | null;
  headline: string;
  summary: string;
  verdict: string;
  favors: string | null;
  createdAt: string;
  sides: TradeNewsSide[];
  week: number;
}

const round1 = (n: number) => Math.round(n * 10) / 10;

/**
 * Letter grade for one side, calibrated like the major public graders
 * (KeepTradeCut, FantasyCalc, Sleeper/ESPN trade analyzers): most real trades
 * land in the B/C range and only genuinely lopsided deals reach A+/F.
 *
 * Composite of two signals with diminishing returns (tanh), so huge gaps
 * don't all collapse into the extremes:
 *  - Value (65%): net value received relative to the bigger package.
 *    ~10% gap ≈ half a letter, ~25% gap ≈ a full letter tier, ~45%+ ≈ A/D.
 *  - Lineup fit (35%): change in projected weekly starter points, so a team
 *    that pays a premium but upgrades its lineup isn't graded like a loser.
 */
export function letterFor(
  valueIn: number,
  valueOut: number,
  deltaPerWeek: number,
): { letter: string; score: number } {
  const max = Math.max(valueIn, valueOut, 1);
  const rel = (valueIn - valueOut) / max;
  const value = Math.tanh(rel / 0.65);
  const fit = Math.tanh((deltaPerWeek || 0) / 8);
  const z = value * 0.65 + fit * 0.35;
  const table: [number, string][] = [
    [0.5, "A+"],
    [0.36, "A"],
    [0.24, "A-"],
    [0.13, "B+"],
    [0.05, "B"],
    [-0.05, "B-"],
    [-0.13, "C+"],
    [-0.24, "C"],
    [-0.36, "C-"],
    [-0.5, "D"],
  ];
  const letter = table.find(([cut]) => z >= cut)?.[1] ?? "F";
  return { letter, score: Math.round(z * 1000) / 1000 };
}

function toNews(p: TradePlayerValue): TradeNewsPlayer {
  return {
    id: p.id,
    name: p.name,
    position: p.position,
    nflTeam: p.nflTeam,
    headshot: p.headshot,
    ros: p.ros,
    vor: p.vor,
    role: p.role,
  };
}

const list = (players: TradeNewsPlayer[]) =>
  players.length === 0
    ? "nothing"
    : players.length === 1
      ? players[0]!.name
      : `${players.slice(0, -1).map((p) => p.name).join(", ")} and ${players.at(-1)!.name}`;

const best = (players: TradeNewsPlayer[]) => [...players].sort((a, b) => b.vor - a.vor)[0] ?? null;

function sideNote(side: TradeNewsSide): string {
  const headliner = best(side.receives);
  const sent = best(side.gives);
  const bits: string[] = [];
  if (headliner) {
    bits.push(
      `${side.teamName} lands ${headliner.name} (${headliner.position}${headliner.nflTeam ? ` · ${headliner.nflTeam}` : ""}), carrying a ${tradeValueGrade(headliner.vor)} Value Grade for the rest of the way.`,
    );
  }
  if (sent) bits.push(`They give up ${list(side.gives)}.`);
  if (side.deltaPerWeek !== 0) {
    bits.push(
      side.deltaPerWeek > 0
        ? `Their projected starting lineup gets about ${Math.abs(side.deltaPerWeek)} points per week better.`
        : `Their projected starting lineup takes a hit of roughly ${Math.abs(side.deltaPerWeek)} points per week.`,
    );
  }
  if (side.warning) bits.push(side.warning);
  return bits.join(" ");
}

function buildStory(grade: TradeGrade) {
  const aReceives = grade.b.players.map(toNews);
  const aGives = grade.a.players.map(toNews);
  const bReceives = aGives;
  const bGives = aReceives;

  const aGrade = letterFor(grade.b.blended, grade.a.blended, grade.impact.a.deltaPerWeek);
  const bGrade = letterFor(grade.a.blended, grade.b.blended, grade.impact.b.deltaPerWeek);

  const sides: TradeNewsSide[] = [
    {
      teamId: grade.a.teamId,
      teamName: grade.a.teamName,
      letter: aGrade.letter,
      score: aGrade.score,
      receives: aReceives,
      gives: aGives,
      valueIn: grade.b.blended,
      valueOut: grade.a.blended,
      deltaPerWeek: round1(grade.impact.a.deltaPerWeek),
      warning: grade.impact.a.warning,
      note: "",
    },
    {
      teamId: grade.b.teamId,
      teamName: grade.b.teamName,
      letter: bGrade.letter,
      score: bGrade.score,
      receives: bReceives,
      gives: bGives,
      valueIn: grade.a.blended,
      valueOut: grade.b.blended,
      deltaPerWeek: round1(grade.impact.b.deltaPerWeek),
      warning: grade.impact.b.warning,
      note: "",
    },
  ];
  sides[0]!.note = grade.analysis.a || sideNote(sides[0]!);
  sides[1]!.note = grade.analysis.b || sideNote(sides[1]!);

  const star = best([...aReceives, ...bReceives]);
  const winner = grade.favors === "a" ? sides[0]! : grade.favors === "b" ? sides[1]! : null;

  const headline = star
    ? `${star.name} on the move: ${sides[0]!.teamName} and ${sides[1]!.teamName} swing a ${grade.verdict.toLowerCase()} deal`
    : `${sides[0]!.teamName} and ${sides[1]!.teamName} make a trade`;

  const verdictLine = grade.verdict === "Fair"
    ? "There is no cheap winner here; the better result will come from how each roster uses the pieces."
    : `${winner?.teamName ?? "Neither side"} gets the stronger end today, and the gap is ${grade.verdict.toLowerCase()}.`;

  const summary = [
    `Week ${grade.week}: ${sides[0]!.teamName} sends ${list(aGives)} to ${sides[1]!.teamName} for ${list(bGives)}.`,
    verdictLine,
    sides[0]!.note,
    sides[1]!.note,
    grade.hasMarket
      ? "The grade weighs this league's lineup impact, rest-of-season outlook and rankings against the broader market."
      : "The grade weighs this league's lineup impact, rest-of-season outlook and rankings.",
  ]
    .filter(Boolean)
    .join(" ");

  return { headline, summary, sides, verdict: grade.verdict, favors: grade.favors, week: grade.week };
}

/**
 * Grade a trade and publish the story. Call this BEFORE the players actually
 * change hands so the engine still sees the pre-trade rosters.
 */
export async function publishTradeNews(opts: {
  leagueId: string;
  tradeId: string;
  teamAId: string;
  teamBId: string;
  sendA: string[];
  sendB: string[];
  /** Dynasty rookie picks each side sends, so a star-for-picks deal is graded on both halves. */
  picksA?: string[];
  picksB?: string[];
  /** Back-filled trade: no league news post, dated when it happened. */
  quiet?: boolean;
  at?: string;
}) {
  try {
    const grade = await computeTradeGrade({
      leagueId: opts.leagueId,
      teamAId: opts.teamAId,
      teamBId: opts.teamBId,
      sendA: opts.sendA,
      sendB: opts.sendB,
      ...(opts.picksA?.length ? { picksA: opts.picksA } : {}),
      ...(opts.picksB?.length ? { picksB: opts.picksB } : {}),
    });
    const story = buildStory(grade);
    const db = await admin();
    await db.from("trade_news").insert({
      league_id: opts.leagueId,
      trade_id: opts.tradeId,
      headline: story.headline,
      summary: opts.quiet ? `Added after the fact, so this grade uses player values from the day it was added. How trades aged has the grade from the week it happened. ${story.summary}` : story.summary,
      verdict: story.verdict,
      favors: story.favors,
      payload: { sides: story.sides, week: story.week, ...(opts.quiet ? { imported: true } : {}) } as unknown as never,
      ...(opts.at ? { created_at: opts.at } : {}),
    });
    if (opts.quiet) return story;
    await db.from("news_posts").insert({
      league_id: opts.leagueId,
      title: `Trade Alert — ${story.sides[0]!.teamName} (${story.sides[0]!.letter}) ↔ ${story.sides[1]!.teamName} (${story.sides[1]!.letter})`,
      body: story.summary,
      pinned: false,
    });
    return story;
  } catch {
    /* A story is never worth blocking a real trade over. */
    return null;
  }
}

/**
 * Re-grade already-published trade stories with the current engine. Keeps
 * each story's row, date and placement; only grades and text change.
 */
export async function regradeTradeNews(leagueId: string) {
  const db = await admin();
  const { data: rows } = await db.from("trade_news").select("id, payload").eq("league_id", leagueId);
  const results: { id: string; ok: boolean; letters?: string; error?: string }[] = [];
  for (const row of rows ?? []) {
    try {
      const sides = ((row.payload as any)?.sides ?? []) as { teamId: string; gives: { id: string }[] }[];
      if (sides.length !== 2) throw new Error("bad payload");
      const grade = await computeTradeGrade({
        leagueId,
        teamAId: sides[0]!.teamId,
        teamBId: sides[1]!.teamId,
        sendA: sides[0]!.gives.map((p) => p.id),
        sendB: sides[1]!.gives.map((p) => p.id),
        restoreSenders: true,
      });
      const story = buildStory(grade);
      await db
        .from("trade_news")
        .update({
          headline: story.headline,
          summary: story.summary,
          verdict: story.verdict,
          favors: story.favors,
          payload: { ...(row.payload as any), sides: story.sides } as unknown as never,
        })
        .eq("id", row.id);
      results.push({ id: row.id, ok: true, letters: story.sides.map((s) => `${s.teamName} ${s.letter}`).join(" / ") });
    } catch (err) {
      results.push({ id: row.id, ok: false, error: err instanceof Error ? err.message : String(err) });
    }
  }
  return results;
}

export type TradeNewsMode = "promoted" | "archive" | "all";

export async function listTradeNews(leagueId: string, limit = 3, mode: TradeNewsMode = "all"): Promise<TradeNewsStory[]> {
  const db = await admin();
  let query = db
    .from("trade_news")
    .select("id, trade_id, headline, summary, verdict, favors, payload, created_at")
    .eq("league_id", leagueId);

  const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  if (mode === "promoted") query = query.gte("created_at", cutoff);
  if (mode === "archive") query = query.lt("created_at", cutoff);

  const { data } = await query.order("created_at", { ascending: false }).limit(limit);

  return (data ?? []).map((row) => {
    const payload = (row.payload ?? {}) as { sides?: TradeNewsSide[]; week?: number };
    return {
      id: row.id,
      tradeId: row.trade_id ?? null,
      headline: row.headline,
      summary: row.summary,
      verdict: row.verdict,
      favors: row.favors,
      createdAt: row.created_at,
      sides: payload.sides ?? [],
      week: payload.week ?? 0,
    } as TradeNewsStory;
  });
}
