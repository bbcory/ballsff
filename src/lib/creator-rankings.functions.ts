import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { assertStudioAccess } from './creator-access';
import { rankingSaveSchema, readRankEntries } from './creator-rankings';

export const getCreatorRankingClock=createServerFn({method:'GET'}).handler(async()=>{
 const {currentWeek}=await import('./lineup.server');return currentWeek();
});

export const getPersonalRankingBoards=createServerFn({method:'GET'}).middleware([requireSupabaseAuth]).handler(async({context})=>{
 const {data:allowed,error:accessError}=await context.supabase.rpc('can_access_creator_studio');assertStudioAccess(allowed,accessError);
 const {data:admin,error:roleError}=await context.supabase.rpc('has_role',{_user_id:context.userId,_role:'admin'});if(roleError)throw new Error('Could not check review access.');
 const {data,error}=await context.supabase.from('creator_rankings_boards').select('*').order('updated_at',{ascending:false}).limit(200);if(error)throw new Error('Could not load ranking boards.');
 const {data:published,error:publicationError}=await context.supabase.from('creator_rankings_publications').select('board_id,revision');if(publicationError)throw new Error('Could not load publication status.');
 return {admin:Boolean(admin),userId:context.userId,boards:(data??[]).map(b=>({...b,entries:readRankEntries(b.entries),publishedRevision:published?.find(p=>p.board_id===b.id)?.revision??null}))};
});
export const savePersonalRankingBoard=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((input:unknown)=>rankingSaveSchema.parse(input)).handler(async({data,context})=>{
 const {data:id,error}=await context.supabase.rpc('save_creator_ranking',{p_id:data.id??'00000000-0000-0000-0000-000000000000',p_revision:data.revision,p_title:data.title,p_season:data.season,p_week:data.week,p_kind:data.kind,p_preset:data.preset,p_entries:data.entries,p_submit:data.submit});if(error)throw new Error(error.message.includes('Board changed')?'This board changed in another window. Reload before saving.':'Could not save ranking board.');
 const {data:row,error:readError}=await context.supabase.from('creator_rankings_boards').select('id,revision,status').eq('id',id).single();if(readError)throw new Error('Saved, but could not reload the board.');return row;
});
export const reviewPersonalRankingBoard=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((input:unknown)=>z.object({id:z.string().uuid(),revision:z.number().int().min(1),decision:z.enum(['approve','changes','reject','unpublish']),feedback:z.string().max(1000),weight:z.number().min(.25).max(5)}).parse(input)).handler(async({data,context})=>{
 const {error}=await context.supabase.rpc('review_creator_ranking',{p_id:data.id,p_revision:data.revision,p_decision:data.decision,p_feedback:data.feedback,p_weight:data.weight});if(error)throw new Error(error.message.includes('Board changed')?'The creator revised this board. Reload to review the latest version.':'Could not review this board.');return {ok:true};
});
export const getPublishedCreatorRankings=createServerFn({method:'GET'}).inputValidator((input:unknown)=>z.object({season:z.number().int(),week:z.number().int().min(0).max(18),kind:z.enum(['week','ros']),preset:z.string().max(12)}).parse(input)).handler(async({data})=>{
 const {createClient}=await import('@supabase/supabase-js');
 const url=process.env['SUPABASE_URL'];const key=process.env['SUPABASE_PUBLISHABLE_KEY'];if(!url||!key)throw new Error('Rankings are unavailable.');
 const client=createClient<import('@/integrations/supabase/types').Database>(url,key,{auth:{persistSession:false,autoRefreshToken:false},global:{fetch:(input,init)=>{const h=new Headers(init?.headers);if(key.startsWith('sb_')&&h.get('Authorization')===`Bearer ${key}`)h.delete('Authorization');h.set('apikey',key);return fetch(input,{...init,headers:h});}}});
 const {data:rows,error}=await client.from('creator_rankings_publications').select('*').eq('sport','nfl').eq('season',data.season).eq('week',data.kind==='ros'?0:data.week).eq('kind',data.kind).eq('preset',data.preset).order('published_at',{ascending:false});if(error)throw new Error('Could not load approved rankings.');return (rows??[]).map(b=>({...b,entries:readRankEntries(b.entries),weight:Number(b.weight)}));
});