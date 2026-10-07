export type MarketRoster = { rostered: number; change: number | null; at: number | null };
export type MarketRosterResult = { source: string; updatedAt: string | null; stale: boolean; players: Record<string, MarketRoster> };

/** Percentages are 0–100; change is percentage points, not a relative percentage. */
export function parseMarketRoster(payload: unknown): Record<string, MarketRoster> {
  if (!Array.isArray(payload)) return {};
  const out: Record<string, MarketRoster> = {};
  for (const raw of payload) {
    const p = raw?.player ?? raw;
    const own = p?.ownership;
    if (!p?.id || typeof own?.percentOwned !== 'number' || !Number.isFinite(own.percentOwned) || own.percentOwned < 0 || own.percentOwned > 100) continue;
    out[String(p.id)] = { rostered: own.percentOwned, change: typeof own.percentChange === 'number' && Number.isFinite(own.percentChange) ? own.percentChange : null, at: typeof own.date === 'number' && Number.isFinite(own.date) ? own.date : null };
  }
  return out;
}
export function risingAvailable<T extends { id: string; ownedByTeamId: string | null }>(players: T[], market: Record<string, MarketRoster>, limit = 3): T[] {
  return players.filter(p => !p.ownedByTeamId && (market[p.id]?.change ?? 0) > 0)
    .sort((a, b) => (market[b.id]?.change ?? 0) - (market[a.id]?.change ?? 0)).slice(0, limit);
}
