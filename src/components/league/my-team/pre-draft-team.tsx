/**
 * My Team before the league has drafted (status "setup" or "drafting").
 * Same team card and edit sheet as the regular My Team screen, plus your draft
 * slot, your picks and your queue — reorderable right here, saved the same way
 * the draft room saves it (one queue per team, shared with the room).
 */
import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Bookmark, ListOrdered, Pencil, Plus, Radio, Search } from "lucide-react";
import { toast } from "sonner";

import { useActiveLeague } from "@/lib/active-league";
import { leagueBundleQuery, leagueSettingsQuery } from "@/lib/engine-queries";
import { getDraftRoom, type DraftRoomState } from "@/lib/draft-room.functions";
import { saveDraftQueue } from "@/lib/engine.functions";
import { hoopsDraftActionFn } from "@/lib/hoops.functions";
import { TeamLogo } from "@/components/league/identity";
import { TeamEditDialog, type EditableTeam } from "@/components/league/team-edit-sheet";
import { QueueList } from "@/components/draft/queue-panel";
import { PlayerHead, PosChip } from "@/components/draft/shared";
import { PickSwapButton } from "@/components/draft/pick-swap";
import { pickSwapQuery } from "@/lib/startup-picks.functions";

type PickSlot = { round: number; pickInRound: number; overall: number; playerName: string | null; position: string | null };

/** Your picks from your draft slot when the draft rows don't exist yet. */
function picksFromSlot(slot: number, teams: number, rounds: number, snake: boolean): PickSlot[] {
  const out: PickSlot[] = [];
  for (let r = 1; r <= rounds; r++) {
    const pickInRound = snake && r % 2 === 0 ? teams - slot + 1 : slot;
    out.push({ round: r, pickInRound, overall: (r - 1) * teams + pickInRound, playerName: null, position: null });
  }
  return out;
}

export function PreDraftTeam() {
  const { activeLeagueId: leagueId, activeLeague } = useActiveLeague();
  const qc = useQueryClient();
  const bundle = useQuery(leagueBundleQuery(leagueId));
  const settings = useQuery(leagueSettingsQuery(leagueId));
  const roomFn = useServerFn(getDraftRoom);
  const saveQueueNfl = useServerFn(saveDraftQueue);
  const hoopsFn = useServerFn(hoopsDraftActionFn);
  const room = useQuery<DraftRoomState>({
    queryKey: ["draft-room-full", leagueId],
    queryFn: () => roomFn({ data: { leagueId: leagueId! } }),
    enabled: Boolean(leagueId),
    staleTime: 15_000,
  });
  const [editOpen, setEditOpen] = useState(false);
  const [showAllPicks, setShowAllPicks] = useState(false);

  const drafting = activeLeague?.status === "drafting";
  const myTeamId = bundle.data?.myTeamId ?? room.data?.myTeamId ?? null;
  const teams = (bundle.data?.teams ?? []) as Array<EditableTeam & { draft_slot?: number | null }>;
  const team = teams.find((t) => t.id === myTeamId) ?? null;
  const roomTeam = room.data?.teams.find((t) => t.id === myTeamId) ?? null;
  const name = team?.name ?? roomTeam?.name ?? activeLeague?.myTeamName ?? "My team";
  const logo = team?.logo_url ?? roomTeam?.logoUrl ?? null;
  const slot = team?.draft_slot ?? roomTeam?.draftSlot ?? null;
  const teamCount = teams.length || room.data?.teams.length || 0;

  const draftCfg = settings.data?.settings?.draft as { rounds?: number; type?: string } | undefined;
  const rounds = room.data?.draft?.rounds || draftCfg?.rounds || 16;
  const type = room.data?.draft?.type ?? draftCfg?.type ?? "snake";
  const auction = type === "auction";

  // Real pick rows once the draft exists (they carry trades of picks); otherwise worked out from your slot.
  const swap = useQuery(pickSwapQuery(leagueId ?? null));
  const myPicks: PickSlot[] = useMemo(() => {
    const rows = (room.data?.picks ?? []).filter((p) => p.teamId === myTeamId);
    if (rows.length) return rows.map((p) => ({ round: p.round, pickInRound: p.pickInRound, overall: p.overall, playerName: p.playerName, position: p.position }));
    // Startup picks with trades applied, every sport.
    const traded = (swap.data?.picks ?? []).filter((p) => p.currentTeamId === myTeamId);
    if (traded.length) return traded.map((p) => ({ round: p.round, pickInRound: p.inRound, overall: p.overall, playerName: null, position: null }));
    // Dynasty startup picks traded before the draft.
    const startup = (room.data?.startupPicks ?? []).filter((p) => p.currentTeamId === myTeamId);
    if (startup.length) return startup.map((p) => ({ round: p.round, pickInRound: p.inRound, overall: p.overall, playerName: null, position: null }));
    if (!slot || !teamCount || auction) return [];
    return picksFromSlot(slot, teamCount, rounds, type !== "linear");
  }, [room.data, swap.data, myTeamId, slot, teamCount, rounds, type, auction]);

  const boardById = useMemo(() => new Map((room.data?.board ?? []).map((p) => [p.id, p])), [room.data]);
  const taken = useMemo(() => new Set((room.data?.picks ?? []).map((p) => p.playerId).filter(Boolean) as string[]), [room.data]);
  const queue = (room.data?.queue ?? []).filter((id) => !taken.has(id));
  const suggestions = useMemo(() => {
    const inQueue = new Set(queue);
    return [...(room.data?.board ?? [])].filter((p) => !inQueue.has(p.id) && !taken.has(p.id)).sort((a, b) => a.rank - b.rank).slice(0, 5);
  }, [room.data, queue, taken]);

  const daily = room.data?.sport === "nba" || room.data?.sport === "nhl" || room.data?.sport === "mlb";
  const saveQueue = async (ids: string[]) => {
    if (!leagueId) return;
    qc.setQueryData<DraftRoomState>(["draft-room-full", leagueId], (d) => (d ? { ...d, queue: ids } : d));
    try {
      if (daily) await hoopsFn({ data: { leagueId, action: { kind: "queue", playerIds: ids } } });
      else await saveQueueNfl({ data: { leagueId, playerIds: ids } });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't save your queue.");
      void qc.invalidateQueries({ queryKey: ["draft-room-full", leagueId] });
    }
  };

  if (bundle.data && !myTeamId) {
    return (
      <div className="mx-auto max-w-sm px-2 py-10 text-center">
        <p className="font-display text-2xl uppercase">No team yet</p>
        <p className="mt-1 text-sm text-muted-foreground">Claim a team to set your name, logo and draft queue.</p>
        <Link to="/leagues" className="mt-4 flex h-11 items-center justify-center rounded-xl bg-primary text-sm font-bold text-primary-foreground">Manage leagues</Link>
      </div>
    );
  }

  const shownPicks = showAllPicks ? myPicks : myPicks.slice(0, 6);
  const onClock = drafting && room.data?.draft?.currentTeamId === myTeamId;

  return (
    <div className="space-y-2.5 pb-4">
      {team && leagueId && <TeamEditDialog leagueId={leagueId} team={team} open={editOpen} onOpenChange={setEditOpen} />}

      {/* ---- Team card (same look as the in-season My Team) ---- */}
      <section className="overflow-hidden rounded-3xl border border-border bg-gradient-to-br from-primary/20 via-card to-card shadow-[var(--shadow-glow)]">
        <div className="flex items-center gap-2.5 px-3 py-2.5">
          <TeamLogo name={name} path={logo} size={44} />
          <div className="min-w-0 flex-1">
            <div className="flex min-w-0 items-center gap-1">
              <h1 className="truncate font-display text-xl leading-none tracking-wide [html[data-design=premium]_&]:text-[26px] [html[data-design=premium]_&]:uppercase">{name}</h1>
              {team && (
                <button type="button" className="shrink-0 rounded-full p-1 text-muted-foreground active:bg-surface-2" onClick={() => setEditOpen(true)} aria-label="Edit team">
                  <Pencil className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{team?.slogan || activeLeague?.name || "Your team"}</p>
          </div>
          {team && (
            <button type="button" onClick={() => setEditOpen(true)} className="shrink-0 rounded-full border border-border bg-surface-2 px-3 py-1.5 text-[11px] font-semibold">
              Edit team
            </button>
          )}
        </div>
        <div className="grid grid-cols-3 border-t border-border/60 text-center">
          <div className="px-2 py-2">
            <p className="text-[10px] font-bold uppercase text-muted-foreground">Status</p>
            <p className={`text-sm font-bold ${onClock ? "text-primary" : ""}`}>{onClock ? "On the clock" : drafting ? "Drafting" : "Pre-draft"}</p>
          </div>
          <div className="border-x border-border/60 px-2 py-2">
            <p className="text-[10px] font-bold uppercase text-muted-foreground">Draft slot</p>
            <p className="num text-sm font-bold">{auction ? "Auction" : slot ? `${slot} of ${teamCount}` : "TBD"}</p>
          </div>
          <div className="px-2 py-2">
            <p className="text-[10px] font-bold uppercase text-muted-foreground">Queued</p>
            <p className="num text-sm font-bold">{room.data ? queue.length : "–"}</p>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-2 gap-2">
        <Link to="/draft" className="flex h-11 items-center justify-center gap-1.5 rounded-xl bg-primary text-sm font-bold text-primary-foreground">
          <Radio className="h-4 w-4" />{onClock ? "Pick now" : drafting ? "Go to the draft" : "Draft room"}
        </Link>
        <Link to="/draft-order" className="flex h-11 items-center justify-center gap-1.5 rounded-xl border border-border bg-surface-2 text-sm font-semibold">
          <ListOrdered className="h-4 w-4" />Draft order
        </Link>
      </div>

      {/* ---- Your picks ---- */}
      <PickSwapButton className="w-full" />
      {myPicks.length > 0 && (
        <section className="rounded-2xl border border-border bg-card p-3">
          <div className="mb-2 flex items-baseline justify-between">
            <h2 className="text-sm font-bold uppercase tracking-wide">Your picks</h2>
            <span className="text-[11px] text-muted-foreground">{type === "linear" ? "Linear" : "Snake"} · {rounds} rounds</span>
          </div>
          <ul className="divide-y divide-border">
            {shownPicks.map((p) => (
              <li key={`${p.round}-${p.overall}`} className="flex items-center gap-2 py-1.5 text-sm">
                <span className="num w-14 shrink-0 font-semibold">{p.round}.{String(p.pickInRound).padStart(2, "0")}</span>
                <span className="num w-16 shrink-0 text-[11px] text-muted-foreground">#{p.overall} overall</span>
                <span className="min-w-0 flex-1 truncate text-right">
                  {p.playerName ? <span className="font-semibold">{p.playerName}{p.position ? <span className="ml-1 text-[11px] text-muted-foreground">{p.position}</span> : null}</span> : <span className="text-muted-foreground">—</span>}
                </span>
              </li>
            ))}
          </ul>
          {myPicks.length > 6 && (
            <button type="button" onClick={() => setShowAllPicks((v) => !v)} className="mt-1 w-full py-1.5 text-xs font-semibold text-primary">
              {showAllPicks ? "Show fewer" : `Show all ${myPicks.length} picks`}
            </button>
          )}
        </section>
      )}

      {/* ---- Queue ---- */}
      <section className="rounded-2xl border border-border bg-card p-3">
        <div className="mb-1 flex items-baseline justify-between">
          <h2 className="flex items-center gap-1.5 text-sm font-bold uppercase tracking-wide"><Bookmark className="h-4 w-4 text-primary" />Your draft queue</h2>
          <span className="text-[11px] text-muted-foreground">Drag to reorder</span>
        </div>
        <p className="mb-2 text-[11px] text-muted-foreground">Autopick takes the top player still on the board if you miss your turn. Same queue as the draft room.</p>
        {room.isPending ? (
          <p className="py-6 text-center text-sm text-muted-foreground">Loading your queue…</p>
        ) : room.isError ? (
          <p className="py-6 text-center text-sm text-destructive">Couldn't load your queue. Pull to refresh.</p>
        ) : (
          <QueueList queue={queue} byId={boardById} onChange={(ids) => void saveQueue(ids)} />
        )}

        {suggestions.length > 0 && (
          <div className="mt-3">
            <p className="mb-1.5 text-[10px] font-bold uppercase text-muted-foreground">Top available</p>
            <ul className="space-y-1.5">
              {suggestions.map((p) => (
                <li key={p.id} className="flex items-center gap-2 rounded-xl border border-dashed border-border px-2 py-1.5">
                  <span className="num w-6 text-center text-[11px] text-muted-foreground">{p.rank}</span>
                  <PlayerHead name={p.name} headshot={p.headshot} position={p.position} nflTeam={p.nflTeam} size={28} />
                  <span className="min-w-0 flex-1 truncate text-sm font-semibold">{p.name}</span>
                  <PosChip position={p.position} />
                  <button type="button" onClick={() => void saveQueue([...queue, p.id])} aria-label={`Add ${p.name} to queue`} className="rounded-full bg-primary/15 p-1.5 text-primary active:bg-primary/25">
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
        <Link to="/draft" className="mt-3 flex h-10 items-center justify-center gap-1.5 rounded-xl border border-border bg-surface-2 text-xs font-semibold">
          <Search className="h-3.5 w-3.5" />Find more players in the draft room
        </Link>
      </section>
    </div>
  );
}
