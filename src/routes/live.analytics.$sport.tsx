import { createFileRoute, Link } from '@tanstack/react-router';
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
export const Route=createFileRoute('/live/analytics/$sport')({
 validateSearch:(input:Record<string,unknown>)=>({competition:typeof input['competition']==='string'?input['competition']:'',mode:input['mode']==='results'?'results':input['mode']==='teams'?'teams':input['mode']==='event'?'event':'players'}),
 loaderDeps:({search})=>search,
 loader:({context,params,deps})=>context.queryClient.ensureQueryData(scoresAnalyticsQuery(params.sport,normalizeCompetition(params.sport,deps.competition),deps.mode)),
 head:({params})=>{const sport=isSportKey(params.sport)?SPORT_LONG_NAMES[params.sport]:'Sports';const title=`${sport} Analytics | ${APP_NAME}`;const description=`Explore ${sport} published statistics with interactive graphs, metric profiles and clear data coverage. Real sport analytics, without fantasy scoring.`;return {meta:[{title},{name:'description',content:description},{property:'og:title',content:title},{property:'og:description',content:description},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary'}]};},
 pendingComponent:()=> <LiveShell title="Analytics" back><p className="py-12 text-center text-sm text-muted-foreground">Loading published sport statistics…</p></LiveShell>,
 errorComponent:({reset})=><LiveShell title="Analytics" back><p className="py-6 text-sm text-muted-foreground">Statistics could not be loaded. The source may be temporarily unavailable.</p><Button onClick={reset} variant="outline">Try again</Button></LiveShell>,
 component:AnalyticsPage,
});
function AnalyticsPage(){
 const params=Route.useParams(),search=Route.useSearch();const navigate=Route.useNavigate();
 const sport=isSportKey(params.sport)?params.sport:'nfl';const competition=normalizeCompetition(sport,search.competition);
 const {data}=useSuspenseQuery(scoresAnalyticsQuery(sport,competition,search.mode));
 const choices=sport==='soccer'?SOCCER_COMPETITIONS:sport==='ncaaf'?CFB_DIVISIONS:isEventSport(sport)?EVENT_COMPETITIONS[sport as 'f1']:[];
 const modes=isEventSport(sport)?[{key:'players',label:'Season standings'},{key:'event',label:'Current event'}]:sport==='ufc'||sport==='soccer'||sport==='ncaaf'?[]:[{key:'players',label:'Players'},{key:'teams',label:'Teams'},{key:'results',label:'Recent results'}];
 return <LiveShell title="Analytics" subtitle={SPORT_LONG_NAMES[sport]} back backSearch={{sport,competition}}><div className="mb-3 grid grid-cols-3 gap-1">{SPORTS.map(s=><Button key={s.key} asChild size="sm" variant={s.key===sport?'default':'outline'} className="min-w-0 text-[10px]"><Link to="/live/analytics/$sport" params={{sport:s.key}} search={{competition:'',mode:'players'}}>{s.label}</Link></Button>)}</div>{choices.length>1&&<label className="mb-3 block text-xs text-muted-foreground">Competition<select aria-label="Analytics competition" value={competition} onChange={e=>void navigate({search:{...search,competition:e.target.value}})} className="mt-1 h-9 w-full rounded-md border border-border bg-background px-2 text-foreground">{choices.map(c=><option key={c.id} value={c.id}>{c.label}</option>)}</select></label>}{modes.length>0&&<div className="mb-4 flex gap-2">{modes.map(m=><Button size="sm" key={m.key} variant={search.mode===m.key?'default':'outline'} onClick={()=>void navigate({search:{...search,mode:m.key}})}>{m.label}</Button>)}</div>}<ScoresAnalyticsBoard key={`${sport}:${competition}:${search.mode}:${data.updatedAt}`} data={data}/></LiveShell>;
}
