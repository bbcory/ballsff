/**
 * "Your year on BB Sports": the cross-app part of Season Wrapped. Points,
 * BB Level, packs and the best pull, games you went to, Live Picks, brackets
 * and fantasy titles for one calendar year. Read-only over existing tables.
 */
import { pagedQuery } from "@/lib/paged-read";
import { summarizePacks, summarizePoints } from "./my-week";

/* eslint-disable @typescript-eslint/no-explicit-any */

export interface BbYear {
  year: number;
  points: { earned: number; spent: number; top: { label: string; amount: number }[] };
  level: { level: number; tier: string } | null;
  cards: { packs: number; cards: number; newCards: number; best: { name: string; finish: string; label: string } | null };
  stubs: { games: number; sports: number; teams: number; wins: number | null; firstGame: string | null };
  livePicks: { made: number; won: number; lost: number };
  brackets: { entries: number; bestRank: number | null; bestEvent: string | null };
  fantasy: { seasons: number; titles: number; wins: number; losses: number; bestFinish: string | null };
  activeDays: number;
}

/** Which year the recap covers: December shows this year, January shows last year. */
export function recapYear(now = new Date()) {
  const m = now.getUTCMonth();
  return m === 0 ? now.getUTCFullYear() - 1 : now.getUTCFullYear();
}

/** The public window for the recap: December 1 through January 31. */
export function recapOpen(now = new Date()) {
  const m = now.getUTCMonth();
  return m === 11 || m === 0;
}

async function pageAll(build: (from: number, to: number) => any, max = 20000) {
  const out: any[] = [];
  for (let from = 0; from < max; from += 1000) {
    const { data, error } = await build(from, from + 999);
    if (error || !data?.length) break;
    out.push(...data);
    if (data.length < 1000) break;
  }
  return out;
}

export async function getBbYear(userId: string, year: number): Promise<BbYear> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const db = supabaseAdmin as any;
  const from = `${year}-01-01T05:00:00Z`, to = `${year + 1}-01-01T05:00:00Z`;
  const [ledger, opens, stubsR, picks, lvl, teams] = await Promise.all([
    pageAll((a, b) => db.from("predict_ledger").select("amount, ref_type, created_at").eq("user_id", userId).gte("created_at", from).lt("created_at", to).order("created_at").range(a, b)),
    pageAll((a, b) => db.from("pack_opens").select("results").eq("user_id", userId).gte("created_at", from).lt("created_at", to).range(a, b), 5000),
    pagedQuery(db.from("attendance").select("sport, home_team, away_team, home_score, away_score, side, game_date, status").eq("user_id", userId).gte("game_date", `${year}-01-01`).lte("game_date", `${year}-12-31`).order("game_date"), 2000),
    pageAll((a, b) => db.from("live_picks").select("status").eq("user_id", userId).gte("created_at", from).lt("created_at", to).range(a, b), 10000),
    import("./points.server").then((p) => p.levelInfoFor(db, userId)).catch(() => null),
    db.from("teams_v2").select("id, league_id").eq("owner_user_id", userId),
  ]);

  const pts = summarizePoints(ledger as { amount: number; ref_type: string }[]);
  const days = new Set((ledger as { created_at: string }[]).map((r) => r.created_at.slice(0, 10)));

  const packs = summarizePacks(opens as { results: unknown }[]);
  let best: BbYear["cards"]["best"] = null;
  if (packs.best?.print_id) {
    const { data: print } = await db.from("set_prints").select("athlete_name").eq("id", packs.best.print_id).maybeSingle();
    const { FINISH_LABEL } = await import("./packs");
    const f = String(packs.best.finish ?? "base");
    best = { name: String(print?.athlete_name ?? "A card"), finish: f, label: (FINISH_LABEL as Record<string, string>)[f] ?? f };
  }

  const stubs = ((stubsR.data ?? []) as any[]);
  const sports = new Set(stubs.map((s) => s.sport));
  const seenTeams = new Set(stubs.flatMap((s) => [s.home_team, s.away_team]).filter(Boolean));
  const decided = stubs.filter((s) => s.status === "post" && s.side && s.side !== "neutral" && s.home_score != null && s.away_score != null);
  const wins = decided.length ? decided.filter((s) => (s.side === "home" ? s.home_score > s.away_score : s.away_score > s.home_score)).length : null;

  const lp = picks as { status: string }[];

  // Brackets (table exists once the bracket build is applied).
  let brackets: BbYear["brackets"] = { entries: 0, bestRank: null, bestEvent: null };
  try {
    const { data: be } = await db.from("bracket_entries").select("rank, event_id, bracket_events(name, season)").eq("user_id", userId).limit(200);
    const rows = ((be ?? []) as any[]).filter((r) => Number(r.bracket_events?.season ?? 0) === year);
    const ranked = rows.filter((r) => r.rank).sort((a, b) => a.rank - b.rank);
    brackets = { entries: rows.length, bestRank: ranked[0]?.rank ?? null, bestEvent: ranked[0]?.bracket_events?.name ?? null };
  } catch { /* not applied yet */ }

  // Fantasy: frozen seasons that finished this year.
  const myTeams = new Map(((teams.data ?? []) as any[]).map((t) => [t.league_id as string, t.id as string]));
  let fantasy: BbYear["fantasy"] = { seasons: 0, titles: 0, wins: 0, losses: 0, bestFinish: null };
  if (myTeams.size) {
    const { data: seasons } = await db.from("league_seasons").select("league_id, champion_team_id, team_wraps, finalized_at").in("league_id", [...myTeams.keys()]).gte("finalized_at", from).lt("finalized_at", `${year + 1}-02-15T00:00:00Z`);
    let bestRank = 99;
    for (const s of (seasons ?? []) as any[]) {
      const tid = myTeams.get(s.league_id);
      const w = tid ? s.team_wraps?.[tid] : null;
      if (!w) continue;
      fantasy.seasons++;
      if (s.champion_team_id === tid) fantasy.titles++;
      fantasy.wins += Number(w.record?.w ?? 0);
      fantasy.losses += Number(w.record?.l ?? 0);
      const rank = w.outcome?.status === "champion" ? 0 : w.outcome?.status === "runner-up" ? 1 : Number(w.rank ?? 99) + 1;
      if (rank < bestRank) { bestRank = rank; fantasy.bestFinish = w.outcome?.status === "champion" ? `Champion · ${w.leagueName}` : w.outcome?.status === "runner-up" ? `Runner-up · ${w.leagueName}` : `${w.outcome?.label ?? ""} · ${w.leagueName}`; }
    }
  }

  return {
    year,
    points: { earned: pts.earned, spent: pts.spent, top: pts.buckets.slice(0, 3).map((b) => ({ label: b.label, amount: b.amount })) },
    level: lvl ? { level: lvl.level, tier: lvl.tier } : null,
    cards: { packs: packs.packs, cards: packs.cards, newCards: packs.newCards, best },
    stubs: { games: stubs.length, sports: sports.size, teams: seenTeams.size, wins, firstGame: stubs[0] ? `${stubs[0].away_team} at ${stubs[0].home_team}` : null },
    livePicks: { made: lp.length, won: lp.filter((p) => p.status === "won").length, lost: lp.filter((p) => p.status === "lost").length },
    brackets,
    fantasy,
    activeDays: days.size,
  };
}
