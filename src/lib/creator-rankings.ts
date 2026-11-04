import { z } from 'zod';

export const rankingEntrySchema = z.object({ id: z.string().min(1).max(80), name: z.string().min(1).max(100), pos: z.string().max(12), team: z.string().max(12), headshot: z.string().max(500).nullable(), espnId: z.string().max(40).nullable(), tier: z.number().int().min(1).max(30), note: z.string().max(500) });
export type CreatorRankEntry = z.infer<typeof rankingEntrySchema>;
export function rankingEditable(status:string) { return status !== 'pending'; }
export const rankingSaveSchema = z.object({ id: z.string().uuid().nullable(), revision: z.number().int().min(1), title: z.string().trim().min(1).max(100), season: z.number().int().min(2000).max(2100), week: z.number().int().min(0).max(18), kind: z.enum(['week','ros']), preset: z.enum(['ppr','half','std','sf','tep']), entries: z.array(rankingEntrySchema).min(1).max(300), submit: z.boolean() }).superRefine((v,c) => { if (new Set(v.entries.map(e=>e.id)).size !== v.entries.length) c.addIssue({code:'custom',message:'A player can appear only once.'}); if(v.kind==='week' && v.week===0)c.addIssue({code:'custom',message:'Choose a week.'}); });
export function readRankEntries(value: unknown): CreatorRankEntry[] { const result=z.array(rankingEntrySchema).safeParse(value); return result.success ? result.data : []; }
export function moveRank<T>(rows:T[],from:number,to:number):T[] { if(from<0 || from>=rows.length || to<0 || to>=rows.length)return rows; const next=[...rows]; const [row]=next.splice(from,1); if(row===undefined)return rows; next.splice(to,0,row); return next; }
export type ConsensusBoard = { entries:CreatorRankEntry[]; weight:number };
/** Missing players get the board's next rank, not a zero or free top rank. */
export function consensusRanks(boards:ConsensusBoard[]) {
  const valid=boards.filter(b=>b.entries.length>0 && Number.isFinite(b.weight) && b.weight>0);
  const players=new Map(valid.flatMap(b=>b.entries.map(e=>[e.id,e] as const)));
  const total=valid.reduce((s,b)=>s+b.weight,0);
  return [...players.values()].map(entry=>{
    const samples=valid.map(b=>({rank:(b.entries.findIndex(e=>e.id===entry.id)+1)||b.entries.length+1,weight:b.weight,listed:b.entries.some(e=>e.id===entry.id)}));
    const average=total ? samples.reduce((s,x)=>s+x.rank*x.weight,0)/total : 0;
    return {...entry,note:'',average,best:Math.min(...samples.map(x=>x.rank)),worst:Math.max(...samples.map(x=>x.rank)),disagreement:total ? Math.sqrt(samples.reduce((s,x)=>s+x.weight*(x.rank-average)**2,0)/total):0,coverage:samples.filter(x=>x.listed).length,analysts:valid.length};
  }).sort((a,b)=>a.average-b.average || a.id.localeCompare(b.id));
}