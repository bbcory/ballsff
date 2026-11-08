import { useEffect, useMemo, useState } from 'react';
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, RefreshCw, Search, Star, SlidersHorizontal, TrendingUp, ArrowUp, ArrowDown, Clock3 } from 'lucide-react';
import { ClaimSheet, clearsLabel, type ClaimTarget } from '@/components/league/claim-sheet';
import { SwipeActions } from '@/components/league/swipe-actions';
import { useServerFn } from '@tanstack/react-start';
import { toast } from 'sonner';
import { PageHeader } from '@/components/league/page-header';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import { useActiveLeague } from '@/lib/active-league';
import { invalidateRosterMove, leagueBundleQuery, leagueWatchlistQuery, playerPoolQuery } from '@/lib/engine-queries';
import { storedActiveLeagueId } from '@/lib/my-team-cache';
import { refreshPlayerFeed, rosterAddDrop, toggleWatchPlayer } from '@/lib/engine.functions';
import { marketRoster } from '@/lib/market-roster.functions';
import { risingAvailable } from '@/lib/market-roster';
import { setPendingAdd } from '@/lib/pending-add';
import { useOpenPlayer } from '@/lib/player-sheet';
import { logAction } from '@/lib/activity';
import { InjuryTag } from '@/components/league/injury-tag';
import { injuryInfo } from '@/lib/injury';
import { leagueAbbr, positionFilters, isDailySport } from '@/lib/fantasy-sports';
import { LoadingLine } from "@/components/loading";
import { haptic } from "@/lib/haptics";

export const Route = createFileRoute('/_league/players')({
  validateSearch: (s: Record<string, unknown>): { q?: string } => (typeof s['q'] === 'string' && s['q'] ? { q: s['q'].slice(0, 60) } : {}),
  head: () => ({ meta: [
    { title: 'Available Players & Rising Pickups — BB Sports' },
    { name: 'description', content: 'Find available fantasy pickups with projections, rankings, ESPN roster percentages and recent market movement.' },
    { property: 'og:title', content: 'Available Players & Rising Pickups — BB Sports' },
    { property: 'og:description', content: 'A league-specific pickup board with market ownership, rising players and compact filters.' },
    { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' },
  ] }),
  // Start the pickup board reads when the tab is touched, alongside the screen's code.
  loader: ({ context }) => {
    if (typeof window === 'undefined') return;
    const leagueId = storedActiveLeagueId();
    if (!leagueId) return;
    void context.queryClient.prefetchQuery(leagueBundleQuery(leagueId));
    void context.queryClient.prefetchQuery(leagueWatchlistQuery(leagueId));
    void context.queryClient.prefetchQuery(playerPoolQuery(leagueId, 'ALL', '', POOL_SIZE));
  },
  component: PlayersPage,
});

/** Matches the server cap: the top 800 by projection; search reaches everyone else. */
const POOL_SIZE = 800;

function PlayersPage() {
  const { activeLeagueId, activeLeague, isCommish } = useActiveLeague();
  // Remount controls when leagues change; never carry a baseball position into football.
  return <PickupBoard key={activeLeagueId ?? 'none'} leagueId={activeLeagueId} sport={activeLeague?.sport ?? 'nfl'} isCommish={isCommish} />;
}
function PickupBoard({ leagueId, sport, isCommish }: { leagueId: string | null; sport: string; isCommish: boolean }) {
  const [position, setPosition] = useState('ALL');
  const initialQ = Route.useSearch().q ?? '';
  const [query, setQuery] = useState(initialQ);
  const [status, setStatus] = useState(initialQ ? 'all' : 'available');
  const [sort, setSort] = useState('projection');
  const [health, setHealth] = useState('any');
  const [watchOnly, setWatchOnly] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [visibleCount, setVisibleCount] = useState(50);
  useEffect(() => setVisibleCount(50), [position, query, status, sort, health, watchOnly]);
  const [addingId, setAddingId] = useState<string | null>(null);
  const [claimTarget, setClaimTarget] = useState<ClaimTarget | null>(null);
  // Typing searches the whole player list on the server, not just the loaded top 800.
  const [remoteQ, setRemoteQ] = useState('');
  useEffect(() => { const t = setTimeout(() => setRemoteQ(query.trim()), 300); return () => clearTimeout(t); }, [query]);
  const openPlayer = useOpenPlayer();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const watchFn = useServerFn(toggleWatchPlayer);
  const addFn = useServerFn(rosterAddDrop);
  const marketFn = useServerFn(marketRoster);
  const bundle = useQuery(leagueBundleQuery(leagueId));
  const watch = useQuery(leagueWatchlistQuery(leagueId));
  // One complete pool; local filters/search do not repeatedly hit the player feeds.
  const pool = useQuery(playerPoolQuery(leagueId, 'ALL', '', POOL_SIZE));
  const remote = useQuery({ ...playerPoolQuery(leagueId, 'ALL', remoteQ, 60), enabled: Boolean(leagueId) && remoteQ.length >= 2 });
  const market = useQuery({ queryKey: ['market-roster', leagueId, sport], enabled: Boolean(leagueId), staleTime: 60 * 60 * 1000, retry: 1,
    queryFn: () => { if (!leagueId) throw new Error('Choose a league'); return marketFn({ data: { leagueId } }); } });
  const refresh = useMutation({ mutationFn: () => { if (!leagueId) throw new Error('Choose a league'); return refreshPlayerFeed({ data: { leagueId } }); },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['engine', 'pool'] }), onError: () => toast.error('Could not refresh players.') });
  const watchedIds = new Set((watch.data?.watchlist ?? []).map(w => w.playerId));
  const ownership = market.data?.players ?? {};
  const all = useMemo(() => {
    const base = pool.data?.players ?? [];
    const extra = remoteQ.length >= 2 ? (remote.data?.players ?? []) : [];
    if (!extra.length) return base;
    const seen = new Set(base.map(p => p.id));
    return [...base, ...extra.filter(p => !seen.has(p.id))];
  }, [pool.data, remote.data, remoteQ]);
  const teamNames = useMemo(() => new Map((bundle.data?.teams ?? []).map(t => [t.id, t.name])), [bundle.data]);
  const movers = risingAvailable(all, ownership);
  const activeCount = Number(status !== 'available') + Number(sort !== 'projection') + Number(health !== 'any') + Number(watchOnly);
  const players = all.filter(p => {
    const injured = Boolean(injuryInfo(p.injury));
    return (status === 'all' || (status === 'available' ? !p.ownedByTeamId : Boolean(p.ownedByTeamId)))
      && (position === 'ALL' || p.position.split('/').includes(position))
      && (!query.trim() || `${p.name} ${p.nflTeam}`.toLowerCase().includes(query.trim().toLowerCase()))
      && (!watchOnly || watchedIds.has(p.id))
      && (health === 'any' || (health === 'healthy' ? !injured : injured));
  }).sort((a, b) => {
    if (sort === 'rank') return Number(a.rank ?? 9999) - Number(b.rank ?? 9999);
    if (sort === 'roster') return (ownership[b.id]?.rostered ?? -1) - (ownership[a.id]?.rostered ?? -1);
    if (sort === 'rising') return (ownership[b.id]?.change ?? -Infinity) - (ownership[a.id]?.change ?? -Infinity);
    return Number(b.projected ?? 0) - Number(a.projected ?? 0);
  });
  function reset() { setStatus('available'); setSort('projection'); setHealth('any'); setWatchOnly(false); }
  async function toggleWatch(id: string) {
    if (!leagueId) return;
    try { await watchFn({ data: { leagueId, playerId: id } }); haptic('light'); await qc.invalidateQueries({ queryKey: ['engine', 'watchlist', leagueId] }); }
    catch { toast.error('Could not update your watchlist.'); }
  }
  async function addPlayer(playerId: string, playerName: string) {
    const teamId = bundle.data?.myTeamId;
    if (!leagueId || !teamId) { toast.error('You do not own a team in this league yet.'); return; }
    const target = all.find(p => p.id === playerId);
    // Players on waivers can't be added outright: open the claim form instead.
    if (target?.waiverUntil) { setClaimTarget({ id: playerId, name: playerName, position: target.position, team: target.nflTeam, waiverUntil: target.waiverUntil }); return; }
    if (target?.played) { toast.error(`${playerName} already played this week — locked until next week.`); return; }
    setAddingId(playerId);
    try {
      await addFn({ data: { leagueId, teamId, addPlayerId: playerId } });
      logAction('Player added', { player: playerName }); haptic("success"); toast.success(`${playerName} added to your team.`);
      await invalidateRosterMove(qc, leagueId);
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Could not add that player.';
      if (/roster is full/i.test(message)) {
        setPendingAdd({ leagueId, playerId, playerName }); toast.message(`Your roster is full — drop someone to add ${playerName}.`); void navigate({ to: '/roster' });
      } else toast.error(message);
    } finally { setAddingId(null); }
  }
  type Player = (typeof all)[number];
  function row(p: Player) {
    const entry = ownership[p.id];
    const change = entry?.change;
    const canAct = !p.ownedByTeamId && !p.played && Boolean(bundle.data?.myTeamId);
    return <SwipeActions key={p.id}
      right={canAct ? { label: p.waiverUntil ? 'Claim' : 'Add', icon: <Plus className="h-4 w-4" />, tone: 'bg-success/20 text-success', run: () => void addPlayer(p.id, p.name) } : null}
      left={{ label: watchedIds.has(p.id) ? 'Unwatch' : 'Watch', icon: <Star className="h-4 w-4" />, tone: 'bg-primary/15 text-primary', run: () => void toggleWatch(p.id) }}>
    <div className="flex items-center gap-1 border-b border-border/60 py-3 last:border-0">
      <Button variant="ghost" onClick={() => openPlayer(p.id)} className="h-auto min-w-0 flex-1 justify-start gap-2.5 whitespace-normal p-0 text-left hover:bg-transparent">
        <span data-headshot className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-surface-2">
          {p.headshot ? <img src={p.headshot} alt="" loading="lazy" className="h-full w-full object-cover" /> : <span className="text-xs text-muted-foreground">{p.position}</span>}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-x-1.5"><span className="text-sm font-semibold leading-tight">{p.name}</span><InjuryTag status={p.injury} />{p.waiverUntil && !p.ownedByTeamId && <WaiverBadge until={p.waiverUntil} />}</span>
          <span className="mt-0.5 block text-[11px] text-muted-foreground">{p.position} · {p.nflTeam || '—'} · Rank {p.rank && p.rank < 9999 ? p.rank : '—'}</span>
          <span className="mt-1 flex flex-wrap items-center gap-x-2 text-[11px] tabular-nums">
            <span className="text-muted-foreground">{entry ? `${entry.rostered.toFixed(1)}% rostered` : 'Roster % —'}</span>
            {change != null && change !== 0 && <span className={`inline-flex items-center gap-0.5 font-semibold ${change > 0 ? 'text-success' : 'text-destructive'}`}>{change > 0 ? <ArrowUp className="!h-3 !w-3" /> : <ArrowDown className="!h-3 !w-3" />}{Math.abs(change).toFixed(1)} pp</span>}
            {p.ownedByTeamId && <span className="text-muted-foreground">{teamNames.get(p.ownedByTeamId) ?? 'Rostered'}</span>}
          </span>
        </span>
      </Button>
      <div className="w-12 shrink-0 text-right">
        <div className="text-sm font-bold tabular-nums text-primary [html[data-design=premium]_&]:font-display [html[data-design=premium]_&]:text-[22px] [html[data-design=premium]_&]:font-normal [html[data-design=premium]_&]:leading-none [html[data-design=premium]_&]:text-foreground">{Number(p.projected ?? 0).toFixed(1)}</div>
        <div className="text-[9px] text-muted-foreground">{isDailySport(sport) ? 'Proj / game' : 'Proj / week'}</div>
        {p.played && p.scored != null && <div className="mt-0.5 text-[11px] font-bold tabular-nums text-foreground">{Number(p.scored).toFixed(1)}<span className="ml-0.5 text-[8px] font-semibold uppercase text-muted-foreground">scored</span></div>}
      </div>
      <div className="flex shrink-0 flex-col">
        {!p.ownedByTeamId && (p.played
          ? <span className="grid h-8 w-8 place-items-center text-[8px] font-bold uppercase text-muted-foreground" title={`${p.name} already played this week`}>Done</span>
          : <Button variant="ghost" size="icon" className="h-8 w-8 text-success [html[data-design=premium]_&]:rounded-lg [html[data-design=premium]_&]:bg-primary [html[data-design=premium]_&]:text-primary-foreground" title={p.waiverUntil ? `Claim ${p.name}` : `Add ${p.name}`} aria-label={p.waiverUntil ? `Claim ${p.name}` : `Add ${p.name}`} disabled={addingId === p.id || !bundle.data?.myTeamId} onClick={() => addPlayer(p.id, p.name)}><Plus /></Button>)}
        <Button variant="ghost" size="icon" className="h-8 w-8" title={watchedIds.has(p.id) ? 'Remove from watchlist' : 'Watch player'} aria-label={`${watchedIds.has(p.id) ? 'Unwatch' : 'Watch'} ${p.name}`} onClick={() => toggleWatch(p.id)}><Star className={watchedIds.has(p.id) ? 'fill-primary text-primary' : 'text-muted-foreground'} /></Button>
      </div>
    </div>
    </SwipeActions>;
  }
  // Rising pickups keep every fact from the full row, but on two tight lines instead of three.
  function risingRow(p: Player) {
    const entry = ownership[p.id];
    const change = entry?.change;
    return <div key={p.id} className="flex items-center gap-2 border-b border-border/60 py-1.5 last:border-0">
      <Button variant="ghost" onClick={() => openPlayer(p.id)} className="h-auto min-w-0 flex-1 justify-start gap-2 whitespace-normal p-0 text-left hover:bg-transparent">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-surface-2">
          {p.headshot ? <img src={p.headshot} alt="" loading="lazy" className="h-full w-full object-cover" /> : <span className="text-[9px] text-muted-foreground">{p.position}</span>}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5">
            <span className="truncate text-[13px] font-semibold leading-tight">{p.name}</span>
            <InjuryTag status={p.injury} />
            {p.waiverUntil && <WaiverBadge until={p.waiverUntil} />}
            <span className="shrink-0 text-[10px] text-muted-foreground">{p.position} · {p.nflTeam || '—'}</span>
          </span>
          <span className="block truncate text-[10px] leading-tight tabular-nums text-muted-foreground">
            {entry ? `${entry.rostered.toFixed(1)}% rostered` : 'Roster % —'}
            {change != null && change !== 0 && <span className={`ml-1 font-semibold ${change > 0 ? 'text-success' : 'text-destructive'}`}>{change > 0 ? '+' : '−'}{Math.abs(change).toFixed(1)} pp</span>}
            <span className="ml-1">Rank {p.rank && p.rank < 9999 ? p.rank : '—'}</span>
          </span>
        </span>
      </Button>
      <div className="w-9 shrink-0 text-right text-[13px] font-bold tabular-nums leading-tight text-primary">{Number(p.projected ?? 0).toFixed(1)}</div>
      {!p.ownedByTeamId && <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0 text-success" title={`Add or claim ${p.name}`} aria-label={`Add or claim ${p.name}`} disabled={addingId === p.id || !bundle.data?.myTeamId} onClick={() => addPlayer(p.id, p.name)}><Plus /></Button>}
    </div>;
  }
  return <div>
    <PageHeader eyebrow={`${leagueAbbr(sport)} · Pickup board`} title="Players" action={isCommish && sport === 'nfl' ? <Button variant="ghost" size="icon" title="Refresh players" aria-label="Refresh players" disabled={refresh.isPending} onClick={() => refresh.mutate()}><RefreshCw className={refresh.isPending ? 'animate-spin' : ''} /></Button> : null} />
    {sport === 'nfl' && <div className="-mt-1 mb-1 text-right"><Link to="/lab/waivers" className="text-[11px] font-semibold text-lab">Pickup advice in Lab ›</Link></div>}
    <div className="sticky top-0 z-20 flex gap-2 bg-background py-3">
      <div className="relative min-w-0 flex-1"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><Input value={query} aria-label="Search players" onChange={e => setQuery(e.target.value)} placeholder="Player or team…" className="h-11 bg-surface-2 pl-9" /></div>
      <Button variant={activeCount ? 'secondary' : 'outline'} className="h-11 px-3" onClick={() => setFiltersOpen(true)}><SlidersHorizontal /> Filters{activeCount > 0 ? ` (${activeCount})` : ''}</Button>
    </div>
    <div role="tablist" aria-label="Position" className="sticky top-[68px] z-10 -mx-1 flex gap-1.5 overflow-x-auto bg-background px-1 pb-2 [scrollbar-width:none]">
      {positionFilters(sport).map(v => <button key={v} type="button" role="tab" aria-selected={position === v} onClick={() => setPosition(v)} className={`h-8 shrink-0 rounded-full px-3.5 text-[12px] font-bold ${position === v ? 'bg-primary text-primary-foreground' : 'bg-surface-2 text-muted-foreground'}`}>{v === 'ALL' ? 'All' : v === 'DEF' ? 'D/ST' : v === 'TEAM_OFFENSE' ? 'Team' : v}</button>)}
    </div>
    {!query.trim() && status === 'available' && !watchOnly && <section className="border-b border-border pb-1 pt-3">
      <div className="flex items-center justify-between"><h2 className="flex items-center gap-1.5 text-[13px] font-semibold"><TrendingUp className="h-3.5 w-3.5 text-success" /> Rising pickups</h2><span className="text-[10px] text-muted-foreground">ESPN roster % · {isDailySport(sport) ? 'proj / game' : 'proj / week'}</span></div>
      {market.isLoading ? <LoadingLine className="py-3 text-xs text-muted-foreground">Loading roster trends…</LoadingLine> : movers.length ? movers.map(p => risingRow(p)) : <p className="py-3 text-xs text-muted-foreground">{market.isError || !market.data?.updatedAt ? 'ESPN roster trends aren\'t available right now — the list below is sorted by projection.' : 'No free agents here are being added more on ESPN this week. Browse the available players below, sorted by projection.'}</p>}
    </section>}
    <div className="flex items-center justify-between gap-2 pb-1 pt-4"><h2 className="text-sm font-semibold">{watchOnly ? 'Watchlist' : status === 'available' ? 'Available players' : status === 'rostered' ? 'Rostered players' : 'All players'} {!pool.isLoading && <span className="ml-1 text-xs font-normal text-muted-foreground">{players.length}</span>}</h2><span className="text-[10px] text-muted-foreground">{position !== 'ALL' ? `${position} · ` : ''}{({ projection: 'Projection', rank: 'Rank', roster: 'Roster %', rising: 'Rising' } as Record<string, string>)[sort]}</span></div>
    <p className="mb-1 text-[10px] text-muted-foreground">{market.data?.updatedAt ? `ESPN roster % · ${market.data.stale ? 'last saved' : 'updated'} ${new Date(market.data.updatedAt).toLocaleDateString()} · change in percentage points` : 'ESPN roster % · — where unavailable'}</p>
    {pool.data?.feedError && <p className="py-2 text-xs text-muted-foreground">Player feed is stale — last saved data shown.</p>}
    {pool.isLoading ? <LoadingLine className="py-12 text-center text-sm text-muted-foreground">Loading players…</LoadingLine> : pool.isError ? <div className="py-10 text-center"><p className="mb-3 text-sm text-muted-foreground">Could not load players.</p><Button variant="outline" onClick={() => pool.refetch()}>Retry</Button></div> : !players.length ? <div className="mx-auto max-w-xs py-10 text-center">{!all.length ? <><p className="text-sm font-semibold">No player list yet</p><p className="mb-3 mt-1 text-xs text-muted-foreground">The player feed for this league hasn't loaded. Try again in a minute, or ask your commissioner to refresh players.</p><Button variant="outline" onClick={() => pool.refetch()}>Try again</Button></> : (activeCount > 0 || query.trim()) ? <><p className="text-sm font-semibold">No players match your search or filters</p><p className="mb-3 mt-1 text-xs text-muted-foreground">Clear them to see the full list.</p><Button variant="outline" onClick={() => { reset(); setQuery(''); }}>Clear filters</Button></> : <><p className="text-sm font-semibold">Every player is on a team</p><p className="mb-3 mt-1 text-xs text-muted-foreground">This league has no free agents right now. Check Waivers for players being released, or ask your commissioner about roster sizes.</p><div className="flex justify-center gap-2"><Button variant="outline" asChild><Link to="/waivers">Waivers</Link></Button><Button variant="ghost" onClick={() => setStatus('all')}>Show all players</Button></div></>}</div> : players.slice(0, visibleCount).map(p => row(p))}
    {players.length > visibleCount && <Button variant="outline" className="my-4 w-full" onClick={() => setVisibleCount(n => n + 50)}>Show more players</Button>}
    <Sheet open={filtersOpen} onOpenChange={setFiltersOpen}><SheetContent side="bottom" className="max-h-[85dvh] overflow-y-auto pb-10"><SheetHeader><SheetTitle>Player filters</SheetTitle><SheetDescription>{leagueAbbr(sport)} · {players.length} matching players</SheetDescription></SheetHeader>
      <div className="mt-5 space-y-5">
        <fieldset><legend className="mb-2 text-xs font-semibold text-muted-foreground">Roster status</legend><div className="flex flex-wrap gap-2">{([['available', 'Available'], ['all', 'All'], ['rostered', 'Rostered']] as const).map(([v, label]) => <Button key={v} size="sm" variant={status === v ? 'default' : 'outline'} onClick={() => setStatus(v)}>{label}</Button>)}</div></fieldset>
        <label className="block text-xs font-semibold text-muted-foreground">Sort by<select aria-label="Sort players" className="mt-2 h-11 w-full rounded-md border border-border bg-surface-2 px-3 text-sm text-foreground" value={sort} onChange={e => setSort(e.target.value)}><option value="projection">Highest projection</option><option value="rank">Best rank</option><option value="roster">Most rostered</option><option value="rising">Largest roster increase</option></select></label>
        <fieldset><legend className="mb-2 text-xs font-semibold text-muted-foreground">Injury status</legend><div className="flex gap-2">{([['any', 'Any'], ['healthy', 'Healthy'], ['injured', 'Injured']] as const).map(([v, label]) => <Button key={v} size="sm" variant={health === v ? 'default' : 'outline'} onClick={() => setHealth(v)}>{label}</Button>)}</div></fieldset>
        <label className="flex items-center gap-3 text-sm"><input type="checkbox" className="h-4 w-4 accent-primary" checked={watchOnly} onChange={e => setWatchOnly(e.target.checked)} />Watchlist only</label>
        <div className="flex gap-2"><Button variant="outline" className="flex-1" onClick={reset}>Reset</Button><Button className="flex-1" onClick={() => setFiltersOpen(false)}>Show players</Button></div>
      </div>
    </SheetContent></Sheet>
    <ClaimSheet leagueId={leagueId} player={claimTarget} onOpenChange={(o) => { if (!o) setClaimTarget(null); }} />
  </div>;
}

function WaiverBadge({ until }: { until: string }) {
  return <span className="inline-flex shrink-0 items-center gap-0.5 rounded bg-warning/15 px-1 text-[9px] font-bold uppercase leading-4 text-warning" title={`On waivers until ${clearsLabel(until)}`}><Clock3 className="!h-2.5 !w-2.5" />W · {clearsLabel(until)}</span>;
}
