import type { SportKey } from '@/lib/sports-config';
import type { SportMetric } from '@/lib/scores-analytics';
const NAMES: Record<string,string> = {
 '3PM':'Threes made per game','3PA':'Threes attempted per game','3PTM':'Threes made per game','3PTA':'Threes attempted per game',GP:'Games played',MIN:'Minutes per game',PTS:'Points per game',AST:'Assists per game',REB:'Rebounds per game',OREB:'Offensive rebounds per game',DREB:'Defensive rebounds per game',STL:'Steals per game',BLK:'Blocks per game',TO:'Turnovers per game',FGA:'Shots attempted per game',FGM:'Shots made per game','FG%':'Field goal percentage','3P%':'Three-point percentage','3PT%':'Three-point percentage','FT%':'Free throw percentage',FTA:'Free throws attempted per game',FTM:'Free throws made per game',PF:'Fouls per game',YDS:'Yards',TD:'Touchdowns',ATT:'Attempts',CMP:'Completions','CMP%':'Completion percentage',INT:'Interceptions',REC:'Receptions',TGTS:'Targets',CAR:'Carries',SACK:'Sacks',SCK:'Sacks',FF:'Forced fumbles',FR:'Fumbles recovered',TFL:'Tackles for loss',SO:'Strikeouts',K:'Strikeouts',BB:'Walks',HR:'Home runs',RBI:'Runs batted in',R:'Runs',H:'Hits',AB:'At bats',OBP:'On-base percentage',SLG:'Slugging percentage',OPS:'On-base plus slugging',ERA:'Earned run average',WHIP:'Walks + hits per inning',IP:'Innings pitched',SB:'Stolen bases',G:'Goals',A:'Assists',S:'Shots',SOG:'Shots on goal',PIM:'Penalty minutes',SV:'Saves','SV%':'Save percentage',GAA:'Goals allowed per game',W:'Wins',L:'Losses','+/-':'Plus / minus',Pts:'Points',Wins:'Wins',Rank:'Rank',Back:'Points behind leader',Move:'Ranking change',Cuts:'Cuts made',Today:'Today’s score',Thru:'Holes completed',R1:'Round 1 score',R2:'Round 2 score',R3:'Round 3 score',R4:'Round 4 score',Laps:'Laps completed',Best:'Best lap',Pits:'Pit stops'
};
export function readableMetric(m: SportMetric, sport?: SportKey): string {
 const raw=m.label.split(' · ').slice(-1)[0]??m.label;
 let name=NAMES[raw]??raw;
 const group=m.group.toLowerCase();
 if(raw==='AVG') name=group.includes('bat')?'Batting average':'Average';
 if(raw==='YDS') name=group.includes('pass')?'Passing yards':group.includes('rush')?'Rushing yards':group.includes('receiv')?'Receiving yards':'Yards';
 if(raw==='TD') name=group.includes('pass')?'Passing touchdowns':group.includes('rush')?'Rushing touchdowns':group.includes('receiv')?'Receiving touchdowns':'Touchdowns';
 if(raw==='INT'&&group.includes('def'))name='Interceptions made';
 if(name.endsWith(' per game') && !/average|per game/i.test(m.definition))name=name.replace(' per game','');
 const unit=sport==='mlb'||sport==='ncaabsb'?'Runs':sport==='soccer'||sport==='nhl'?'Goals':'Points';
 if(m.key==='scored')name=`${unit} scored per game`;
 if(m.key==='allowed')name=`${unit} allowed per game`;
 if(m.key==='margin')name=`Average ${unit.toLowerCase()} margin`;
 if(m.key==='consistency')name=`${unit} scoring variability`;
 if(group.startsWith('opponent'))name=`Opponent ${name.toLowerCase()}`;
 if(group==='differential')name=`${name.replace(/Diff$/,'')} difference`;
 return name;
}
export function shortDefinition(m: SportMetric): string {
 return m.definition.replace(/^The average number of /,'Average ').replace(/ as published by ESPN.*$/,'').replace(/ as published for this standings snapshot.*$/,' in the current standings.');
}
export function displayStat(v:number|undefined,m?:SportMetric) {
 if(v==null)return '—';
 const label=m?readableMetric(m):'';
 const number=new Intl.NumberFormat('en-US',{maximumFractionDigits:2}).format(v);
 return /percentage/i.test(label)?`${number}%`:number;
}
export function usefulMetrics(metrics:SportMetric[]) {
 const preferred=/points per game|passing yards|rushing yards|receiving yards|home runs|goals$|scoring per game|wins$|^points$/i;
 return [...metrics.filter(m=>preferred.test(readableMetric(m))),...metrics.filter(m=>!preferred.test(readableMetric(m)))];
}
