import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
export const marketRoster = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ leagueId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: membership, error: memberError } = await context.supabase.from('league_members').select('league_id').eq('league_id', data.leagueId).eq('user_id', context.userId).maybeSingle();
    if (memberError || !membership) throw new Error('League unavailable');
    const { data: league, error } = await context.supabase.from('leagues').select('sport').eq('id', data.leagueId).single();
    if (error || !league) throw new Error('League unavailable');
    const { readMarketRoster } = await import('./market-roster.server');
    const market = await readMarketRoster(league.sport ?? 'nfl');
    if (league.sport !== 'nfl' && league.sport) return market;
    const players: typeof market.players = {};
    for (let offset = 0; offset < 5000; offset += 1000) {
      const { data: links, error: linkError } = await context.supabase.from('nfl_players').select('id,espn_id').eq('is_fantasy', true).eq('is_active', true).order('id').range(offset, offset + 999);
      if (linkError) return { ...market, players: {} };
      for (const row of links ?? []) {
        const entry = row.espn_id ? market.players[row.espn_id] : undefined;
        if (entry) players[row.id] = entry;
      }
      if (!links || links.length < 1000) break;
    }
    return { ...market, players };
  });
