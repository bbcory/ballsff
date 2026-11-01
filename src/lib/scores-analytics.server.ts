import { isEventSport, sportConfig, type SportKey } from './sports-config';
import { numericStat, type ScoresAnalytics, type SportMetric, type SportEntity } from './scores-analytics';
import type { StatTable } from './sports-teams.server';
const cache = new Map<string, { at: number; value: ScoresAnalytics }>();
const pending = new Map<string, Promise<ScoresAnalytics>>();
function tableData(table: StatTable) {
  const metrics: SportMetric[] = table.categories.flatMap(c => c.columns.map((label,i) => ({ key: `${c.name}:${i}`, label: `${c.label} · ${label}`, definition: c.descriptions[i] || `${c.columnNames[i] || label} as published by ESPN in the ${c.label} category. This is a season statistic; totals, percentages and averages retain their published units.`, group: c.label, ...(/ERA|WHIP|turnover|goalsAgainstAverage/i.test(c.columnNames[i] || label) ? { lower: true } : {}) })));
  const entities: SportEntity[] = table.rows.map(r => ({ id: r.id, name: r.name, detail: r.detail, image: r.logo, team: r.teamCode, values: Object.fromEntries(metrics.flatMap(m => { const [cat,idx] = m.key.split(':'); const v = numericStat(r.values[cat ?? '']?.[Number(idx)]); return v == null ? [] : [[m.key,v]]; })), link: 'player' }));
  return { metrics: metrics.filter(m => entities.some(e => e.values[m.key] != null)), entities };
}
async function build(sport: SportKey, competition: string, mode: string): Promise<ScoresAnalytics> {
  const base: ScoresAnalytics = { sport, competition, mode, title: sportConfig(sport).label, source: 'ESPN published statistics', updatedAt: new Date().toISOString(), note: '', metrics: [], entities: [] };
  if (sport === 'ufc') {
    const { getUfcRankings } = await import('./ufc.server');
    const divisions = await getUfcRankings();
    base.metrics = ['Wins','Losses','Draws','Win percentage','Division rank','Title defenses'].map((label,i) => ({ key:String(i), label, definition: i === 3 ? 'Career wins divided by wins, losses and draws. No-contests excluded; not a strength-of-opposition rating.' : `${label} from the published ranked-fighter profile. Champions are rank 0.`, group:'Career record', ...(i === 1 || i === 4 ? { lower:true } : {}) }));
    const seen = new Set<string>();
    base.entities = divisions.filter(d => !d.p4p).flatMap(d => [d.champion,...d.ranks].flatMap(r => { if (!r || seen.has(r.id)) return []; seen.add(r.id); const match = r.record.match(/^(\d+)\s*-\s*(\d+)(?:\s*-\s*(\d+))?/); const values: Record<string,number> = {}; if (match) { const w=Number(match[1]), l=Number(match[2]), draws=Number(match[3] || 0); values['0']=w; values['1']=l; values['2']=draws; if(w+l+draws) values['3']=100*w/(w+l+draws); } if(r.rank!=null) values['4']=r.rank; values['5']=r.defenses; return [{ id:r.id,name:r.name,detail:d.title,image:r.headshot,team:d.short,values,link:'fighter' as const }]; }));
    base.note = 'Ranked fighters only, grouped by weight division. Career records and rankings are not per-fight striking, control-time or opponent-adjusted efficiency. Those histories are not available here.';
    return base;
  }
  if (isEventSport(sport)) {
    const { getEventStandings, getEventBoard, getEventDetail } = await import('./event-sports.server');
    const eventSport = sport as 'f1'|'nascar'|'golf'|'tennis';
    const board = mode === 'event' ? await getEventBoard(eventSport,competition) : null;
    const event = board?.events?.find(e => e.state !== 'pre') ?? board?.events?.[0];
    const detail = event ? await getEventDetail(eventSport,competition,event.id,'') : null;
    const standings = detail ? null : await getEventStandings(eventSport,competition);
    const columns = detail ? [detail.mainLabel,...detail.columns] : ['Rank',...(standings?.columns ?? [])];
    base.title = detail?.name ?? standings?.title ?? base.title;
    base.metrics = columns.map((label,i) => ({key:String(i),label,definition:`${label} as published for ${detail ? 'this event/session' : 'this standings snapshot'}. Numeric cells only; gaps, cut labels, time strings and tied-position labels are not converted into invented numbers.`,group:detail ? 'Event' : 'Season standings', ...(/rank|pos|back|score|par|gap/i.test(label) ? {lower:true} : {})}));
    base.entities = detail ? detail.rows.map(r => ({id:r.athleteId ?? r.id,name:r.name,detail:r.sub ?? '',image:r.headshot ?? '',team:r.sub ?? '',values:Object.fromEntries([r.main,...r.cells].flatMap((v,i) => {const n=numericStat(v);return n==null?[]:[[String(i),n]];})),link:'event' as const,eventId:detail.id})) : (standings?.rows ?? []).map((r,i) => ({id:`row-${i}`,name:r.name,detail:r.sub ?? '',image:'',team:r.sub ?? '',values:Object.fromEntries([r.pos,...r.cells].flatMap((v,j) => {const n=numericStat(v);return n==null?[]:[[String(j),n]];}))}));
    base.note = [standings?.note,detail?.note,'Current provider snapshot, not a complete historical season archive. Lap telemetry, strokes gained and point-by-point tennis are not inferred from standings.'].filter(Boolean).join(' ');
    return base;
  }
  // Generic season-stat endpoint is not competition aware. Use scoped standings for soccer/CFB.
  if (sport === 'soccer' || sport === 'ncaaf') {
    const { listStandings } = await import('./sports-scores.server');
    const data = await listStandings(sport,competition);
    base.metrics = ['Wins','Losses','Ties','Win percentage'].map((label,i) => ({key:String(i),label,definition:i===3?'Published season win percentage. This is not opponent-adjusted strength.':`${label} in the selected competition standings.`,group:'Results',...(i===1?{lower:true}:{})}));
    const seen = new Set<string>();
    base.entities = data.groups.flatMap(g => g.teams.flatMap(t => { if(seen.has(t.code)) return []; seen.add(t.code); return [{id:t.code,name:t.name,detail:g.group,image:t.logo,team:t.code,values:{'0':t.wins,'1':t.losses,'2':t.ties,'3':t.winPct*100}}]; }));
    base.note = 'Competition-scoped team results. Player advanced stats, xG/EPA and historical rolling windows require a verified competition-specific statistics feed; no other league is substituted.';
    return base;
  }
  const { getPlayerStats, getLeagueTeamStats } = await import('./sports-teams.server');
  const table = mode === 'teams' ? await getLeagueTeamStats(sport) : await getPlayerStats({sport,limit:100,page:1});
  const shaped = tableData(table);
  base.metrics = shaped.metrics;
  base.entities = shaped.entities.map(e => ({...e,link:mode==='teams'?'team':'player'}));
  base.title = table.seasonLabel || `${sportConfig(sport).label} · ${table.season}`;
  base.note = mode==='teams' ? 'Published season team statistics; college feeds may cover only a subset of schools. Opponent categories show allowed production, not a predictive rating.' : `Published category leader sample (up to 100 per category), not the full athlete population${table.pages>1?`; additional pages exist`:''}. Missing categories remain blank. Percentiles describe only the loaded peers, not all league players.`;
  return base;
}
export async function loadScoresAnalytics(sport: SportKey,competition: string,mode: string) {
  const key = `${sport}:${competition}:${mode}`;
  const hit=cache.get(key); if(hit && Date.now()-hit.at<600_000) return hit.value;
  const existing=pending.get(key); if(existing) return existing;
  const promise=build(sport,competition,mode).then(value=>{cache.set(key,{at:Date.now(),value});return value;}).finally(()=>pending.delete(key));
  pending.set(key,promise); return promise;
}
