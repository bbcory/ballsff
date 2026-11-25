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
  /** Draft picks this side gets (label + value on the same scale as players' `vor`). */
  receivesPicks?: TradeNewsPick[];
  /** Dynasty leagues: "Builds for later", "Wins now, pays later", ... */
  dynastyLabel?: string;
}

export interface TradeNewsPick {
  id: string;
  label: string;
  vor: number;
}

/** Bumped when the grade formula changes, so old stories re-grade once. */
export const TRADE_NEWS_VERSION = 2;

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
  /** Dynasty leagues: this side's share (0–100) of the deal's long-term value, picks included. */
  dynastyShare?: number | null,
): { letter: string; score: number } {
  const max = Math.max(valueIn, valueOut, 1);
  const rel = (valueIn - valueOut) / max;
  const value = Math.tanh(rel / 0.65);
  const fit = Math.tanh((deltaPerWeek || 0) / 8);
  // Redraft: value 65% + this season's lineup 35%. Dynasty: the long view leads (a 1st-round
  // pick for a player is judged on what it's worth over years, not this week's lineup):
  // dynasty value 50%, this season's value 30%, lineup 20%.
  const z = dynastyShare != null && Number.isFinite(dynastyShare)
    ? Math.tanh(((dynastyShare - 50) / 50) / 0.45) * 0.5 + value * 0.3 + fit * 0.2
    : value * 0.65 + fit * 0.35;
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

/** Players and picks in one readable list. */
function listAll(players: TradeNewsPlayer[], picks: string[]) {
  const names = [...players.map((p) => p.name), ...picks];
  return names.length === 0 ? "nothing" : names.length === 1 ? names[0]! : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}

/** Labels and grade-scale values for the picks in a deal (same values the grade used). */
async function pickDetails(leagueId: string, ids: string[]): Promise<TradeNewsPick[]> {
  if (!ids.length) return [];
  const db = await admin();
  const real = ids.filter((id) => !id.startsWith("su:"));
  const [{ data: rows }, board] = await Promise.all([
    real.length ? db.from("dynasty_pick_assets").select("id, season, round, slot, original_team_id").in("id", real) : Promise.resolve({ data: [] as never[] }),
    import("./admin-trade-lab.server").then((m) => m.cachedValueBoard(leagueId)).catch(() => null),
  ]);
  const value = new Map((board?.assets ?? []).filter((a) => a.kind === "pick").map((a) => [a.id.replace(/^pick:/, ""), a.value]));
  const info = new Map((rows ?? []).map((r: { id: string; season: number; round: number; slot: number | null }) => [r.id, r]));
  const sp = await import("./startup-picks");
  return ids.map((id) => {
    const r = info.get(id);
    const su = sp.isStartupPick(id) ? sp.parseStartupPick(id) : null;
    const label = r ? `${r.season} ${r.slot ? `${r.round}.${String(r.slot).padStart(2, "0")}` : `Round ${r.round}`} pick` : su ? `Startup Rd ${su.round} pick` : "Draft pick";
    return { id, label, vor: Math.round((value.get(id) ?? 0) * 10) / 10 };
  });
}

/** Players and picks each side sent, from the trade itself (a story's payload may predate picks). */
async function tradeAssets(tradeId: string, teamA: string) {
  const db = await admin();
  const { data } = await db.from("league_trade_items").select("player_id, player_key, pick_id, pick_key, from_team_id").eq("trade_id", tradeId);
  const out = { sendA: [] as string[], sendB: [] as string[], picksA: [] as string[], picksB: [] as string[] };
  for (const i of data ?? []) {
    const a = i.from_team_id === teamA;
    const pl = i.player_key ?? i.player_id, pk = i.pick_key ?? i.pick_id;
    if (pl) (a ? out.sendA : out.sendB).push(String(pl));
    if (pk) (a ? out.picksA : out.picksB).push(String(pk));
  }
  return out;
}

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

function buildStory(grade: TradeGrade, picks: { a: TradeNewsPick[]; b: TradeNewsPick[] } = { a: [], b: [] }) {
  const aReceives = grade.b.players.map(toNews);
  const aGives = grade.a.players.map(toNews);
  const bReceives = aGives;
  const bGives = aReceives;

  const dyn = grade.dynasty ?? null;
  const aGrade = letterFor(grade.b.blended, grade.a.blended, grade.impact.a.deltaPerWeek, dyn?.a.share ?? null);
  const bGrade = letterFor(grade.a.blended, grade.b.blended, grade.impact.b.deltaPerWeek, dyn?.b.share ?? null);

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
      // A gets what B sends.
      receivesPicks: picks.b,
      ...(dyn ? { dynastyLabel: dyn.a.label } : {}),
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
      receivesPicks: picks.a,
      ...(dyn ? { dynastyLabel: dyn.b.label } : {}),
      note: "",
    },
  ];
  sides[0]!.note = grade.analysis.a || sideNote(sides[0]!);
  sides[1]!.note = grade.analysis.b || sideNote(sides[1]!);

  const pickNames = (ps: TradeNewsPick[]) => ps.map((k) => k.label);
  const star = best([...aReceives, ...bReceives]);
  const winner = grade.favors === "a" ? sides[0]! : grade.favors === "b" ? sides[1]! : null;

  const headline = star
    ? `${star.name} on the move: ${sides[0]!.teamName} and ${sides[1]!.teamName} swing a ${grade.verdict.toLowerCase()} deal`
    : `${sides[0]!.teamName} and ${sides[1]!.teamName} make a trade`;

  const verdictLine = grade.verdict === "Fair"
    ? "There is no cheap winner here; the better result will come from how each roster uses the pieces."
    : `${winner?.teamName ?? "Neither side"} gets the stronger end today, and the gap is ${grade.verdict.toLowerCase()}.`;

  const summary = [
    `Week ${grade.week}: ${sides[0]!.teamName} sends ${listAll(aGives, pickNames(picks.a))} to ${sides[1]!.teamName} for ${listAll(bGives, pickNames(picks.b))}.`,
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
    const story = buildStory(grade, { a: await pickDetails(opts.leagueId, opts.picksA ?? []), b: await pickDetails(opts.leagueId, opts.picksB ?? []) });
    const db = await admin();
    await db.from("trade_news").insert({
      league_id: opts.leagueId,
      trade_id: opts.tradeId,
      headline: story.headline,
      summary: opts.quiet ? `Added after the fact, so this grade uses player values from the day it was added. How trades aged has the grade from the week it happened. ${story.summary}` : story.summary,
      verdict: story.verdict,
      favors: story.favors,
      payload: { sides: story.sides, week: story.week, version: TRADE_NEWS_VERSION, ...(opts.quiet ? { imported: true } : {}) } as unknown as never,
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
export async function regradeTradeNews(leagueId: string, onlyIds?: string[]) {
  const db = await admin();
  let q = db.from("trade_news").select("id, trade_id, payload").eq("league_id", leagueId);
  if (onlyIds?.length) q = q.in("id", onlyIds);
  const { data: rows } = await q;
  const results: { id: string; ok: boolean; letters?: string; error?: string }[] = [];
  for (const row of rows ?? []) {
    try {
      const sides = ((row.payload as any)?.sides ?? []) as { teamId: string; gives: { id: string }[] }[];
      if (sides.length !== 2) throw new Error("bad payload");
      // The trade's own items include its picks (older stories never stored them).
      const fromTrade = row.trade_id ? await tradeAssets(row.trade_id, sides[0]!.teamId).catch(() => null) : null;
      const assets = fromTrade && (fromTrade.sendA.length + fromTrade.sendB.length + fromTrade.picksA.length + fromTrade.picksB.length) > 0
        ? fromTrade
        : { sendA: sides[0]!.gives.map((p) => p.id), sendB: sides[1]!.gives.map((p) => p.id), picksA: [], picksB: [] };
      const grade = await computeTradeGrade({
        leagueId,
        teamAId: sides[0]!.teamId,
        teamBId: sides[1]!.teamId,
        sendA: assets.sendA,
        sendB: assets.sendB,
        ...(assets.picksA.length ? { picksA: assets.picksA } : {}),
        ...(assets.picksB.length ? { picksB: assets.picksB } : {}),
        restoreSenders: true,
      });
      const story = buildStory(grade, { a: await pickDetails(leagueId, assets.picksA), b: await pickDetails(leagueId, assets.picksB) });
      await db
        .from("trade_news")
        .update({
          headline: story.headline,
          summary: story.summary,
          verdict: story.verdict,
          favors: story.favors,
          payload: { ...(row.payload as any), sides: story.sides, version: TRADE_NEWS_VERSION } as unknown as never,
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
  const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const read = () => {
    let query = db
      .from("trade_news")
      .select("id, trade_id, headline, summary, verdict, favors, payload, created_at")
      .eq("league_id", leagueId);
    if (mode === "promoted") query = query.gte("created_at", cutoff);
    if (mode === "archive") query = query.lt("created_at", cutoff);
    return query.order("created_at", { ascending: false }).limit(limit);
  };

  let { data } = await read();
  // Stories graded before picks counted (or the dynasty blend) are re-graded right here,
  // before they're shown, so nobody sees the old grade again. Only the rows on screen;
  // each re-grade marks its row current so this runs once per story. A row that fails
  // to re-grade is marked too (with the reason) so it can't slow every load.
  const stale = (data ?? []).filter((r) => Number((r.payload as { version?: number } | null)?.version ?? 1) < TRADE_NEWS_VERSION);
  if (stale.length) {
    const results = await regradeTradeNews(leagueId, stale.map((r) => r.id)).catch(() => []);
    const db2 = await admin();
    for (const r of results) {
      if (r.ok) continue;
      const row = stale.find((x) => x.id === r.id);
      await db2.from("trade_news").update({ payload: { ...((row?.payload as object) ?? {}), version: TRADE_NEWS_VERSION, regradeError: r.error ?? "unknown" } as never }).eq("id", r.id);
    }
    ({ data } = await read());
  }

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
