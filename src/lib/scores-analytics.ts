import type { SportKey } from './sports-config';

export type SportMetric = { key: string; label: string; definition: string; group: string; lower?: boolean };
export type SportEntity = { id: string; name: string; detail: string; image: string; team: string; values: Record<string, number>; link?: 'player' | 'team' | 'fighter' | 'event'; eventId?: string };
export type ScoresAnalytics = { sport: SportKey; competition: string; title: string; source: string; note: string; updatedAt: string; metrics: SportMetric[]; entities: SportEntity[]; mode: string };

/** Reject compound displays and absent values; never silently turn a gap into zero. */
export function numericStat(raw: string | undefined): number | null {
  if (!raw) return null;
  const text = raw.trim().replace(/,/g, '').replace(/%$/, '');
  if (text === 'E') return 0;
  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(text)) return null;
  const number = Number(text);
  return Number.isFinite(number) ? number : null;
}
export function metricPoints(entities: SportEntity[], x: string, y: string, group: string, min: number, sampleKey: string | undefined) {
  return entities.filter(e => (!group || e.detail === group) && (!sampleKey || (e.values[sampleKey] ?? 0) >= min)).flatMap(e => {
    const xv = e.values[x], yv = e.values[y];
    if (xv == null || yv == null) return [];
    return [{ id: e.id, name: e.name, team: e.team, pos: e.detail, x: xv, y: yv, games: sampleKey ? e.values[sampleKey] ?? 0 : 0, weeks: [] }];
  });
}
export function metricRank(entities: SportEntity[], key: string, lower = false) {
  return entities.filter(e => e.values[key] != null).sort((a,b) => (lower ? 1 : -1) * ((a.values[key] ?? 0) - (b.values[key] ?? 0)) || a.name.localeCompare(b.name));
}
export function metricPercentile(value: number, peers: number[], lower = false) {
  if (!peers.length) return null;
  const credit = peers.reduce((sum,v) => sum + (v === value ? .5 : (lower ? v > value : v < value) ? 1 : 0),0);
  return Math.round(100 * credit / peers.length);
}
