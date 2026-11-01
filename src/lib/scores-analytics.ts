import type { SportKey } from './sports-config';

export type SportMetric = { key: string; label: string; definition: string; group: string; lower?: boolean };
export type SportEntity = { id: string; name: string; detail: string; image: string; team: string; values: Record<string, number>; link?: 'player' | 'team' | 'fighter' | 'event'; eventId?: string };
export type ScoresAnalytics = { sport: SportKey; competition: string; title: string; source: string; note: string; updatedAt: string; metrics: SportMetric[]; entities: SportEntity[]; mode: string; sampleKey?: string; resultGames?: ResultGame[]; through?: string };

/** Reject compound displays and absent values; never silently turn a gap into zero. */
export function numericStat(raw: string | undefined, evenPar = false): number | null {
  if (!raw) return null;
  const text = raw.trim().replace(/,/g, '').replace(/%$/, '');
  if (text === 'E' && evenPar) return 0;
  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(text)) return null;
  const number = Number(text);
  return Number.isFinite(number) ? number : null;
}
export function metricPoints(entities: SportEntity[], x: string, y: string, group: string, min: number, sampleKey: string | undefined) {
  return entities.filter(e => (!group || e.detail === group) && (!sampleKey || min === 0 || (e.values[sampleKey] != null && (e.values[sampleKey] ?? 0) >= min))).flatMap(e => {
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

export type ResultGame = {id:string;date:string;homeCode:string;awayCode:string;homeName:string;awayName:string;homeLogo:string;awayLogo:string;homeScore:number;awayScore:number};
export function resultEntities(games:ResultGame[],through:string,weeks:number):SportEntity[] {
 const cutoff=weeks?new Date(new Date(through+'T12:00:00Z').getTime()-weeks*7*86400000).toISOString().slice(0,10):'';
 const teams=new Map<string,{entity:SportEntity;for:number[];against:number[];wins:number;losses:number;ties:number;homeWins:number;homeGames:number;awayWins:number;awayGames:number}>();
 for(const g of games.filter(g=>g.date<=through&&(!cutoff||g.date>cutoff))){for(const home of [true,false]){const id=home?g.homeCode:g.awayCode;if(!id)continue;let t=teams.get(id);if(!t){t={entity:{id,name:home?g.homeName:g.awayName,detail:'Team',image:home?g.homeLogo:g.awayLogo,team:id,values:{}},for:[],against:[],wins:0,losses:0,ties:0,homeWins:0,homeGames:0,awayWins:0,awayGames:0};teams.set(id,t);}const own=home?g.homeScore:g.awayScore,opp=home?g.awayScore:g.homeScore;t.for.push(own);t.against.push(opp);if(own>opp)t.wins++;else if(own<opp)t.losses++;else t.ties++;if(home){t.homeGames++;if(own>opp)t.homeWins++;}else{t.awayGames++;if(own>opp)t.awayWins++;}}}
 return [...teams.values()].map(t=>{const n=t.for.length;const sum=(a:number[])=>a.reduce((s,v)=>s+v,0);const avg=sum(t.for)/n;return {...t.entity,values:{gp:n,wins:t.wins,losses:t.losses,ties:t.ties,winPct:100*t.wins/n,scored:avg,allowed:sum(t.against)/n,margin:(sum(t.for)-sum(t.against))/n,consistency:Math.sqrt(sum(t.for.map(v=>(v-avg)**2))/n),...(t.homeGames?{homePct:100*t.homeWins/t.homeGames}:{}),...(t.awayGames?{awayPct:100*t.awayWins/t.awayGames}:{})}};});
}
export const RESULT_METRICS:SportMetric[]=[
 {key:'gp',label:'Recorded games',definition:'Number of completed games recorded in the selected calendar window. This may be less than the full schedule.',group:'Results'},
 {key:'wins',label:'Wins',definition:'Final score higher than the opponent in recorded games. Shootout or overtime outcomes follow the published final score.',group:'Results'},
 {key:'losses',label:'Losses',definition:'Final score lower than the opponent; includes overtime losses, not a standings points calculation.',group:'Results',lower:true},
 {key:'ties',label:'Ties',definition:'Equal published final scores. No attempt is made to infer missing shootout outcomes.',group:'Results'},
 {key:'winPct',label:'Win percentage',definition:'Recorded wins divided by recorded games, multiplied by 100. Ties are not wins. Not adjusted for opponent strength.',group:'Results'},
 {key:'scored',label:'Scoring per game',definition:'Mean points, runs or goals scored across these exact recorded final games.',group:'Scoring'},
 {key:'allowed',label:'Allowed per game',definition:'Mean points, runs or goals conceded in the same recorded final games.',group:'Scoring',lower:true},
 {key:'margin',label:'Average margin',definition:'Scoring minus allowed per game. Positive means the team outscored opponents on average.',group:'Scoring'},
 {key:'consistency',label:'Scoring variability',definition:'Population standard deviation of final scoring. Lower means steadier scoring, not necessarily better results; small samples are unstable.',group:'Scoring',lower:true},
 {key:'homePct',label:'Home win percentage',definition:'Home wins divided by recorded home games. Unavailable with no home games in this sample.',group:'Venue splits'},
 {key:'awayPct',label:'Away win percentage',definition:'Away wins divided by recorded away games. Unavailable with no away games in this sample.',group:'Venue splits'},
];
