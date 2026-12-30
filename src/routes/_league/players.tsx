import { useEffect, useMemo, useState } from 'react';
import { timeSave } from '@/lib/speed-marks';
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, RefreshCw, Search, Star, SlidersHorizontal, TrendingUp, ArrowUp, ArrowDown, Clock3, Lock, Users, X } from 'lucide-react';
import { ClaimSheet, clearsLabel, type ClaimTarget } from '@/components/league/claim-sheet';
import { SwipeActions } from '@/components/league/swipe-actions';
import { useServerFn } from '@tanstack/react-start';
import { toast } from 'sonner';
import { PageHeader } from '@/components/league/page-header';
import { ShortcutChips } from '@/components/league/league-pulse';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import { useActiveLeague } from '@/lib/active-league';
import { nextWaiverClear, stillOnWaivers } from '@/lib/waiver-rules';
import { leagueBundleQuery, leagueWatchlistQuery, playerPoolQuery } from '@/lib/engine-queries';
import { storedActiveLeagueId } from '@/lib/my-team-cache';
import { refreshPlayerFeed, toggleWatchPlayer } from '@/lib/engine.functions';
import { marketRoster } from '@/lib/market-roster.functions';
import { risingAvailable } from '@/lib/market-roster';
import { useOpenPlayer } from '@/lib/player-sheet';
import { InjuryTag } from '@/components/league/injury-tag';
import { injuryInfo } from '@/lib/injury';
import { leagueAbbr, positionFilters } from '@/lib/fantasy-sports';
import { LoadingLine } from "@/components/loading";
import { useAddPlayer, dropChoicesQuery } from "@/components/league/add-player-flow";
import { LeagueWireStrip, LeagueWireSheet } from "@/components/league/league-wire";
import { haptic } from "@/lib/haptics";
import { gameTag, splitByPlayed } from "@/lib/player-game";

export const Route = createFileRoute('/_league/players')({
  validateSearch: (s: Record<string, unknown>): { q?: string; wire?: number; find?: number } => ({
    ...(s['find'] === 1 || s['find'] === '1' ? { find: 1 } : {}),
    ...(typeof s['q'] === 'string' && s['q'] ? { q: s['q'].slice(0, 60) } : {}),
    ...(s['wire'] === 1 || s['wire'] === '1' ? { wire: 1 } : {}),
  }),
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
  const search = Route.useSearch();
  const initialQ = search.q ?? '';
  const [wireOpen, setWireOpen] = useState(Boolean(search.wire));
  const [query, setQuery] = useState(initialQ);
  const [status, setStatus] = useState(initialQ ? 'all' : 'available');
  const [sort, setSort] = useState('projection');
  const [health, setHealth] = useState('any');
  const [watchOnly, setWatchOnly] = useState(false);
  // More filters (Nov 24, 2026): pro team, fantasy team, waiver state, experience, playing this week, minimum projection.
  const [proTeam, setProTeam] = useState('ALL');
  const [owner, setOwner] = useState('ALL');
  const [wire, setWire] = useState<'any' | 'free' | 'waivers'>('any');
  const [exp, setExp] = useState<'any' | 'rookie' | 'young' | 'vet'>('any');
  const [playingOnly, setPlayingOnly] = useState(false);
  // Which part of the week's slate to list: everyone, players whose game hasn't started, or players whose game has.
  const [slate, setSlate] = useState<'all' | 'upcoming' | 'played'>('all');
  const [minProj, setMinProj] = useState(0);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [visibleCount, setVisibleCount] = useState(50);
  useEffect(() => setVisibleCount(50), [position, query, status, sort, health, watchOnly, proTeam, owner, wire, exp, playingOnly, minProj, slate]);
  const { addPlayer: runAdd, busyId: addingId } = useAddPlayer();
  const [claimTarget, setClaimTarget] = useState<ClaimTarget | null>(null);
  // Typing searches the whole player list on the server, not just the loaded top 800.
  const [remoteQ, setRemoteQ] = useState('');
  useEffect(() => { const t = setTimeout(() => setRemoteQ(query.trim()), 300); return () => clearTimeout(t); }, [query]);
  const openPlayer = useOpenPlayer();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const watchFn = useServerFn(toggleWatchPlayer);
  const marketFn = useServerFn(marketRoster);
  const bundle = useQuery(leagueBundleQuery(leagueId));
  // Know ahead of time whether the roster is full, so a full roster opens the drop picker instantly.
  useQuery(dropChoicesQuery(leagueId, bundle.data?.myTeamId ?? null));
  const watch = useQuery(leagueWatchlistQuery(leagueId));
  // One complete pool; local filters/search do not repeatedly hit the player feeds.
  const pool = useQuery(playerPoolQuery(leagueId, 'ALL', '', POOL_SIZE));
  const remote = useQuery({ ...playerPoolQuery(leagueId, 'ALL', remoteQ, 60), enabled: Boolean(leagueId) && remoteQ.length >= 2 });
  const market = useQuery({ queryKey: ['market-roster', leagueId, sport], enabled: Boolean(leagueId), staleTime: 60 * 60 * 1000, retry: 1,
    queryFn: () => { if (!leagueId) throw new Error('Choose a league'); return marketFn({ data: { leagueId } }); } });
  const refresh = useMutation({ mutationFn: () => { if (!leagueId) throw new Error('Choose a league'); return refreshPlayerFeed({ data: { leagueId } }); },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['engine', 'pool'] }), onError: () => toast.error('Could not refresh players.') });
  // The star flips the moment it is tapped (kept here, on this screen only, until the server's list is back).
  const [starOverride, setStarOverride] = useState<Record<string, boolean>>({});
  const watchedIds = new Set((watch.data?.watchlist ?? []).map(w => w.playerId));
  for (const [id, on] of Object.entries(starOverride)) { if (on) watchedIds.add(id); else watchedIds.delete(id); }
  const ownership = market.data?.players ?? {};
  // A waiver time that has passed is no waiver (Dec 30, 2026, Cory: "it says on waivers Wed 6:00 AM but that's already
  // passed"). The list on screen can be a saved copy or one fetched before the clear; the tag and the Claim button used
  // to read the time as it was. `clock` moves when the next time passes, and the list is asked for again then.
  const [clock, setClock] = useState(() => Date.now());
  const all = useMemo(() => {
    const base = pool.data?.players ?? [];
    const extra = remoteQ.length >= 2 ? (remote.data?.players ?? []) : [];
    const seen = new Set(base.map(p => p.id));
    const list = extra.length ? [...base, ...extra.filter(p => !seen.has(p.id))] : base;
    return list.some(p => p.waiverUntil && !stillOnWaivers(p.waiverUntil, clock)) ? list.map(p => (p.waiverUntil && !stillOnWaivers(p.waiverUntil, clock) ? { ...p, waiverUntil: null } : p)) : list;
  }, [pool.data, remote.data, remoteQ, clock]);
  const nextClear = useMemo(() => nextWaiverClear((pool.data?.players ?? []).map(p => p.waiverUntil), clock), [pool.data, clock]);
  useEffect(() => {
    if (nextClear === null) return;
    const t = setTimeout(() => { setClock(Date.now()); void qc.invalidateQueries({ queryKey: ['engine', 'pool', leagueId] }); }, Math.min(Math.max(nextClear - Date.now(), 0) + 1500, 2_000_000_000));
    return () => clearTimeout(t);
  }, [nextClear, leagueId, qc]);
  // Coming back to the app after a clear: the timer above may not have run while the phone slept.
  useEffect(() => {
    const wake = () => { if (document.visibilityState === 'visible') setClock(Date.now()); };
    document.addEventListener('visibilitychange', wake);
    return () => document.removeEventListener('visibilitychange', wake);
  }, []);
  const teamNames = useMemo(() => new Map((bundle.data?.teams ?? []).map(t => [t.id, t.name])), [bundle.data]);
  const movers = risingAvailable(all, ownership);
  const presentPositions = useMemo(() => new Set(all.flatMap(p => p.position.split('/'))), [all]);
  // Typing a name searches EVERY player, rostered or not: the point is to see who has him.
  const searching = query.trim().length >= 2;
  const myTeamId = bundle.data?.myTeamId ?? null;
  const proTeams = useMemo(() => [...new Set(all.map(p => p.nflTeam).filter(Boolean))].sort(), [all]);
  const hasExp = useMemo(() => all.some(p => typeof p.yearsExp === 'number'), [all]);
  const nowMs = Date.now();
  const activeCount = Number(status !== 'available') + Number(sort !== 'projection') + Number(health !== 'any') + Number(watchOnly)
    + Number(proTeam !== 'ALL') + Number(owner !== 'ALL') + Number(wire !== 'any') + Number(exp !== 'any') + Number(playingOnly) + Number(minProj > 0);
  const players = all.filter(p => {
    const injured = Boolean(injuryInfo(p.injury));
    const onWaivers = Boolean(p.waiverUntil && Date.parse(p.waiverUntil) > nowMs);
    const yrs = typeof p.yearsExp === 'number' ? p.yearsExp : null;
    return (searching || status === 'all' || (status === 'available' ? !p.ownedByTeamId : Boolean(p.ownedByTeamId)))
      && (proTeam === 'ALL' || p.nflTeam === proTeam)
      && (owner === 'ALL' || (owner === 'mine' ? p.ownedByTeamId === myTeamId : p.ownedByTeamId === owner))
      && (wire === 'any' || (!p.ownedByTeamId && (wire === 'waivers' ? onWaivers : !onWaivers)))
      && (exp === 'any' || (yrs !== null && (exp === 'rookie' ? yrs === 0 : exp === 'young' ? yrs <= 2 : yrs >= 3)))
      && (!playingOnly || Number(p.projected ?? 0) > 0)
      && (minProj <= 0 || Number(p.projected ?? 0) >= minProj)
      && (position === 'ALL' || p.position.split('/').includes(position))
      && (!query.trim() || `${p.name} ${p.nflTeam}`.toLowerCase().includes(query.trim().toLowerCase()))
      && (!watchOnly || watchedIds.has(p.id))
      && (health === 'any' || (health === 'healthy' ? !injured : injured));
  }).sort((a, b) => {
    if (sort === 'rank') return Number(a.rank ?? 9999) - Number(b.rank ?? 9999);
    if (sort === 'roster') return (ownership[b.id]?.rostered ?? -1) - (ownership[a.id]?.rostered ?? -1);
    if (sort === 'rising') return (ownership[b.id]?.change ?? -Infinity) - (ownership[a.id]?.change ?? -Infinity);
    if (sort === 'scored') return Number(b.scored ?? -1) - Number(a.scored ?? -1);
    if (sort === 'name') return a.name.localeCompare(b.name);
    if (sort === 'team') return (a.nflTeam || 'ZZZ').localeCompare(b.nflTeam || 'ZZZ') || Number(b.projected ?? 0) - Number(a.projected ?? 0);
    return Number(b.projected ?? 0) - Number(a.projected ?? 0);
  });
  function reset() {
    setStatus('available'); setSort('projection'); setHealth('any'); setWatchOnly(false);
    setProTeam('ALL'); setOwner('ALL'); setWire('any'); setExp('any'); setPlayingOnly(false); setMinProj(0);
  }
  async function toggleWatch(id: string) {
    if (!leagueId) return;
    const want = !watchedIds.has(id);
    const clear = () => setStarOverride((cur) => { const next = { ...cur }; delete next[id]; return next; });
    setStarOverride((cur) => ({ ...cur, [id]: want }));
    haptic('light');
    try { await timeSave('Watchlist star', watchFn({ data: { leagueId, playerId: id } })); await qc.invalidateQueries({ queryKey: ['engine', 'watchlist', leagueId] }); }
    catch { toast.error('Could not update your watchlist. The star was put back.'); }
    finally { clear(); }
  }
  async function addPlayer(playerId: string, playerName: string) {
    const teamId = bundle.data?.myTeamId;
    if (!leagueId || !teamId) { toast.error('You do not own a team in this league yet.'); return; }
    const target = all.find(p => p.id === playerId);
    // Players on waivers can't be added outright: open the claim form instead.
    if (target?.waiverUntil) { setClaimTarget({ id: playerId, name: playerName, position: target.position, team: target.nflTeam, waiverUntil: target.waiverUntil }); return; }
    if (target?.played) { toast.error(`${playerName} already played this week — locked until next week.`); return; }
    // Room on the roster: added on the spot. Full: your roster opens to pick a drop (or Cancel).
    await runAdd({ leagueId, teamId, player: { id: playerId, name: playerName, position: target?.position ?? '', team: target?.nflTeam ?? '', headshot: target?.headshot ?? null } });
  }
  type Player = (typeof all)[number];
  function row(p: Player) {
    const entry = ownership[p.id];
    const change = entry?.change;
    // A free agent whose game started can't be added, but once he's on waivers he can be claimed (same as his player card).
    const claimable = Boolean(p.waiverUntil);
    const canAct = !p.ownedByTeamId && (!p.played || claimable) && Boolean(bundle.data?.myTeamId);
    const tag = sport === 'nfl' && p.game !== undefined ? gameTag(p.game) : null;
    const done = tag?.state === 'final';
    const watched = watchedIds.has(p.id);
    return <SwipeActions key={p.id}
      right={canAct ? { label: p.waiverUntil ? 'Claim' : 'Add', icon: <Plus className="h-4 w-4" />, tone: 'bg-success/20 text-success', run: () => void addPlayer(p.id, p.name) } : null}
      left={{ label: watched ? 'Unwatch' : 'Watch', icon: <Star className="h-4 w-4" />, tone: 'bg-primary/15 text-primary', run: () => void toggleWatch(p.id) }}>
    <div className="flex items-center gap-3 border-b border-border/50 py-2.5 last:border-0">
      <button type="button" onClick={() => openPlayer(p.id)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
        <span data-headshot className={`relative flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 bg-surface-2 ${POS_RING[p.position] ?? 'border-border'}`}>
          {p.headshot ? <img decoding="async" src={p.headshot} alt="" loading="lazy" className={`h-full w-full object-cover ${done ? 'opacity-60 grayscale' : ''}`} /> : <span className="text-[10px] font-bold text-muted-foreground">{p.position === 'DEF' ? (p.nflTeam || 'DEF') : p.position}</span>}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5">
            <span className={`truncate text-[15px] font-semibold leading-tight ${done ? 'text-foreground/70' : ''}`}>{p.name}</span>
            <InjuryTag status={p.injury} />
          </span>
          <span className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[11px] text-muted-foreground">
            <span className={`font-bold ${POS_TEXT[p.position] ?? ''}`}>{p.position === 'DEF' ? 'D/ST' : p.position}</span>
            <span>{p.nflTeam || 'FA'}</span>
            {tag && p.nflTeam ? <MatchupTag tag={tag} /> : p.rank && p.rank < 9999 ? <span className="tabular-nums">· #{p.rank}</span> : null}
            {p.ownedByTeamId && !searching && <span className="truncate">· {teamNames.get(p.ownedByTeamId) ?? 'Rostered'}</span>}
          </span>
          {searching && <span className="mt-1 flex items-center gap-1 text-[11px] font-bold">
            {p.ownedByTeamId
              ? <span className={`inline-flex max-w-full items-center gap-1 truncate rounded-full px-2 py-0.5 ${p.ownedByTeamId === myTeamId ? 'bg-primary/15 text-primary' : 'bg-surface-2 text-foreground'}`}><Users className="!h-3 !w-3 shrink-0" /><span className="truncate">{p.ownedByTeamId === myTeamId ? 'On your team' : teamNames.get(p.ownedByTeamId) ?? 'Rostered'}</span></span>
              : <span className="inline-flex items-center rounded-full bg-success/15 px-2 py-0.5 text-success">{p.waiverUntil ? 'On waivers' : 'Free agent'}</span>}
          </span>}
          {/* Waiver time sits on the bottom line so it never squeezes the name. */}
          {(entry || (change != null && change !== 0) || (tag && p.rank && p.rank < 9999) || (p.waiverUntil && !p.ownedByTeamId)) && <span className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px] tabular-nums text-muted-foreground">
            {p.waiverUntil && !p.ownedByTeamId && <WaiverBadge until={p.waiverUntil} />}
            {tag && p.nflTeam && p.rank && p.rank < 9999 ? <span>#{p.rank}{entry ? ' ·' : ''}</span> : null}
            {entry && <span>{entry.rostered.toFixed(0)}% rostered</span>}
            {change != null && change !== 0 && <span className={`inline-flex items-center rounded px-1 font-bold ${change > 0 ? 'bg-success/15 text-success' : 'bg-destructive/15 text-destructive'}`}>{change > 0 ? <ArrowUp className="!h-2.5 !w-2.5" /> : <ArrowDown className="!h-2.5 !w-2.5" />}{Math.abs(change).toFixed(1)}</span>}
          </span>}
        </span>
      </button>
      {/* Fixed right column: projection, then add / claim. Lines up on every row. */}
      <div className="flex shrink-0 items-center gap-2">
        <button type="button" onClick={() => toggleWatch(p.id)} aria-label={`${watched ? 'Unwatch' : 'Watch'} ${p.name}`} className="grid h-8 w-6 place-items-center">
          <Star className={`h-4 w-4 ${watched ? 'fill-primary text-primary' : 'text-muted-foreground/50'}`} />
        </button>
        {/* Game started: the big number is what he scored; the projection drops to the small line. */}
        <div className="w-12 text-right">
          <div className={`text-[17px] font-bold leading-none tabular-nums [html[data-design=premium]_&]:font-display [html[data-design=premium]_&]:text-[20px] [html[data-design=premium]_&]:font-normal ${p.played ? (done ? 'text-foreground/80' : 'text-success') : 'text-foreground'}`}>{p.played ? (p.scored != null ? Number(p.scored).toFixed(1) : '—') : Number(p.projected ?? 0).toFixed(1)}</div>
          <div className={`mt-0.5 text-[9px] font-bold uppercase tracking-wide ${p.played ? (done ? 'text-muted-foreground' : 'text-success') : 'text-muted-foreground'}`}>{p.played ? 'pts' : 'proj'}</div>
          {p.played && <div className="mt-0.5 whitespace-nowrap text-[9px] tabular-nums text-muted-foreground/80">proj {Number(p.projected ?? 0).toFixed(1)}</div>}
        </div>
        <div className="w-9">
          {p.ownedByTeamId && searching && <Link to="/roster" search={{ team: p.ownedByTeamId } as never} aria-label={`Open ${teamNames.get(p.ownedByTeamId) ?? 'that team'}'s roster`} title="Open that team" className="grid h-9 w-9 place-items-center rounded-full border border-border bg-surface-2 text-muted-foreground"><Users className="h-4 w-4" /></Link>}
          {!p.ownedByTeamId && (p.played && !claimable
            ? <span className="grid h-9 w-9 place-items-center rounded-full border border-border/60 text-muted-foreground/70" title={`${p.name}'s game has started. He can't be added this week.`} aria-label="Locked: his game has started"><Lock className="h-3.5 w-3.5" /></span>
            : <Button size="icon" className={`h-9 w-9 rounded-full ${p.waiverUntil ? 'bg-warning text-background hover:bg-warning/90' : 'bg-primary text-primary-foreground'}`} title={p.waiverUntil ? `Claim ${p.name}` : `Add ${p.name}`} aria-label={p.waiverUntil ? `Claim ${p.name}` : `Add ${p.name}`} disabled={addingId === p.id || !bundle.data?.myTeamId} onClick={() => addPlayer(p.id, p.name)}><Plus className="h-4 w-4" /></Button>)}
        </div>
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
          {p.headshot ? <img decoding="async" src={p.headshot} alt="" loading="lazy" className="h-full w-full object-cover" /> : <span className="text-[9px] text-muted-foreground">{p.position}</span>}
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

    <ShortcutChips keys={['waivers', 'trade-calc', 'watchlist', 'dynasty-rankings']} className="mt-1" />

    <div className="sticky top-0 z-20 flex gap-2 bg-background py-3">
      <div className="relative min-w-0 flex-1"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><Input value={query} aria-label="Search any player" onChange={e => setQuery(e.target.value)} placeholder="Search any player: see who has him" autoFocus={Boolean(search.find)} className="h-11 bg-surface-2 pl-9 pr-9" />{query && <button type="button" aria-label="Clear search" onClick={() => setQuery('')} className="absolute right-1 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center text-muted-foreground"><X className="h-4 w-4" /></button>}</div>
      <Button variant={activeCount ? 'secondary' : 'outline'} className="h-11 px-3" onClick={() => setFiltersOpen(true)}><SlidersHorizontal /> Filters{activeCount > 0 ? ` (${activeCount})` : ''}</Button>
    </div>
    <div role="tablist" aria-label="Position" className="sticky top-[68px] z-10 -mx-1 flex gap-1.5 overflow-x-auto bg-background px-1 pb-2 [scrollbar-width:none]">
      {positionFilters(sport).filter(v => v === 'ALL' || !all.length || presentPositions.has(v)).map(v => <button key={v} type="button" role="tab" aria-selected={position === v} onClick={() => setPosition(v)} className={`h-8 shrink-0 rounded-full px-3.5 text-[12px] font-bold ${position === v ? 'bg-primary text-primary-foreground' : 'bg-surface-2 text-muted-foreground'}`}>{v === 'ALL' ? 'All' : v === 'DEF' ? 'D/ST' : v === 'TEAM_OFFENSE' ? 'Team' : v}</button>)}
    </div>
    {/* League wire: the latest pickups in this league; tap for the full list. */}
    {!query.trim() && !watchOnly && <LeagueWireStrip leagueId={leagueId} teamNames={teamNames} onOpen={() => setWireOpen(true)} />}
    {/* Rising pickups: only when there are some. */}
    {!query.trim() && status === 'available' && !watchOnly && movers.length > 0 && <section className="mt-2 rounded-2xl border border-success/25 bg-success/[0.06] px-3 pb-1 pt-2.5">
      <div className="flex items-center justify-between"><h2 className="flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-wide text-success"><TrendingUp className="h-3.5 w-3.5" /> Rising on ESPN</h2>{sport === 'nfl' && <Link to="/lab/waivers" className="text-[11px] font-semibold text-lab">Pickup advice ›</Link>}</div>
      {movers.map(p => risingRow(p))}
    </section>}
    <div className="flex items-end justify-between gap-2 pb-1 pt-4">
      <h2 className="text-[12px] font-bold uppercase tracking-wide">{searching ? 'Every player' : watchOnly ? 'Watchlist' : status === 'available' ? 'Available' : status === 'rostered' ? 'Rostered' : 'All players'} {!pool.isLoading && <span className="ml-1 font-semibold text-muted-foreground">{players.length}</span>}</h2>
      <span className="text-right text-[10px] leading-tight text-muted-foreground">Sorted by {({ projection: 'projection', rank: 'rank', roster: 'roster %', rising: 'rising', scored: 'points this week', team: 'team', name: 'name' } as Record<string, string>)[sort]}{market.data?.updatedAt ? <><br />ESPN roster % · {new Date(market.data.updatedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</> : null}</span>
    </div>
    {pool.data?.feedError && <p className="py-2 text-xs text-muted-foreground">Player feed is stale — last saved data shown.</p>}
    {pool.isLoading ? <LoadingLine className="py-12 text-center text-sm text-muted-foreground">Loading players…</LoadingLine> : pool.isError ? <div className="py-10 text-center"><p className="mb-3 text-sm text-muted-foreground">Could not load players.</p><Button variant="outline" onClick={() => pool.refetch()}>Retry</Button></div> : !players.length ? <div className="mx-auto max-w-xs py-10 text-center">{!all.length ? <><p className="text-sm font-semibold">No player list yet</p><p className="mb-3 mt-1 text-xs text-muted-foreground">The player feed for this league hasn't loaded. Try again in a minute, or ask your commissioner to refresh players.</p><Button variant="outline" onClick={() => pool.refetch()}>Try again</Button></> : (activeCount > 0 || query.trim()) ? <><p className="text-sm font-semibold">No players match your search or filters</p><p className="mb-3 mt-1 text-xs text-muted-foreground">Clear them to see the full list.</p><Button variant="outline" onClick={() => { reset(); setQuery(''); }}>Clear filters</Button></> : <><p className="text-sm font-semibold">Every player is on a team</p><p className="mb-3 mt-1 text-xs text-muted-foreground">This league has no free agents right now. Check Waivers for players being released, or ask your commissioner about roster sizes.</p><div className="flex justify-center gap-2"><Button variant="outline" asChild><Link to="/waivers">Waivers</Link></Button><Button variant="ghost" onClick={() => setStatus('all')}>Show all players</Button></div></>}</div> : (() => {
      // Still-to-play players first, then everyone whose game started, each group in the chosen order.
      // The switch above the list jumps straight to either group (Dec 7, 2026: the played group sat
      // under hundreds of upcoming players, so there was no real way to get to it).
      const split = splitByPlayed(players);
      const canSwitch = sport === 'nfl' && !searching && split.upcoming.length > 0 && split.played.length > 0;
      if (!canSwitch) return players.slice(0, visibleCount).map(p => row(p));
      const seg = (v: 'all' | 'upcoming' | 'played', label: string, count: number) => (
        <button key={v} type="button" role="tab" aria-selected={slate === v} onClick={() => setSlate(v)} className={`h-8 min-w-0 flex-1 rounded-lg px-1 text-[11px] font-bold ${slate === v ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground'}`}>
          {label} <span className="font-semibold tabular-nums text-muted-foreground">{count}</span>
        </button>
      );
      const tabs = <div role="tablist" aria-label="Game status" className="mb-1 flex gap-1 rounded-xl border border-border bg-surface-2 p-1">
        {seg('all', 'All', players.length)}{seg('upcoming', 'Still to play', split.upcoming.length)}{seg('played', 'Started or final', split.played.length)}
      </div>;
      if (slate !== 'all') {
        const list = slate === 'upcoming' ? split.upcoming : split.played;
        return <>{tabs}{list.slice(0, visibleCount).map(p => row(p))}</>;
      }
      if (sort === 'scored') return <>{tabs}{players.slice(0, visibleCount).map(p => row(p))}</>;
      const shown = [...split.upcoming, ...split.played].slice(0, visibleCount);
      const firstPlayed = shown.findIndex(p => p.played);
      return <>
        {tabs}
        <GroupLabel tone="next" count={split.upcoming.length}>Still to play</GroupLabel>
        {shown.map((p, i) => i === firstPlayed
          ? [<GroupLabel key="played-label" tone="done" count={split.played.length}>Game started or final</GroupLabel>, row(p)]
          : row(p))}
      </>;
    })()}
    {(slate === 'all' || sport !== 'nfl' || searching ? players.length : players.filter(p => (slate === 'played') === Boolean(p.played)).length) > visibleCount && <Button variant="outline" className="my-4 w-full" onClick={() => setVisibleCount(n => n + 50)}>Show more players</Button>}
    <Sheet open={filtersOpen} onOpenChange={setFiltersOpen}><SheetContent side="bottom" className="max-h-[85dvh] overflow-y-auto pb-10"><SheetHeader><SheetTitle>Player filters</SheetTitle><SheetDescription>{leagueAbbr(sport)} · {players.length} matching players</SheetDescription></SheetHeader>
      <div className="mt-5 space-y-5">
        <fieldset><legend className="mb-2 text-xs font-semibold text-muted-foreground">Roster status</legend><div className="flex flex-wrap gap-2">{([['available', 'Available'], ['all', 'All'], ['rostered', 'Rostered']] as const).map(([v, label]) => <Button key={v} size="sm" variant={status === v ? 'default' : 'outline'} onClick={() => { setStatus(v); if (v === 'available') setOwner('ALL'); if (v === 'rostered') setWire('any'); }}>{label}</Button>)}</div></fieldset>
        <label className="block text-xs font-semibold text-muted-foreground">Sort by<select aria-label="Sort players" className="mt-2 h-11 w-full rounded-md border border-border bg-surface-2 px-3 text-sm text-foreground" value={sort} onChange={e => setSort(e.target.value)}><option value="projection">Highest projection</option><option value="rank">Best rank</option><option value="roster">Most rostered</option><option value="rising">Largest roster increase</option><option value="scored">Points this week</option><option value="team">Team</option><option value="name">Name (A–Z)</option></select></label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block text-xs font-semibold text-muted-foreground">{sport === 'nfl' || sport === 'ncaaf' ? 'NFL team' : 'Team'}<select aria-label="Filter by team" className="mt-2 h-11 w-full rounded-md border border-border bg-surface-2 px-3 text-sm text-foreground" value={proTeam} onChange={e => setProTeam(e.target.value)}><option value="ALL">Any team</option>{proTeams.map(t => <option key={t} value={t}>{t}</option>)}</select></label>
          <label className="block text-xs font-semibold text-muted-foreground">On fantasy team<select aria-label="Filter by fantasy team" className="mt-2 h-11 w-full rounded-md border border-border bg-surface-2 px-3 text-sm text-foreground disabled:opacity-50" value={owner} disabled={status === 'available'} onChange={e => { setOwner(e.target.value); if (e.target.value !== 'ALL' && status === 'available') setStatus('rostered'); }}><option value="ALL">Any</option>{myTeamId ? <option value="mine">My team</option> : null}{(bundle.data?.teams ?? []).filter(t => t.id !== myTeamId).map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
        </div>
        {status !== 'rostered' ? <fieldset><legend className="mb-2 text-xs font-semibold text-muted-foreground">Waivers</legend><div className="flex flex-wrap gap-2">{([['any', 'Any'], ['free', 'Free agents now'], ['waivers', 'On waivers']] as const).map(([v, label]) => <Button key={v} size="sm" variant={wire === v ? 'default' : 'outline'} onClick={() => setWire(v)}>{label}</Button>)}</div></fieldset> : null}
        {hasExp ? <fieldset><legend className="mb-2 text-xs font-semibold text-muted-foreground">Experience</legend><div className="flex flex-wrap gap-2">{([['any', 'Any'], ['rookie', 'Rookies'], ['young', '3rd year or less'], ['vet', 'Veterans']] as const).map(([v, label]) => <Button key={v} size="sm" variant={exp === v ? 'default' : 'outline'} onClick={() => setExp(v)}>{label}</Button>)}</div></fieldset> : null}
        <fieldset><legend className="mb-2 text-xs font-semibold text-muted-foreground">Projected at least</legend><div className="flex flex-wrap gap-2">{[0, 5, 10, 15].map(v => <Button key={v} size="sm" variant={minProj === v ? 'default' : 'outline'} onClick={() => setMinProj(v)}>{v === 0 ? 'Any' : `${v}+ pts`}</Button>)}</div></fieldset>
        <label className="flex items-center gap-3 text-sm"><input type="checkbox" className="h-4 w-4 accent-primary" checked={playingOnly} onChange={e => setPlayingOnly(e.target.checked)} />Playing this week only (no byes or players ruled out)</label>
        <fieldset><legend className="mb-2 text-xs font-semibold text-muted-foreground">Injury status</legend><div className="flex gap-2">{([['any', 'Any'], ['healthy', 'Healthy'], ['injured', 'Injured']] as const).map(([v, label]) => <Button key={v} size="sm" variant={health === v ? 'default' : 'outline'} onClick={() => setHealth(v)}>{label}</Button>)}</div></fieldset>
        <label className="flex items-center gap-3 text-sm"><input type="checkbox" className="h-4 w-4 accent-primary" checked={watchOnly} onChange={e => setWatchOnly(e.target.checked)} />Watchlist only</label>
        <div className="flex gap-2"><Button variant="outline" className="flex-1" onClick={reset}>Reset</Button><Button className="flex-1" onClick={() => setFiltersOpen(false)}>Show players</Button></div>
      </div>
    </SheetContent></Sheet>
    <ClaimSheet leagueId={leagueId} player={claimTarget} onOpenChange={(o) => { if (!o) setClaimTarget(null); }} />
    <LeagueWireSheet leagueId={leagueId} teamNames={teamNames} open={wireOpen} onOpenChange={setWireOpen} />
  </div>;
}

/** Position colors (same families as the draft board). */
const POS_RING: Record<string, string> = { QB: 'border-violet-500/70', RB: 'border-success/70', WR: 'border-sky-500/70', TE: 'border-warning/70', K: 'border-border', DEF: 'border-border' };
const POS_TEXT: Record<string, string> = { QB: 'text-violet-300', RB: 'text-success', WR: 'text-sky-300', TE: 'text-warning' };

/** The player's game this week: who, when, and whether it's over. */
function MatchupTag({ tag }: { tag: ReturnType<typeof gameTag> }) {
  if (tag.state === 'bye') return <span className="rounded border border-border px-1.5 py-px text-[10px] font-bold uppercase tracking-wide text-muted-foreground">Bye</span>;
  if (tag.state === 'final') return <span className="inline-flex items-center gap-1 rounded bg-surface-2 px-1.5 py-px text-[10px] font-semibold tabular-nums text-muted-foreground"><span className="font-bold uppercase tracking-wide">Final</span><span>{tag.matchup}</span><span>{tag.detail}</span></span>;
  if (tag.state === 'live') return <span className="inline-flex items-center gap-1 rounded border border-success/50 bg-success/15 px-1.5 py-px text-[10px] font-bold tabular-nums text-success"><span className="h-1.5 w-1.5 rounded-full bg-success" /><span className="text-foreground">{tag.matchup}</span><span>{tag.detail}</span></span>;
  return <span className="inline-flex items-center gap-1 rounded border border-primary/45 bg-primary/10 px-1.5 py-px text-[10px] tabular-nums"><span className="font-bold text-foreground">{tag.matchup}</span>{tag.detail && <span className="font-semibold text-primary">{tag.detail}</span>}</span>;
}

function GroupLabel({ tone, count, children }: { tone: 'next' | 'done'; count: number; children: string }) {
  return <div className={`flex items-center gap-2 pb-1 ${tone === 'done' ? 'mt-3 border-t border-border pt-3' : 'pt-1'}`}>
    <span className={`text-[11px] font-bold uppercase tracking-wide ${tone === 'done' ? 'text-muted-foreground' : 'text-primary'}`}>{children}</span>
    <span className="text-[11px] font-semibold tabular-nums text-muted-foreground">{count}</span>
  </div>;
}

function WaiverBadge({ until }: { until: string }) {
  return <span className="inline-flex shrink-0 items-center gap-0.5 rounded bg-warning/15 px-1 text-[9px] font-bold uppercase leading-4 text-warning" title={`On waivers until ${clearsLabel(until)}`}><Clock3 className="!h-2.5 !w-2.5" />W · {clearsLabel(until)}</span>;
}
