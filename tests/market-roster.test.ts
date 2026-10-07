import { describe, it, expect } from 'vitest';
import { parseMarketRoster, risingAvailable } from '../src/lib/market-roster';
describe('external market roster percentages', () => {
  it('preserves real zero and percentage-point change without invented values', () => {
    const data = parseMarketRoster([{ id: 1, ownership: { percentOwned: 0, percentChange: -1.2 } }, { player: { id: 2, ownership: { percentOwned: 99.8, percentChange: 3.4, date: 123 } } }, { id: 3 }, { id: 4, ownership: { percentOwned: 101 } }]);
    expect(data['1']).toEqual({ rostered: 0, change: -1.2, at: null });
    expect(data['2']?.rostered).toBe(99.8);
    expect(data['3']).toBeUndefined();
    expect(data['4']).toBeUndefined();
    expect(parseMarketRoster({ error: 'failed' })).toEqual({});
  });
  it('highlights positive movers available in THIS league only', () => {
    const players = [{ id: '1', ownedByTeamId: 'team' }, { id: '2', ownedByTeamId: null }, { id: '3', ownedByTeamId: null }, { id: '4', ownedByTeamId: null }];
    const market = parseMarketRoster([{ id: 1, ownership: { percentOwned: 90, percentChange: 20 } }, { id: 2, ownership: { percentOwned: 30, percentChange: 2 } }, { id: 3, ownership: { percentOwned: 40, percentChange: 4 } }, { id: 4, ownership: { percentOwned: 10, percentChange: -2 } }]);
    expect(risingAvailable(players, market).map(p => p.id)).toEqual(['3', '2']);
  });
});
