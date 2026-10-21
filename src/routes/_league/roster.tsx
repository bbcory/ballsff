import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check, ChevronDown, Clock3, LockKeyhole, Newspaper, Pencil, Plus, Settings, ShieldCheck, Users } from "lucide-react";
import { toast } from "sonner";

import { PlayerAvatar } from "@/components/league/player-avatar";
import { MatchupGradeChip } from "@/components/league/matchup-grade-chip";
import { LivePlayerMeta, liveRowTone } from "@/components/league/live-player-meta";
import { TeamLogo } from "@/components/league/identity";
import { logAction } from "@/lib/activity";
import { TeamEditDialog, type EditableTeam } from "@/components/league/team-edit-sheet";
import { LiveStatusBar } from "@/components/league/live-status-bar";
import { lineupAlerts } from "@/components/league/lineup-alerts";
import { bestLineup } from "@/lib/lineup-fill";
import { DraftGradePopup } from "@/components/draft/draft-grade-popup";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useOpenPlayer } from "@/lib/player-sheet";
import { useActiveLeague } from "@/lib/active-league";
import { leagueBundleQuery, leagueWaiversQuery, leagueWatchlistQuery, removePlayerFromTeamWeekCache, teamWeekQuery, weekInfoQuery } from "@/lib/engine-queries";
import { startActiveHoopsWeekFn } from "@/lib/hoops.functions";
import { rosterAddDrop, saveTeamLineup, setPlayerTradeBlock } from "@/lib/engine.functions";
import { clearPendingAdd, getPendingAdd, type PendingAdd } from "@/lib/pending-add";
import type { PlayerRow } from "@/lib/lineup.server";
import { breakingNewsQuery } from "@/lib/news-queries";
import { canFill, isDailySport, startWord, type DailySport } from "@/lib/fantasy-sports";

export const Route = createFileRoute("/_league/roster")({
  head: () => ({
    meta: [
      { title: "My Roster — BB Sports" },
      { name: "description", content: "Set your starters, move players to IR and drop players from your fantasy roster." },
      { property: "og:title", content: "My Roster — BB Sports" },
      { property: "og:description", content: "Set your starters, move players to IR and drop players from your fantasy roster." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: FootballRosterPage,
});

const SLOT_LABEL: Record<string, string> = { DEF: "D/ST", BN: "BE", IR: "IR" };

function slotAccepts(slot: string, position: string, sport: "nfl" | DailySport) {
  if (slot === "BN") return true;
  if (isDailySport(sport)) {
    if (slot === "IR") return true;
    return canFill(sport, slot, position.split("/"));
  }
  if (slot === "FLEX") return ["RB", "WR", "TE"].includes(position);
  if (slot === "IR") return true;
  return slot === position;
}

function irEligible(injury: string) {
  return /^(IR|O|OUT|PUP|SUS|SUSPENDED)$/i.test(injury);
}

function compactTime(iso: string) {
  const minutes = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60_000));
  if (!Number.isFinite(minutes) || minutes < 1) return "now";
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.round(minutes / 60);
  return hours < 24 ? `${hours}h` : `${Math.round(hours / 24)}d`;
}

function FootballRosterPage() {
  const { activeLeagueId, activeLeague } = useActiveLeague();
  const sport: "nfl" | DailySport = isDailySport(activeLeague?.sport) ? activeLeague!.sport as DailySport : "nfl";
  const openPlayer = useOpenPlayer();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const bundle = useQuery(leagueBundleQuery(activeLeagueId));
  const info = useQuery(weekInfoQuery(activeLeagueId));
  const waivers = useQuery(leagueWaiversQuery(activeLeagueId));
  const role = bundle.data?.role ?? null;
  const isCommish = role === "commissioner" || role === "co_commissioner";
  const leagueTeams = bundle.data?.teams ?? [];
  const myTeamId = bundle.data?.myTeamId ?? null;
  const [pickedTeamId, setPickedTeamId] = useState<string | null>(null);
  const [override, setOverride] = useState(false);
  const teamId = pickedTeamId ?? myTeamId ?? (isCommish ? leagueTeams[0]?.id ?? null : null);
  const editingOther = Boolean(teamId && teamId !== myTeamId);
  const [week, setWeek] = useState<number | null>(null);
  const [teamEditOpen, setTeamEditOpen] = useState(false);
  const [expandedPlayerId, setExpandedPlayerId] = useState<string | null>(null);
  const [selectedFreeId, setSelectedFreeId] = useState<string | null>(null);
  const editableTeam = (leagueTeams.find((t) => t.id === teamId) ?? null) as EditableTeam | null;
  const canEditTeam = Boolean(editableTeam && (teamId === myTeamId || isCommish));

  useEffect(() => {
    if (info.data && week === null) setWeek(info.data.week);
  }, [info.data, week]);

  const teamWeek = useQuery(teamWeekQuery(activeLeagueId, teamId, week));
  const rosterNews = useQuery(breakingNewsQuery(30, sport));
  const [draft, setDraft] = useState<Record<string, string | null>>({});
  const [selectedSlotId, setSelectedSlotId] = useState<string | null>(null);
  const [dropPlayer, setDropPlayer] = useState<PlayerRow | null>(null);
  const watch = useQuery(leagueWatchlistQuery(activeLeagueId));
  const blockToggle = useServerFn(setPlayerTradeBlock);
  const blockedIds = useMemo(
    () => new Set((watch.data?.tradeBlock ?? []).filter((b) => b.teamId === teamId).map((b) => b.playerId)),
    [watch.data, teamId],
  );
  async function toggleBlock(playerId: string, onBlock: boolean) {
    if (!activeLeagueId) return;
    try {
      await blockToggle({ data: { leagueId: activeLeagueId, playerId, onBlock } });
      await qc.invalidateQueries({ queryKey: ["engine", "watchlist", activeLeagueId] });
      toast.success(onBlock ? "Listed on the trade block." : "Removed from the trade block.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not update the trade block.");
    }
  }

  useEffect(() => {
    if (!teamWeek.data) return;
    setDraft(Object.fromEntries(teamWeek.data.slots.map((s) => [s.slotId, s.player?.id ?? null])));
    setSelectedSlotId(null);
    setSelectedFreeId(null);
  }, [teamWeek.data]);

  const roster = useMemo(() => {
    const rows = (teamWeek.data?.slots ?? []).flatMap((s) => (s.player ? [s.player] : []));
    return [...rows, ...(teamWeek.data?.unassigned ?? [])];
  }, [teamWeek.data]);
  const playerById = useMemo(() => new Map(roster.map((player) => [player.id, player])), [roster]);

  const save = useMutation({
    mutationFn: () =>
      saveTeamLineup({
        data: {
          leagueId: activeLeagueId!,
          teamId: teamId!,
          week: week!,
          override: isCommish && override,
          assignments: Object.entries(draft).map(([slotId, playerId]) => ({ slotId, playerId })),
        },
      }),
    onSuccess: () => {
      logAction("Lineup saved", { week });
      toast.success("Lineup saved.");
      void qc.invalidateQueries({ queryKey: ["engine"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const fillWeekFn = useServerFn(startActiveHoopsWeekFn);
  const fillWeek = useMutation({
    mutationFn: () => fillWeekFn({ data: { leagueId: activeLeagueId!, teamId: teamId!, week: week! } }),
    onSuccess: (r) => {
      toast.success(r.days ? `Started active players for ${r.days} day${r.days === 1 ? "" : "s"}.` : "This week is already over.");
      void qc.invalidateQueries({ queryKey: ["engine"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  // A player someone tried to add from the Players tab while their roster was full.
  const [pending, setPending] = useState<PendingAdd | null>(null);
  useEffect(() => {
    setPending(getPendingAdd(activeLeagueId));
  }, [activeLeagueId]);

  const drop = useMutation({
    mutationFn: (playerId: string) =>
      rosterAddDrop({
        data: {
          leagueId: activeLeagueId!,
          teamId: teamId!,
          dropPlayerId: playerId,
          addPlayerId: pending && teamId === myTeamId ? pending.playerId : null,
        },
      }),
    onMutate: (playerId) => {
      // Show the drop instantly; the refetch after success reconciles the rest.
      removePlayerFromTeamWeekCache(qc, activeLeagueId, teamId, playerId);
    },
    onSuccess: () => {
      toast.success(pending ? `Dropped and added ${pending.playerName}.` : "Player dropped.");
      if (pending) {
        clearPendingAdd();
        setPending(null);
      }
      void qc.invalidateQueries({ queryKey: ["engine"] });
    },
    onError: (e: Error) => {
      void qc.invalidateQueries({ queryKey: ["engine", "teamweek", activeLeagueId, teamId] });
      toast.error(e.message);
    },
  });

  if (!teamId) {
    return <p className="text-sm text-muted-foreground">You do not own a team in this league yet.</p>;
  }

  const data = teamWeek.data;
  const slots = data?.slots ?? [];
  const slotById = new Map(slots.map((slot) => [slot.slotId, slot]));
  const selectedSlot = selectedSlotId ? slotById.get(selectedSlotId) : undefined;
  const selectedPlayerId = selectedSlotId ? draft[selectedSlotId] : null;
  const selectedPlayer = selectedPlayerId ? playerById.get(selectedPlayerId) : null;

  function playerLocked(player: PlayerRow | null | undefined) {
    if (isCommish && override) return false;
    return Boolean(player && (player.gameStatus === "in" || player.gameStatus === "post"));
  }

  function canMove(player: PlayerRow | null | undefined, destination: string) {
    if (!player) return true;
    if (playerLocked(player)) return false;
    if (!slotAccepts(destination, player.position, sport)) return false;
    return destination !== "IR" || irEligible(player.injury);
  }

  function applyBestLineup() {
    const info = new Map(
      roster.map((p) => [
        p.id,
        {
          id: p.id,
          projected: p.projected ?? 0,
          available: p.gameStatus === "pre" && !/^(O|OUT|IR|D|DOUBTFUL|PUP|SUS|SUSPENDED|NA)$/i.test(p.injury ?? ""),
          locked: playerLocked(p),
        },
      ]),
    );
    const next = bestLineup(
      slots.map((s) => ({ id: s.slotId, slot: s.slot, playerId: draft[s.slotId] ?? null })),
      info,
      (slot, id) => slotAccepts(slot, playerById.get(id)?.position ?? "", sport),
      (slot) => (slot === "FLEX" || slot === "UTIL" ? 3 : slot === "G" || slot === "F" ? 2 : 1),
    );
    setDraft(Object.fromEntries(next.map((s) => [s.id, s.playerId])));
    toast.success("Best lineup set — tap Save lineup to keep it.");
  }


  // Players on the roster who hold no slot yet — trade arrivals and signings land here.
  const assignedIds = new Set(Object.values(draft).filter(Boolean) as string[]);
  const freeAgentsOnRoster = roster.filter((p) => !assignedIds.has(p.id));
  const selectedFree = selectedFreeId ? playerById.get(selectedFreeId) ?? null : null;

  function chooseSlot(slotId: string) {
    const target = slotById.get(slotId);
    if (!target) return;
    const targetPlayerId = draft[slotId];
    const targetPlayer = targetPlayerId ? playerById.get(targetPlayerId) : null;
    if (selectedFreeId) {
      if (!canMove(selectedFree, target.slot) || playerLocked(targetPlayer)) return;
      setDraft((current) => ({ ...current, [slotId]: selectedFreeId }));
      setSelectedFreeId(null);
      return;
    }
    if (!selectedSlotId) {
      if (!targetPlayer || playerLocked(targetPlayer)) return;
      setSelectedSlotId(slotId);
      return;
    }
    if (selectedSlotId === slotId) {
      setSelectedSlotId(null);
      return;
    }
    if (!selectedSlot || !canMove(selectedPlayer, target.slot) || !canMove(targetPlayer, selectedSlot.slot)) return;
    setDraft((current) => ({ ...current, [selectedSlotId]: targetPlayerId ?? null, [slotId]: selectedPlayerId ?? null }));
    setSelectedSlotId(null);
  }

  function chooseFree(playerId: string) {
    const player = playerById.get(playerId) ?? null;
    if (!player || playerLocked(player)) return;
    if (selectedSlotId && selectedSlot) {
      if (!canMove(player, selectedSlot.slot) || playerLocked(selectedPlayer)) return;
      setDraft((current) => ({ ...current, [selectedSlotId]: playerId }));
      setSelectedSlotId(null);
      setSelectedFreeId(null);
      return;
    }
    setSelectedFreeId((current) => (current === playerId ? null : playerId));
  }

  const groups = [
    { title: "Starters", hint: "Tap a player, then tap a highlighted destination.", slots: slots.filter((s) => s.slot !== "BN" && s.slot !== "IR") },
    { title: "Bench", hint: "Bench players remain available for legal starter spots.", slots: slots.filter((s) => s.slot === "BN") },
    { title: "Injured reserve", hint: "Only Out, IR, PUP or Suspended players are eligible.", slots: slots.filter((s) => s.slot === "IR") },
  ];
  const starterViews = groups[0]?.slots.map((s) => {
    const playerId = draft[s.slotId] ?? null;
    return { slot: s.slot, player: playerId ? playerById.get(playerId) ?? null : null };
  }) ?? [];
  const benchPlayers = groups[1]?.slots.flatMap((s) => {
    const playerId = draft[s.slotId] ?? null;
    const player = playerId ? playerById.get(playerId) ?? null : null;
    return player ? [player] : [];
  }) ?? [];
  const firstAlert = lineupAlerts(starterViews, benchPlayers)[0] ?? null;
  const depthPositions = sport === "nba" ? ["G", "F", "C"] : sport === "nhl" ? ["F", "D", "G"] : sport === "mlb" ? ["IF", "OF", "SP", "RP"] : ["QB", "RB", "WR", "TE"];
  const depth = depthPositions.map((position) => {
    const players = roster.filter((p) => {
      const pos = p.position.split("/");
      if (sport === "nba") return position === "G" ? /PG|SG/.test(p.position) : position === "F" ? /SF|PF/.test(p.position) : pos.includes("C");
      if (sport === "nhl") return position === "G" ? pos.includes("G") : position === "D" ? pos.includes("D") : pos.some((x) => ["C", "LW", "RW"].includes(x));
      if (sport === "mlb") return position === "OF" ? pos.includes("OF") : position === "SP" ? pos.includes("SP") : position === "RP" ? pos.includes("RP") && !pos.includes("SP") : pos.some((x) => ["C", "1B", "2B", "3B", "SS", "DH"].includes(x));
      return p.position === position;
    });
    const healthy = players.filter((p) => !/^(O|OUT|IR|D|DOUBTFUL|PUP|SUS|SUSPENDED|NA)$/i.test(p.injury ?? "")).length;
    return { position, count: players.length, healthy, thin: healthy < (position === "RB" || position === "WR" ? 2 : 1) };
  });
  const relevantNews = (rosterNews.data?.items ?? []).filter((item) => {
    const text = `${item.headline} ${item.summary ?? ""}`.toLowerCase();
    return roster.some((player) => {
      const full = player.name.toLowerCase();
      const last = full.split(/\s+/).at(-1) ?? "";
      return text.includes(full) || (last.length > 3 && text.includes(last));
    });
  }).slice(0, 2);

  return (
    <div className="space-y-3">
      <DraftGradePopup />
      <div className="text-right"><Link to="/lab/start-sit" search={{ ids: undefined }} className="text-[11px] font-semibold text-lab">Start/sit help in Lab ›</Link></div>
      {teamId === myTeamId && waivers.data && (waivers.data.claims.length > 0 || waivers.data.type !== "none") && (
        <section className="overflow-hidden rounded-lg border border-primary/35 bg-primary/[0.06]">
          <div className="flex items-center gap-2 border-b border-primary/20 px-3 py-2">
            <Clock3 className="h-4 w-4 text-primary" />
            <div className="min-w-0 flex-1"><h2 className="text-xs font-bold uppercase text-primary">Waiver status</h2><p className="text-[10px] text-muted-foreground">{waivers.data.type === "faab" ? `$${waivers.data.myTeam?.faab ?? 0} FAAB available` : `Priority ${waivers.data.myTeam?.priority ?? "—"}`}</p></div>
            <Button asChild size="sm" variant="ghost" className="h-7 text-[11px]"><Link to="/players">Add players</Link></Button>
          </div>
          <div className="divide-y divide-border/60">
            {waivers.data.claims.slice(0, 3).map((claim) => <div key={claim.id} className="flex items-center justify-between gap-3 px-3 py-2"><span className="min-w-0"><span className="block truncate text-xs font-semibold">{claim.playerName}</span><span className="block text-[10px] text-muted-foreground">{claim.dropPlayerName ? `Drop ${claim.dropPlayerName}` : "Open roster spot"}</span></span><span className={`shrink-0 text-[10px] font-bold uppercase ${claim.status === "won" ? "text-success" : claim.status === "failed" || claim.status === "lost" ? "text-destructive" : "text-primary"}`}>{claim.status}{waivers.data.type === "faab" && claim.status === "pending" ? ` · $${claim.bid}` : ""}</span></div>)}
            {waivers.data.claims.length === 0 && <p className="px-3 py-2 text-[11px] text-muted-foreground">No active claims. Pending claims are private to you.</p>}
          </div>
        </section>
      )}
      {pending && teamId === myTeamId && (
        <div className="panel flex items-center gap-3 rounded-lg border border-primary/40 bg-primary/[0.07] px-4 py-3">
          <span className="min-w-0 flex-1 text-sm">
            <span className="block font-semibold">Drop someone to add {pending.playerName}</span>
            <span className="block text-xs text-muted-foreground">Pick a player below and confirm the drop — {pending.playerName} is added in the same step.</span>
          </span>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              clearPendingAdd();
              setPending(null);
            }}
          >
            Cancel
          </Button>
        </div>
      )}

      {editableTeam && activeLeagueId && (
        <TeamEditDialog
          leagueId={activeLeagueId}
          team={editableTeam}
          open={teamEditOpen}
          onOpenChange={setTeamEditOpen}
        />
      )}

      <section className="border-y border-border bg-surface-1">
        <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 px-2 py-2">
          {editableTeam && <TeamLogo name={editableTeam.name} path={editableTeam.logo_url ?? null} size={36} />}
          <div className="min-w-0">
            <div className="flex min-w-0 items-center gap-1.5">
              <h1 className="truncate text-base font-bold">{data?.team?.name ?? editableTeam?.name ?? "My roster"}</h1>
              {canEditTeam && (
                <Button size="icon" variant="ghost" className="h-7 w-7 shrink-0" onClick={() => setTeamEditOpen(true)} aria-label="Edit team">
                  <Pencil className="h-3.5 w-3.5" />
                </Button>
              )}
            </div>
            <p className="truncate text-[10px] text-muted-foreground">{editableTeam?.slogan || `Week ${week ?? "—"} lineup`}</p>
          </div>
          <label className="relative block shrink-0">
            <select value={week ?? ""} onChange={(e) => setWeek(Number(e.target.value))} className="h-8 appearance-none rounded-md border border-border bg-surface-2 py-1 pl-2 pr-7 text-xs font-semibold" aria-label="Choose week">
              {Array.from({ length: info.data?.weeks ?? 14 }, (_, i) => i + 1).map((w) => <option key={w} value={w}>Wk {w}</option>)}
            </select>
            <ChevronDown className="pointer-events-none absolute right-1.5 top-2 h-3.5 w-3.5 text-muted-foreground" />
          </label>
        </div>

        {isCommish && leagueTeams.length > 0 ? (
          <div className="flex items-center justify-between border-t border-border px-2 py-1.5">
            <p className="text-[10px] font-bold uppercase text-muted-foreground">League commissioner</p>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" className="h-8 gap-1.5 text-xs"><ShieldCheck className="h-3.5 w-3.5" />Commissioner<ChevronDown className="h-3.5 w-3.5" /></Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-64">
                <DropdownMenuLabel>Commissioner tools</DropdownMenuLabel>
                <DropdownMenuItem asChild><Link to="/league-settings"><Settings />League settings</Link></DropdownMenuItem>
                <DropdownMenuItem asChild><Link to="/commish"><ShieldCheck />Commissioner console</Link></DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuLabel className="text-[10px] uppercase text-muted-foreground">Edit a roster</DropdownMenuLabel>
                <div className="px-2 pb-1">
                  <select aria-label="Team to edit" value={teamId ?? ""} onChange={(e) => setPickedTeamId(e.target.value)} className="min-h-9 w-full rounded-md border border-border bg-surface-1 px-2 text-xs">
                    {leagueTeams.map((t) => <option key={t.id} value={t.id}>{t.name}{t.id === myTeamId ? " (you)" : ""}</option>)}
                  </select>
                </div>
                <DropdownMenuCheckboxItem checked={override} onCheckedChange={(checked) => setOverride(checked === true)} onSelect={(event) => event.preventDefault()}>
                  <LockKeyhole />Override {startWord(sport)} locks
                </DropdownMenuCheckboxItem>
                {editingOther ? <DropdownMenuItem onSelect={() => setPickedTeamId(myTeamId ?? "")}><Users />Return to my roster</DropdownMenuItem> : null}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        ) : null}
        {editingOther ? (
          <p className="px-2 pb-1 text-[10px] font-semibold text-primary">Editing another team as commissioner.</p>
        ) : null}
        <div className="grid grid-cols-3 border-y border-border/70 text-center">
          <div className="border-r border-border/70 py-1.5">
            <p className="text-[10px] uppercase text-muted-foreground">Points</p>
            <p className="text-base font-bold tabular-nums">{(data?.actual ?? 0).toFixed(1)}</p>
          </div>
          <div className="border-r border-border/70 py-1.5">
            <p className="text-[10px] uppercase text-muted-foreground">Live proj</p>
            <p className="text-base font-bold tabular-nums">{(data?.liveProjected ?? data?.projected ?? 0).toFixed(1)}</p>
          </div>
          <div className="py-1.5">
            <p className="text-[10px] uppercase text-muted-foreground">Yet to play</p>
            <p className="text-base font-bold tabular-nums">{data?.yetToPlay ?? 0}</p>
          </div>
        </div>

        {teamWeek.isLoading && <p className="text-sm text-muted-foreground">Loading your roster…</p>}
        <LiveStatusBar live={data?.live} stale={data?.liveStale} syncedAt={data?.liveSyncedAt} refreshing={teamWeek.isFetching} onRefresh={() => teamWeek.refetch()} />
        {firstAlert && <p className={`border-b border-border px-2 py-1.5 text-[11px] ${firstAlert.tone === "bad" ? "text-destructive" : firstAlert.tone === "warn" ? "text-warning" : "text-muted-foreground"}`}>{firstAlert.text}</p>}

        <div>
          {groups.map((group) => group.slots.length > 0 && (
            <details key={group.title} open className="group border-b-2 border-border last:border-b-0">
              <summary className="flex h-9 cursor-pointer list-none items-center justify-between bg-surface-2/35 px-2.5 text-[10px] font-bold uppercase tracking-wide text-muted-foreground [&::-webkit-details-marker]:hidden">
                <span>{group.title} <span className="font-normal">({group.slots.length})</span></span>
                <ChevronDown className="h-3.5 w-3.5 transition-transform group-open:rotate-180" />
              </summary>
              <ul>
                {group.slots.map((slot) => {
                  const playerId = draft[slot.slotId];
                  const player = playerId ? playerById.get(playerId) ?? null : null;
                  const selected = selectedSlotId === slot.slotId;
                  const eligible = selectedFreeId
                    ? Boolean(canMove(selectedFree, slot.slot) && !playerLocked(player))
                    : Boolean(selectedSlotId && selectedSlot && canMove(selectedPlayer, slot.slot) && canMove(player, selectedSlot.slot));
                  const locked = playerLocked(player);
                  return (
                    <li key={slot.slotId} className="border-t border-border first:border-t-0">
                      <button type="button" onClick={() => { chooseSlot(slot.slotId); if (player && !selectedSlotId && !selectedFreeId) setExpandedPlayerId((id) => id === player.id ? null : player.id); }} disabled={locked && !selected} className={`grid min-h-14 w-full grid-cols-[2rem_2.25rem_minmax(0,1fr)_3.5rem] items-center gap-2 border-l-[3px] px-2 py-1.5 text-left transition-colors ${selected ? "border-primary bg-primary/10" : eligible ? "border-primary bg-primary/5" : `${liveRowTone(player)} border-l-transparent`}`}>
                         <span onClick={(event) => { event.stopPropagation(); if (!locked || selected) setSelectedSlotId((current) => current === slot.slotId ? null : slot.slotId); }} className={`flex h-8 items-center justify-center rounded border text-center text-[10px] font-bold uppercase ${selected ? "border-primary bg-primary/15 text-primary" : "border-border bg-surface-2 text-muted-foreground"}`} title="Change this position">{SLOT_LABEL[slot.slot] ?? slot.slot}</span>
                        <PlayerAvatar playerId={player?.id} headshot={player?.headshot} name={player?.name ?? "Empty"} position={player?.position} proTeam={player?.nflTeam} size={36} />
                        <span className="min-w-0"><span className="flex min-w-0 items-center gap-1"><span className="truncate text-sm font-semibold">{player?.name ?? "Empty slot"}</span>{player?.injury && <span className="shrink-0 rounded bg-warning/15 px-1 text-[9px] font-bold uppercase text-warning">{player.injury}</span>}{locked && <LockKeyhole className="h-3 w-3 shrink-0 text-muted-foreground" />}</span>{player && <span className="block truncate text-[11px] text-muted-foreground">{player.nflTeam || "FA"} · {player.opponent}</span>}{player && <LivePlayerMeta player={player} interactive={false} />}</span>
                        <span className="text-right"><span className="block text-sm font-bold tabular-nums">{player?.points.toFixed(1) ?? "—"}</span><span className="flex items-center justify-end gap-1 text-[10px] text-muted-foreground">P {player?.liveProjected.toFixed(1) ?? "—"}{player?.matchupDetail && <MatchupGradeChip detail={player.matchupDetail} interactive={false} />}</span>{eligible && <Check className="ml-auto h-3.5 w-3.5 text-primary" />}</span>
                      </button>
                      {player && expandedPlayerId === player.id && <div className="flex justify-end gap-1 border-t border-border/50 bg-surface-2/50 px-2 py-1"><Button variant="ghost" size="sm" className="h-7 text-[11px]" onClick={() => openPlayer(player.id)}>Details</Button><Button variant="ghost" size="sm" className={`h-7 text-[11px] ${blockedIds.has(player.id) ? "text-primary" : ""}`} onClick={() => toggleBlock(player.id, !blockedIds.has(player.id))}>{blockedIds.has(player.id) ? "On block" : "Trade block"}</Button><Button variant="ghost" size="sm" className="h-7 text-[11px] text-destructive" disabled={locked} onClick={() => setDropPlayer(player)}>Drop</Button></div>}
                    </li>
                  );
                })}
              </ul>
            </details>
          ))}
        </div>

        {freeAgentsOnRoster.length > 0 && (
          <section className="mt-5 border-t-4 border-surface-2 pt-3">
            <div className="mb-2">
              <h2 className="text-sm font-bold uppercase">Needs a spot</h2>
              <p className="text-[11px] text-muted-foreground">
                New arrivals from trades, waivers and signings. Tap a player, then tap the spot he should take.
              </p>
            </div>
            <ul className="space-y-1.5">
              {freeAgentsOnRoster.map((player) => {
                const selected = selectedFreeId === player.id;
                const locked = playerLocked(player);
                return (
                  <li key={player.id}>
                    <button
                      type="button"
                      onClick={() => chooseFree(player.id)}
                      disabled={locked && !selected}
                      className={`grid min-h-16 w-full grid-cols-[2.25rem_2.5rem_minmax(0,1fr)_auto] items-center gap-2 rounded-lg border px-2 py-2 text-left transition-colors ${selected ? "border-primary bg-primary/10" : "border-primary/40 bg-primary/[0.05]"}`}
                    >
                      <span className="text-center text-[10px] font-bold uppercase text-muted-foreground">NEW</span>
                      <PlayerAvatar playerId={player.id} headshot={player.headshot} name={player.name} position={player.position} proTeam={player.nflTeam} size={38} />
                      <span className="min-w-0">
                        <span className="flex items-center gap-1">
                          <span className="truncate text-sm font-semibold">{player.name}</span>
                          {locked && <LockKeyhole className="h-3 w-3 shrink-0 text-muted-foreground" />}
                        </span>
                        <span className="block truncate text-[11px] text-muted-foreground">{player.position} · {player.nflTeam || "FA"} · {player.opponent}</span>
                      </span>
                      <span className="min-w-12 text-right">
                        <span className="block text-sm font-bold tabular-nums">{player.points.toFixed(1)}</span>
                        <span className="block text-[10px] text-muted-foreground">P {player.liveProjected.toFixed(1)}</span>
                      </span>
                    </button>
                    <div className="mt-1 flex justify-end gap-1">
                      <Button variant="ghost" size="sm" onClick={() => openPlayer(player.id)}>Details</Button>
                      <Button variant="ghost" size="sm" className="text-destructive" disabled={locked} onClick={() => setDropPlayer(player)}>Drop</Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        <div className="border-t border-border px-2 py-2">
          <div className="mb-2 flex items-center gap-2 overflow-x-auto">
            <span className="shrink-0 text-[9px] font-bold uppercase text-muted-foreground">Depth</span>
            {depth.map((item) => <span key={item.position} className={`shrink-0 rounded border px-1.5 py-0.5 text-[9px] font-semibold ${item.thin ? "border-warning/50 text-warning" : "border-success/40 text-success"}`}>{item.position} {item.healthy}/{item.count}</span>)}
          </div>
          {relevantNews.length > 0 && <div className="mb-2 border-t border-border/60 pt-2"><div className="mb-1 flex items-center gap-1 text-[9px] font-bold uppercase text-muted-foreground"><Newspaper className="h-3 w-3" /> Roster news</div>{relevantNews.map((item) => <a key={item.id} href={item.url || undefined} target="_blank" rel="noreferrer" className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 py-1 text-[11px]"><span className="line-clamp-1">{item.headline}</span><span className="text-muted-foreground">{compactTime(item.publishedAt)}</span></a>)}</div>}
        </div>

        <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 border-t-2 border-border bg-surface-1 px-2 py-2.5">
          <Button variant="outline" size="sm" className="h-9 px-3 text-xs" asChild><Link to="/players"><Plus className="mr-1 h-3.5 w-3.5" /> Add</Link></Button>
          {sport !== "nfl" ? (
            <div className="grid min-w-0 grid-cols-2 gap-1.5">
              <Button variant="outline" size="sm" className="h-9 min-w-0 px-2 text-xs" onClick={applyBestLineup}>Today</Button>
              <Button variant="outline" size="sm" className="h-9 min-w-0 px-2 text-xs" disabled={fillWeek.isPending || !teamId || !week} onClick={() => fillWeek.mutate()}>{fillWeek.isPending ? "Filling…" : "Fill week"}</Button>
            </div>
          ) : (
            <Button variant="outline" size="sm" className="h-9 min-w-0 px-2 text-xs" onClick={applyBestLineup}>Best lineup</Button>
          )}
          <Button className="h-9 px-3 text-xs" onClick={() => save.mutate()} disabled={save.isPending}>
            {save.isPending ? "Saving…" : "Save lineup"}
          </Button>
        </div>
      </section>
      <AlertDialog open={Boolean(dropPlayer)} onOpenChange={(open) => !open && setDropPlayer(null)}>
        <AlertDialogContent>
          <AlertDialogHeader><AlertDialogTitle>Drop {dropPlayer?.name}?</AlertDialogTitle><AlertDialogDescription>{pending && teamId === myTeamId ? `${dropPlayer?.name} leaves your roster and ${pending.playerName} is added in his place.` : "This removes the player from your roster and applies your league's waiver rules."}</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter><AlertDialogCancel>Keep player</AlertDialogCancel><AlertDialogAction onClick={() => { if (dropPlayer) drop.mutate(dropPlayer.id); setDropPlayer(null); }}>{pending && teamId === myTeamId ? "Drop and add" : "Drop player"}</AlertDialogAction></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
