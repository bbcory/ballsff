import { isEventSport, sportConfig, type SportKey } from './sports-config';
import { numericStat, resultEntities, RESULT_METRICS, type ResultGame, type ScoresAnalytics, type SportMetric, type SportEntity } from './scores-analytics';
import type { StatTable } from './sports-teams.server';
const cache = new Map<string, { at: number; value: ScoresAnalytics }>();
const pending = new Map<string, Promise<ScoresAnalytics>>();
function tableData(table: StatTable) {
  const metrics: SportMetric[] = table.categories.flatMap(c => c.columns.map((label,i) => ({ key: `${c.name}:${i}`, label: `${c.label} · ${label}`, definition: c.descriptions[i] || `${c.columnNames[i] || label} as published by ESPN in the ${c.label} category. This is a season statistic; totals, percentages and averages retain their published units.`, group: c.label, ...(/ERA|WHIP|turnover|goalsAgainstAverage/i.test(c.columnNames[i] || label) ? { lower: true } : {}) })));
  const entities: SportEntity[] = table.rows.map(r => ({ id: r.id, name: r.name, detail: r.detail, image: r.logo, team: r.teamCode, values: Object.fromEntries(metrics.flatMap(m => { const at=m.key.lastIndexOf(':'); const cat=m.key.slice(0,at),idx=m.key.slice(at+1); const v = numericStat(r.values[cat ?? '']?.[Number(idx)]); return v == null ? [] : [[m.key,v]]; })), link: 'player' }));
  return { metrics: metrics.filter(m => entities.some(e => e.values[m.key] != null)), entities };
}
async function build(sport: SportKey, competition: string, mode: string): Promise<ScoresAnalytics> {
  const base: ScoresAnalytics = { sport, competition, mode, title: sportConfig(sport).label, source: 'ESPN published statistics', updatedAt: new Date().toISOString(), note: '', metrics: [], entities: [] };
  if (mode === 'results' || sport === 'soccer' || sport === 'ncaaf' || sport === 'ncaabsb') {
    const { createClient } = await import('@supabase/supabase-js');
    const url=process.env['SUPABASE_URL'], key=process.env['SUPABASE_PUBLISHABLE_KEY'];
    if(!url || !key) throw new Error('Statistics unavailable');
    const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false},global:{fetch:(input,init)=>{const headers=new Headers(init?.headers);if(key.startsWith('sb_')&&headers.get('Authorization')===`Bearer ${key}`)headers.delete('Authorization');headers.set('apikey',key);return fetch(input,{...init,headers});}}});
    const through=new Date().toISOString().slice(0,10), from=new Date(Date.now()-90*86400000).toISOString().slice(0,10);
    const games:ResultGame[]=[];
    for(let page=0;page<6;page++) {
      const {data,error}=await db.from('sport_games').select('external_id,game_date,home_code,away_code,home_name,away_name,home_logo,away_logo,home_score,away_score').eq('sport',sport).eq('competition',competition).eq('status','post').gte('game_date',from).lte('game_date',through).order('game_date',{ascending:false}).order('external_id').range(page*1000,page*1000+999);
      if(error) throw new Error('Recorded results unavailable');
      games.push(...(data??[]).map(g=>({id:g.external_id,date:g.game_date,homeCode:g.home_code,awayCode:g.away_code,homeName:g.home_name,awayName:g.away_name,homeLogo:g.home_logo,awayLogo:g.away_logo,homeScore:g.home_score,awayScore:g.away_score})));
      if(!data || data.length<1000) break;
    }
    base.mode='results';base.resultGames=games;base.through=through;base.sampleKey='gp';base.metrics=RESULT_METRICS;base.entities=resultEntities(games,through,0);base.title=`${sportConfig(sport).label} · recorded results`;base.note=`Completed games in this competition recorded ${from}–${through}, newest 6,000 maximum. Not a complete season archive. All metrics use the same games; schedule strength, possession efficiency, xG/EPA and player statistics are not inferred from scores.`;
    return base;
  }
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
    base.source = sport==='f1' ? 'Jolpica standings / verified event feeds' : sport==='nascar' ? 'NASCAR published timing and points' : 'ESPN published event results and rankings';
    base.title = detail?.name ?? standings?.title ?? base.title;
    base.metrics = columns.map((label,i) => ({key:String(i),label,definition:`${label} as published for ${detail ? 'this event/session' : 'this standings snapshot'}. Numeric cells only; gaps, cut labels, time strings and tied-position labels are not converted into invented numbers.`,group:detail ? 'Event' : 'Standings snapshot', ...(/^(rank|pos|to par|to-par)$/i.test(label) ? {lower:true} : {})}));
    base.entities = detail ? detail.rows.map(r => ({id:r.athleteId ?? r.id,name:r.name,detail:r.sub ?? '',image:r.headshot ?? '',team:r.sub ?? '',values:Object.fromEntries([r.main,...r.cells].flatMap((v,i) => {const n=numericStat(v,sport==='golf');return n==null?[]:[[String(i),n]];})),link:'event' as const,eventId:detail.id})) : (standings?.rows ?? []).map((r,i) => ({id:`row-${i}`,name:r.name,detail:r.sub ?? '',image:'',team:r.sub ?? '',values:Object.fromEntries([r.pos,...r.cells].flatMap((v,j) => {const n=numericStat(v);return n==null?[]:[[String(j),n]];}))}));
    base.note = [standings?.note,detail?.note,'Current provider snapshot, not a complete historical season archive. Lap telemetry, strokes gained and point-by-point tennis are not inferred from standings.'].filter(Boolean).join(' ');
    return base;
  }
  const { getPlayerStats, getLeagueTeamStats } = await import('./sports-teams.server');
  const table = mode === 'teams' ? await getLeagueTeamStats(sport) : await getPlayerStats({sport,limit:100,page:1});
  const shaped = tableData(table);
  base.metrics = shaped.metrics;
  const gp=table.categories.flatMap(c=>c.columnNames.map((n,i)=>({n,key:`${c.name}:${i}`}))).find(m=>m.n==='gamesPlayed');if(gp)base.sampleKey=gp.key;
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
