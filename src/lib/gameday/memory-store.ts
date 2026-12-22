/** Gameday's store over plain objects: for tests and local screen checks. Never used by the app. */
import type { GamedayStore, MatchRow, RankRow, ResultRow, SeasonRow } from "./core.server";

export interface Memory {
  matches: MatchRow[];
  ranks: RankRow[];
  seasons: SeasonRow[];
  results: ResultRow[];
  paid: { user: string; amount: number; ref: string; id: string; at: number }[];
  items: [string, string][];
  told: { user: string; title: string; body: string; path: string }[];
  launch: string | null;
  n: number;
}
export const newMemory = (): Memory => ({ matches: [], ranks: [], seasons: [], results: [], paid: [], items: [], told: [], launch: null, n: 0 });

export function memoryStore(m: Memory, clock: () => number, nameOf: (id: string) => string = (id) => id, save: () => void = () => undefined): GamedayStore {
  const iso = () => new Date(clock()).toISOString();
  const copy = <T>(x: T | undefined | null): T | null => (x ? (JSON.parse(JSON.stringify(x)) as T) : null);
  const byRating = (a: RankRow, b: RankRow) => b.rating - a.rating || b.wins - a.wins || a.user_id.localeCompare(b.user_id);
  const placed = (sport: string, season: string, min = 0) => m.ranks.filter((r) => r.sport === sport && r.season === season && r.placed && r.games >= min).sort(byRating);
  return {
    match: async (id) => copy(m.matches.find((x) => x.id === id)),
    byCode: async (c) => copy(m.matches.find((x) => x.code === c)),
    mine: async (u) => copy([...m.matches].reverse().find((x) => (x.host === u || x.guest === u) && (x.status === "lobby" || x.status === "active"))),
    waiting: async (sport, mode, since) => m.matches.filter((x) => x.sport === sport && x.mode === mode && x.status === "lobby" && !x.guest && x.updated_at >= since).map((x) => copy(x)!),
    add: async (row) => {
      const x: MatchRow = { ...row, id: `00000000-0000-4000-8000-${String(++m.n).padStart(12, "0")}`, created_at: iso(), updated_at: iso() };
      m.matches.push(x);
      save();
      return copy(x);
    },
    change: async (id, status, patch, free) => {
      const x = m.matches.find((r) => r.id === id && r.status === status && (!free || !r.guest));
      if (!x) return null;
      Object.assign(x, patch, { updated_at: iso() });
      save();
      return copy(x);
    },
    closeLobbies: async (u) => {
      for (const x of m.matches) if (x.host === u && x.status === "lobby") x.status = "expired";
      save();
    },
    recent: async (u, n) => m.matches.filter((x) => (x.host === u || x.guest === u) && x.status === "done").reverse().slice(0, n),
    metSince: async (a, b, since) => m.matches.filter((x) => x.mode === "ranked" && x.status === "done" && x.created_at >= since && [x.host, x.guest].includes(a) && [x.host, x.guest].includes(b)).length,
    rank: async (u, sport, season) => copy(m.ranks.find((r) => r.user_id === u && r.sport === sport && r.season === season)),
    lastRank: async (u, sport, before) => copy(m.ranks.filter((r) => r.user_id === u && r.sport === sport && r.season < before).sort((a, b) => b.season.localeCompare(a.season))[0]),
    saveRank: async (row) => {
      m.ranks = [...m.ranks.filter((r) => !(r.user_id === row.user_id && r.sport === row.sport && r.season === row.season)), { ...row }];
      save();
    },
    board: async (sport, season, from, n, min) => placed(sport, season, min).slice(from, from + n),
    above: async (sport, season, rating) => placed(sport, season).filter((r) => r.rating > rating).length,
    count: async (sport, season) => placed(sport, season).length,
    season: async (sport, season) => copy(m.seasons.find((s) => s.sport === sport && s.season === season)),
    claimSeason: async (row) => (m.seasons.some((s) => s.sport === row.sport && s.season === row.season) ? false : (m.seasons.push({ ...row }), true)),
    saveSeason: async (row) => void Object.assign(m.seasons.find((s) => s.sport === row.sport && s.season === row.season)!, row),
    addResults: async (rows) => void m.results.push(...rows.filter((r) => !m.results.some((x) => x.user_id === r.user_id && x.sport === r.sport && x.season === r.season))),
    unpaid: async (sport, season, n) => m.results.filter((r) => r.sport === sport && r.season === season && !r.paid).slice(0, Math.max(1, n)).map((r) => ({ ...r })),
    setPaid: async (r) => void (m.results.find((x) => x.user_id === r.user_id && x.sport === r.sport && x.season === r.season)!.paid = true),
    results: async (u) => m.results.filter((r) => r.user_id === u),
    names: async (ids) => new Map(ids.map((i) => [i, nameOf(i)])),
    pay: async (user, amount, _why, ref, id) => {
      if (m.paid.some((p) => p.user === user && p.ref === ref && p.id === id)) return 0;
      m.paid.push({ user, amount, ref, id, at: clock() });
      return amount;
    },
    paidToday: async (u) => m.paid.filter((p) => p.user === u && p.ref === "gameday_match" && clock() - p.at < 86_400_000).length,
    give: async (u, item) => void m.items.push([u, item]),
    tell: async (user, note) => void m.told.push({ user, ...note }),
    launchMonth: async () => m.launch,
  };
}
