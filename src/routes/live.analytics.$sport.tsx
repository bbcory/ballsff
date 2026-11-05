import { createFileRoute } from '@tanstack/react-router';
import { useSuspenseQuery } from '@tanstack/react-query';
import { APP_NAME } from '@/lib/app-config';
import { SPORTS, isSportKey, isEventSport, SPORT_LONG_NAMES } from '@/lib/sports-config';
import { normalizeCompetition, CFB_DIVISIONS } from '@/lib/college-divisions';
import { SOCCER_COMPETITIONS } from '@/lib/soccer-competitions';
import { EVENT_COMPETITIONS } from '@/lib/event-sports-types';
import { scoresAnalyticsQuery } from '@/lib/scores-analytics.functions';
import { LiveShell } from '@/components/live/live-shell';
import { ScoresAnalyticsBoard } from '@/components/live/scores-analytics';
import { Button } from '@/components/ui/button';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import { LoadingLine } from "@/components/loading";
export const Route=createFileRoute('/live/analytics/$sport')({
 validateSearch:(input:Record<string,unknown>)=>({competition:typeof input['competition']==='string'?input['competition']:'',mode:input['mode']==='results'?'results':input['mode']==='teams'?'teams':input['mode']==='event'?'event':'players'}),
 loaderDeps:({search})=>search,
 loader:({context,params,deps})=>context.queryClient.ensureQueryData(scoresAnalyticsQuery(params.sport,normalizeCompetition(params.sport,deps.competition),deps.mode)),
 head:({params})=>{const sport=isSportKey(params.sport)?SPORT_LONG_NAMES[params.sport]:'Sports';const title=`${sport} Analytics | ${APP_NAME}`;const description=`Explore ${sport} published statistics with interactive graphs, metric profiles and clear data coverage. Real sport analytics, without fantasy scoring.`;return {meta:[{title},{name:'description',content:description},{property:'og:title',content:title},{property:'og:description',content:description},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary'}]};},
 pendingComponent:()=> <LiveShell title="Analytics" back><LoadingLine className="py-12 text-center text-sm text-muted-foreground">Loading published sport statistics…</LoadingLine></LiveShell>,
 errorComponent:({reset})=><LiveShell title="Analytics" back><p className="py-6 text-sm text-muted-foreground">Statistics could not be loaded. The source may be temporarily unavailable.</p><Button onClick={reset} variant="outline">Try again</Button></LiveShell>,
 component:AnalyticsPage,
});
function AnalyticsPage(){
 const params=Route.useParams(),search=Route.useSearch();const navigate=Route.useNavigate();
 const sport=isSportKey(params.sport)?params.sport:'nfl';const competition=normalizeCompetition(sport,search.competition);
 const {data}=useSuspenseQuery(scoresAnalyticsQuery(sport,competition,search.mode));
 const choices=sport==='soccer'?SOCCER_COMPETITIONS:sport==='ncaaf'?CFB_DIVISIONS:isEventSport(sport)?EVENT_COMPETITIONS[sport as 'f1']:[];
 const modes=isEventSport(sport)?[{key:'players',label:'Season standings'},{key:'event',label:'Current event'}]:sport==='ufc'||sport==='soccer'||sport==='ncaaf'?[]:[{key:'players',label:'Players'},{key:'teams',label:'Teams'},{key:'results',label:'Recent results'}];
 return <LiveShell title="Analytics" subtitle={SPORT_LONG_NAMES[sport]} back backSearch={{sport,competition}}>
 <div className="mb-3 grid grid-cols-2 gap-3"><div><p className="mb-1 text-xs text-muted-foreground">Sport</p><Select value={sport} onValueChange={value=>{if(isSportKey(value))void navigate({params:{sport:value},search:{competition:'',mode:'players'}});}}><SelectTrigger aria-label="Analytics sport"><SelectValue/></SelectTrigger><SelectContent>{SPORTS.map(s=><SelectItem key={s.key} value={s.key}>{SPORT_LONG_NAMES[s.key]}</SelectItem>)}</SelectContent></Select></div>
 {choices.length>1&&<div><p className="mb-1 text-xs text-muted-foreground">Competition</p><Select value={competition||'default'} onValueChange={v=>void navigate({search:{...search,competition:v==='default'?'':v}})}><SelectTrigger aria-label="Analytics competition"><SelectValue/></SelectTrigger><SelectContent>{choices.map(c=><SelectItem key={c.id||'default'} value={c.id||'default'}>{c.label}</SelectItem>)}</SelectContent></Select></div>}</div>
 {modes.length>0&&<div className="mb-4 flex flex-wrap gap-1 border-b border-border pb-3">{modes.map(m=><Button size="sm" key={m.key} variant={search.mode===m.key?'default':'ghost'} onClick={()=>void navigate({search:{...search,mode:m.key}})}>{m.label}</Button>)}</div>}
 <ScoresAnalyticsBoard key={`${sport}:${competition}:${search.mode}:${data.updatedAt}`} data={data}/></LiveShell>;
}
