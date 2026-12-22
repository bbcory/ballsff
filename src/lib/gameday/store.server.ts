/** The real store behind Gameday (core.server.ts): the gameday_* tables, through the service connection. */
import type { GamedayStore, MatchRow, RankRow, ResultRow, SeasonRow } from "./core.server";

/* eslint-disable @typescript-eslint/no-explicit-any */

/** The tables aren't there yet (the migration hasn't been applied). */
export const missingTable = (e: any) => !!e && (e.code === "42P01" || e.code === "PGRST205" || /does not exist|schema cache|could not find the table/i.test(String(e.message ?? "")));
export const NOT_SET_UP = "Online isn't set up yet. Publish in Lovable so the new database tables are added, then try again.";

function check<T>(r: { data: T; error: any }): T {
  if (!r.error) return r.data;
  if (missingTable(r.error)) throw new Error(NOT_SET_UP);
  throw new Error("Couldn't reach the server. Try again.");
}
const matchOf = (r: any): MatchRow => ({ ...r, seed: Number(r.seed), settings: r.settings ?? {} });

export async function gamedayStore(): Promise<{ db: any; gs: typeof import("@/lib/games.server"); store: GamedayStore }> {
  const gs = await import("@/lib/games.server");
  const db = (await gs.gamesAdmin()) as any;
  const M = () => db.from("gameday_matches");
  const R = () => db.from("gameday_ranks");
  const one = (rows: any[] | null) => (rows?.[0] ? matchOf(rows[0]) : null);
  const now = () => new Date().toISOString();
  const store: GamedayStore = {
    match: async (id) => one(check(await M().select("*").eq("id", id).limit(1))),
    byCode: async (code) => one(check(await M().select("*").eq("code", code).limit(1))),
    mine: async (u) => one(check(await M().select("*").or(`host.eq.${u},guest.eq.${u}`).in("status", ["lobby", "active"]).order("created_at", { ascending: false }).limit(1))),
    waiting: async (sport, mode, since) => (check(await M().select("*").eq("sport", sport).eq("mode", mode).eq("status", "lobby").is("guest", null).gte("updated_at", since).order("created_at", { ascending: true }).limit(40)) as any[]).map(matchOf),
    add: async (row) => {
      const r = await M().insert(row).select("*");
      if (r.error && String(r.error.code) === "23505") return null;
      return one(check(r));
    },
    change: async (id, status, patch, free) => {
      let q = M().update({ ...patch, updated_at: now() }).eq("id", id).eq("status", status);
      if (free) q = q.is("guest", null);
      return one(check(await q.select("*")));
    },
    closeLobbies: async (u) => void check(await M().update({ status: "expired", updated_at: now() }).eq("host", u).eq("status", "lobby")),
    recent: async (u, n) => (check(await M().select("*").or(`host.eq.${u},guest.eq.${u}`).eq("status", "done").order("updated_at", { ascending: false }).limit(n)) as any[]).map(matchOf),
    metSince: async (a, b, since) => {
      const r = await M().select("id", { count: "exact", head: true }).eq("mode", "ranked").eq("status", "done").gte("created_at", since).or(`and(host.eq.${a},guest.eq.${b}),and(host.eq.${b},guest.eq.${a})`);
      return Number(r.count ?? 0);
    },

    rank: async (u, sport, season) => ((check(await R().select("*").eq("user_id", u).eq("sport", sport).eq("season", season).limit(1)) as any[])[0] as RankRow | undefined) ?? null,
    lastRank: async (u, sport, before) => ((check(await R().select("*").eq("user_id", u).eq("sport", sport).lt("season", before).order("season", { ascending: false }).limit(1)) as any[])[0] as RankRow | undefined) ?? null,
    saveRank: async (row) => {
      const { user_id, sport, season, rating, peak, games, need, placed, wins, losses, draws, streak } = row;
      check(await R().upsert({ user_id, sport, season, rating, peak, games, need, placed, wins, losses, draws, streak, updated_at: now() }, { onConflict: "user_id,sport,season" }));
    },
    board: async (sport, season, from, n, min = 0) => check(await R().select("*").eq("sport", sport).eq("season", season).eq("placed", true).gte("games", min).order("rating", { ascending: false }).order("wins", { ascending: false }).order("user_id", { ascending: true }).range(from, from + n - 1)) as RankRow[],
    above: async (sport, season, rating) => Number((await R().select("user_id", { count: "exact", head: true }).eq("sport", sport).eq("season", season).eq("placed", true).gt("rating", rating)).count ?? 0),
    count: async (sport, season) => {
      const r = await R().select("user_id", { count: "exact", head: true }).eq("sport", sport).eq("season", season).eq("placed", true);
      return Number(r.count ?? 0);
    },

    season: async (sport, season) => ((check(await db.from("gameday_seasons").select("*").eq("sport", sport).eq("season", season).limit(1)) as any[])[0] as SeasonRow | undefined) ?? null,
    claimSeason: async (row) => !(await db.from("gameday_seasons").insert(row)).error,
    saveSeason: async (row) => void check(await db.from("gameday_seasons").update({ champion: row.champion, players: row.players, done: row.done }).eq("sport", row.sport).eq("season", row.season)),
    addResults: async (rows) => void check(await db.from("gameday_results").upsert(rows, { onConflict: "user_id,sport,season", ignoreDuplicates: true })),
    unpaid: async (sport, season, n) => check(await db.from("gameday_results").select("*").eq("sport", sport).eq("season", season).eq("paid", false).order("place", { ascending: true }).limit(Math.max(1, n))) as ResultRow[],
    setPaid: async (r) => void check(await db.from("gameday_results").update({ paid: true }).eq("user_id", r.user_id).eq("sport", r.sport).eq("season", r.season)),
    results: async (u) => check(await db.from("gameday_results").select("*").eq("user_id", u).order("season", { ascending: false }).limit(24)) as ResultRow[],

    names: async (ids) => new Map([...(await gs.namesFor(db, [...new Set(ids)]))].map(([id, v]) => [id, v.name])),
    pay: async (u, amount, reason, ref, id) => {
      try {
        const { awardOnce } = await import("@/lib/points.server");
        // A season's pay never eats into (or is cut by) the daily limit; match pay counts toward it like Games.
        return await awardOnce(db, u, amount, reason, ref, id, ref === "gameday_match");
      } catch {
        return 0; // Points are a bonus: a result never fails over them.
      }
    },
    paidToday: async (u) => {
      const { easternDay } = await import("@/lib/points");
      const day = easternDay();
      const r = await db.from("predict_ledger").select("created_at").eq("user_id", u).eq("ref_type", "gameday_match").order("created_at", { ascending: false }).limit(5);
      return ((r.data ?? []) as any[]).filter((x) => easternDay(Date.parse(x.created_at)) === day).length;
    },
    give: async (u, item) => void (await db.from("user_inventory").upsert({ user_id: u, item_id: item, qty: 1 }, { onConflict: "user_id,item_id", ignoreDuplicates: true })),
    tell: async (u, note) => {
      const { notify } = await import("@/lib/notify.server");
      await notify([u], "games", note).catch(() => undefined);
    },
    launchMonth: async () => {
      const { readRebuildPublic } = await import("@/lib/rebuild-flag.server");
      const { seasonKey } = await import("./ranked");
      const r = await readRebuildPublic().catch(() => null);
      return r?.first ? seasonKey(Date.parse(r.first)) : null;
    },
  };
  return { db, gs, store };
}
