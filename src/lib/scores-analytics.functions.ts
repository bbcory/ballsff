import { createServerFn } from '@tanstack/react-start';
import { queryOptions } from '@tanstack/react-query';
import { isSportKey } from './sports-config';
import { normalizeCompetition } from './college-divisions';
export const getScoresAnalytics = createServerFn({method:'GET'})
  .inputValidator((input:{sport:string;competition?:string;mode?:string}) => {
    if(!isSportKey(input.sport)) throw new Error('Unknown sport');
    return {sport:input.sport,competition:normalizeCompetition(input.sport,input.competition),mode:input.mode==='results'?'results':input.mode==='teams'?'teams':input.mode==='event'?'event':'players'};
  }).handler(async ({data}) => {
    const {loadScoresAnalytics}=await import('./scores-analytics.server');
    return loadScoresAnalytics(data.sport,data.competition,data.mode);
  });
export const scoresAnalyticsQuery=(sport:string,competition:string,mode:string)=>queryOptions({queryKey:['scores-analytics','v2',sport,competition,mode],queryFn:()=>getScoresAnalytics({data:{sport,competition,mode}}),staleTime:600_000});
