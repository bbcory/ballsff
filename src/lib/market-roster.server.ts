import { parseMarketRoster, type MarketRosterResult } from './market-roster';
import { runJob } from './job-guard.server';
import type { Json } from '@/integrations/supabase/types';
const CODES: Record<string, string> = { nfl: 'ffl', nba: 'fba', nhl: 'fhl', mlb: 'flb' };
const SIX_HOURS = 6 * 60 * 60 * 1000;
/** Durable public-data cache per sport; provider failures never block the player pool. */
export async function readMarketRoster(sport: string): Promise<MarketRosterResult> {
  const code = CODES[sport];
  if (!code) return { source: 'Unavailable', updatedAt: null, stale: false, players: {} };
  const { supabaseAdmin: db } = await import('@/integrations/supabase/client.server');
  const { data: cached } = await db.from('fantasy_market_roster_cache').select('*').eq('sport', sport).maybeSingle();
  const result = (): MarketRosterResult => ({ source: 'ESPN', updatedAt: cached?.fetched_at ?? null, stale: !cached || Date.now() - Date.parse(cached.fetched_at) > SIX_HOURS, players: (cached?.players ?? {}) as unknown as MarketRosterResult['players'] });
  if (cached && Date.now() < Date.parse(cached.retry_after)) return result();
  // ESPN's MLB player list is ~230 MB in the offseason (every minor leaguer, filters ignored): reading it runs the
  // worker out of memory and takes the member's request down with it (Dec 15, 2026). Nobody needs fresh MLB
  // roster % from November to February, so the last good copy is served until spring.
  if (sport === 'mlb' && [10, 11, 0, 1].includes(new Date().getUTCMonth())) return result();
  try {
    const refreshed = await runJob(`market-roster-${sport}`, 30_000, async () => {
      const now = new Date();
      const year = now.getUTCFullYear() + ((sport === 'nba' || sport === 'nhl') && now.getUTCMonth() >= 8 ? 1 : 0);
      const url = `https://lm-api-reads.fantasy.espn.com/apis/v3/games/${code}/seasons/${year}/players?view=kona_player_info&limit=20000`;
      const response = await fetch(url, { signal: AbortSignal.timeout(8_000), headers: { 'user-agent': 'curl/8.5.0', 'X-Fantasy-Filter': JSON.stringify({ players: { limit: 20000, filterActive: { value: true } } }) } });
      if (!response.ok) throw new Error('Market feed unavailable');
      const players = parseMarketRoster(await response.json());
      if (Object.keys(players).length < 100) throw new Error('Incomplete market feed');
      const updatedAt = now.toISOString();
      const { error } = await db.from('fantasy_market_roster_cache').upsert({ sport, source: 'ESPN', players: players as unknown as NonNullable<Json>, fetched_at: updatedAt, retry_after: new Date(now.getTime() + SIX_HOURS).toISOString() });
      if (error) throw error;
      return { source: 'ESPN', updatedAt, stale: false, players };
    });
    return refreshed.skipped ? result() : refreshed.result;
  } catch {
    await db.from('fantasy_market_roster_cache').upsert({ sport, source: 'ESPN', players: cached?.players ?? {}, fetched_at: cached?.fetched_at ?? new Date(0).toISOString(), retry_after: new Date(Date.now() + 30 * 60 * 1000).toISOString() });
    return result();
  }
}
