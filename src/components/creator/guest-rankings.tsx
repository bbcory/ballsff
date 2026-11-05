import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { getGuestLab } from '@/lib/guest-lab.functions';
import { SCORING_PRESETS } from '@/lib/lab';
import { Button } from '@/components/ui/button';
import { BrandLogo } from '@/components/brand-logo';
import { ApprovedRankings } from './approved-rankings';
import { LoadingLine } from "@/components/loading";

export function GuestRankings() {
  const [preset,setPreset]=useState<'ppr'|'half'|'std'|'sf'|'tep'>('ppr');
  const [kind,setKind]=useState<'week'|'ros'>('ros');
  const snapshot=useQuery({queryKey:['guest-lab',preset],queryFn:()=>getGuestLab({data:{preset}}),staleTime:60_000});
  return <main className="creator-hub min-h-screen px-4 py-8"><div className="mx-auto max-w-4xl"><header className="flex items-center justify-between gap-3 border-b border-border pb-5"><div className="flex items-center gap-3"><BrandLogo/><h1 className="text-3xl">BB Sports rankings</h1></div><Button asChild variant="outline"><Link to="/login">Sign in</Link></Button></header><div className="my-5 flex flex-wrap gap-3"><select aria-label="Public ranking scoring" value={preset} onChange={e=>setPreset(e.target.value as typeof preset)} className="h-10 rounded-md border border-border bg-surface px-3">{SCORING_PRESETS.map(s=><option key={s.key} value={s.key}>{s.label}</option>)}</select><div className="flex gap-2"><Button variant={kind==='ros'?'default':'outline'} onClick={()=>setKind('ros')}>Rest of season</Button><Button variant={kind==='week'?'default':'outline'} onClick={()=>setKind('week')}>Weekly</Button></div></div>{snapshot.data?<ApprovedRankings key={`${kind}:${preset}`} season={snapshot.data.pool.season} week={snapshot.data.pool.week} kind={kind} preset={preset} publicOnly/>:snapshot.isError?<div role="alert">Rankings unavailable.<Button variant="link" onClick={()=>void snapshot.refetch()}>Retry</Button></div>:<LoadingLine className="py-12 text-muted-foreground">Opening rankings…</LoadingLine>}</div></main>;
}