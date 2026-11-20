/**
 * 1v1 ladder I/O (table games_ladder, 0269) and the shared winner payout.
 * Rules are pure in games/ladder.ts. Everything here is best effort: before the
 * migration runs (or if a write fails) matches still finish, they just don't rate.
 */
import { LADDER_START, freshRow, rate, rollSeason, seasonDaysLeft, seasonKey, seasonLabel, tierProgress, winPays, type LadderRow } from "./games/ladder";

/* eslint-disable @typescript-eslint/no-explicit-any */

export interface LadderView {
  rating: number;
  played: number;
  wins: number;
  peak: number;
  seasonPlayed: number;
  season: string;
  seasonName: string;
  daysLeft: number;
  tier: string;
  tierLabel: string;
  nextLabel: string | null;
  toNext: number;
  pct: number;
}

function toRow(r: any): LadderRow {
  return { season: String(r.season), rating: Number(r.rating), played: Number(r.played), wins: Number(r.wins), peak: Number(r.peak), season_played: Number(r.season_played) };
}

export function ladderView(row: LadderRow): LadderView {
  const p = tierProgress(row.rating);
  return {
    rating: row.rating,
    played: row.played,
    wins: row.wins,
    peak: row.peak,
    seasonPlayed: row.season_played,
    season: row.season,
    seasonName: seasonLabel(row.season),
    daysLeft: seasonDaysLeft(),
    tier: p.tier.key,
    tierLabel: p.tier.label,
    nextLabel: p.next?.label ?? null,
    toNext: p.toNext,
    pct: p.pct,
  };
}

/** A player's row in the current season, paying out a season that just closed. Never throws. */
async function current(db: any, userId: string, season: string): Promise<LadderRow> {
  const { data, error } = await db.from("games_ladder").select("*").eq("user_id", userId).maybeSingle();
  if (error) throw new Error(error.message);
  const rolled = rollSeason(data ? toRow(data) : null, season);
  if (rolled.closed) {
    await db.from("games_ladder").upsert({ user_id: userId, ...rolled.row, updated_at: new Date().toISOString() });
    if (rolled.closed.pay > 0) {
      const { awardOnce } = await import("./points.server");
      const { GAMES_REF } = await import("./games/rewards");
      const paid = await awardOnce(db, userId, rolled.closed.pay, "games_ladder", GAMES_REF.ladder, rolled.closed.season, false).catch(() => 0);
      if (paid > 0) {
        const { notify } = await import("./notify.server");
        await notify([userId], "games", { title: "Ladder season paid", body: `You finished ${seasonLabel(rolled.closed.season)} in ${rolled.closed.tier.charAt(0).toUpperCase()}${rolled.closed.tier.slice(1)}: +${paid} BB Points.`, path: "/games/play" }).catch(() => undefined);
      }
    }
  }
  return rolled.row;
}

export async function ladderOf(db: any, userId: string): Promise<LadderView> {
  const season = seasonKey();
  try {
    return ladderView(await current(db, userId, season));
  } catch {
    return ladderView(freshRow(season));
  }
}

/** Tier labels for a set of players (people with no row yet are at the start rating). */
export async function ladderTiers(db: any, ids: string[]): Promise<Map<string, { rating: number; tier: string; tierLabel: string }>> {
  const out = new Map<string, { rating: number; tier: string; tierLabel: string }>();
  const season = seasonKey();
  try {
    const { data } = ids.length ? await db.from("games_ladder").select("*").in("user_id", ids.slice(0, 200)) : { data: [] };
    for (const r of (data ?? []) as any[]) {
      const row = rollSeason(toRow(r), season).row;
      const p = tierProgress(row.rating);
      out.set(String(r.user_id), { rating: row.rating, tier: p.tier.key, tierLabel: p.tier.label });
    }
  } catch {
    /* table not there yet */
  }
  for (const id of ids) if (!out.has(id)) { const p = tierProgress(LADDER_START); out.set(id, { rating: LADDER_START, tier: p.tier.key, tierLabel: p.tier.label }); }
  return out;
}

export interface LadderChange { before: number; after: number; delta: number; tierLabel: string; tierUp: boolean }

/**
 * Rate one finished ranked 1v1. `score` is A's result (1 win, 0.5 tie, 0 loss);
 * weight 0.5 for a ghost match. Call it only from the code path that won the
 * "finish this match" write, so a match is never rated twice.
 */
export async function applyLadder(db: any, aId: string, bId: string, score: 0 | 0.5 | 1, weight = 1): Promise<Record<string, LadderChange> | null> {
  if (!aId || !bId || aId === bId) return null;
  try {
    const season = seasonKey();
    const [a, b] = await Promise.all([current(db, aId, season), current(db, bId, season)]);
    const r = rate({ rating: a.rating, played: a.played }, { rating: b.rating, played: b.played }, score, weight);
    const next = (row: LadderRow, rating: number, won: boolean): LadderRow => ({ ...row, rating, played: row.played + 1, wins: row.wins + (won ? 1 : 0), peak: Math.max(row.peak, rating), season_played: row.season_played + 1 });
    const na = next(a, r.a, score === 1);
    const nb = next(b, r.b, score === 0);
    const now = new Date().toISOString();
    const { error } = await db.from("games_ladder").upsert([{ user_id: aId, ...na, updated_at: now }, { user_id: bId, ...nb, updated_at: now }]);
    if (error) return null;
    const change = (before: LadderRow, after: LadderRow): LadderChange => {
      const t0 = tierProgress(before.rating).tier;
      const t1 = tierProgress(after.rating).tier;
      return { before: before.rating, after: after.rating, delta: after.rating - before.rating, tierLabel: t1.label, tierUp: t1.min > t0.min };
    };
    return { [aId]: change(a, na), [bId]: change(b, nb) };
  } catch {
    return null;
  }
}

/**
 * Pay a 1v1 win: the first DUEL_PAID_PER_DAY wins a day, at most
 * DUEL_PAID_PER_RIVAL of them against the same person. ref_id is
 * `${day}:${rival}:${matchRef}` so both limits read from the ledger.
 */
export async function payWin(db: any, winner: string, rival: string | null, matchRef: string): Promise<number> {
  try {
    const gs = await import("./games.server");
    const { GAMES_EARN, GAMES_REF, DUEL_PAID_PER_DAY, DUEL_PAID_PER_RIVAL } = await import("./games/rewards");
    const day = gs.easternToday();
    const { data } = await db.from("predict_ledger").select("ref_id").eq("user_id", winner).eq("ref_type", GAMES_REF.duel).like("ref_id", `${day}:%`).limit(50);
    const refs = ((data ?? []) as any[]).map((r) => String(r.ref_id));
    const vsRival = rival ? refs.filter((r) => r.startsWith(`${day}:${rival}:`)).length : 0;
    if (!winPays(refs.length, vsRival, DUEL_PAID_PER_DAY, DUEL_PAID_PER_RIVAL)) return 0;
    const { awardOnce } = await import("./points.server");
    return await awardOnce(db, winner, GAMES_EARN.duel, "games_duel", GAMES_REF.duel, `${day}:${rival ?? "open"}:${matchRef}`);
  } catch {
    return 0;
  }
}
