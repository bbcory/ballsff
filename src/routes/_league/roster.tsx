import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { UserSquare2 } from "lucide-react";
import { toast } from "sonner";

import { SectionCard } from "@/components/league/section-card";
import { Button } from "@/components/ui/button";
import { useOpenPlayer } from "@/lib/player-sheet";
import { useActiveLeague } from "@/lib/active-league";
import { leagueBundleQuery, teamWeekQuery, weekInfoQuery } from "@/lib/engine-queries";
import { rosterAddDrop, saveTeamLineup } from "@/lib/engine.functions";

export const Route = createFileRoute("/_league/roster")({
  head: () => ({
    meta: [
      { title: "My Roster — BB Fantasy" },
      { name: "description", content: "Set your starters, move players to IR and drop players from your fantasy roster." },
      { property: "og:title", content: "My Roster — BB Fantasy" },
      { property: "og:description", content: "Set your starters, move players to IR and drop players from your fantasy roster." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: RosterPage,
});

const SLOT_LABEL: Record<string, string> = { DEF: "D/ST", BN: "BE", IR: "IR" };

function slotAccepts(slot: string, position: string) {
  if (slot === "BN" || slot === "IR") return true;
  if (slot === "FLEX") return ["RB", "WR", "TE"].includes(position);
  if (slot === "SUPERFLEX") return ["QB", "RB", "WR", "TE"].includes(position);
  if (slot === "W-R") return ["RB", "WR"].includes(position);
  return slot === position;
}

function StatusDot({ status }: { status: string }) {
  const tone =
    status === "in" ? "bg-emerald-400 animate-pulse" : status === "post" ? "bg-muted-foreground/50" : "bg-sky-400";
  return <span className={`inline-block h-1.5 w-1.5 rounded-full ${tone}`} />;
}

function RosterPage() {
  const { activeLeagueId } = useActiveLeague();
  const qc = useQueryClient();
  const bundle = useQuery(leagueBundleQuery(activeLeagueId));
  const info = useQuery(weekInfoQuery(activeLeagueId));
  const teamId = bundle.data?.myTeamId ?? null;
  const [week, setWeek] = useState<number | null>(null);

  useEffect(() => {
    if (info.data && week === null) setWeek(info.data.week);
  }, [info.data, week]);

  const teamWeek = useQuery(teamWeekQuery(activeLeagueId, teamId, week));
  const [draft, setDraft] = useState<Record<string, string | null>>({});

  useEffect(() => {
    if (!teamWeek.data) return;
    setDraft(Object.fromEntries(teamWeek.data.slots.map((s) => [s.slotId, s.player?.id ?? null])));
  }, [teamWeek.data]);

  const roster = useMemo(() => {
    const rows = (teamWeek.data?.slots ?? []).flatMap((s) => (s.player ? [s.player] : []));
    return [...rows, ...(teamWeek.data?.unassigned ?? [])];
  }, [teamWeek.data]);

  const save = useMutation({
    mutationFn: () =>
      saveTeamLineup({
        data: {
          leagueId: activeLeagueId!,
          teamId: teamId!,
          week: week!,
          assignments: Object.entries(draft).map(([slotId, playerId]) => ({ slotId, playerId })),
        },
      }),
    onSuccess: () => {
      toast.success("Lineup saved.");
      void qc.invalidateQueries({ queryKey: ["engine"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const drop = useMutation({
    mutationFn: (playerId: string) =>
      rosterAddDrop({ data: { leagueId: activeLeagueId!, teamId: teamId!, dropPlayerId: playerId } }),
    onSuccess: () => {
      toast.success("Player dropped.");
      void qc.invalidateQueries({ queryKey: ["engine"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (!teamId) {
    return <p className="text-sm text-muted-foreground">You do not own a team in this league yet.</p>;
  }

  const used = new Set(Object.values(draft).filter(Boolean) as string[]);
  const openPlayer = useOpenPlayer();
  const data = teamWeek.data;

  return (
    <div className="space-y-3">
      <SectionCard
        title={data?.team?.name ?? "My roster"}
        eyebrow={`Week ${week ?? "—"}`}
        icon={UserSquare2}
        weight="hero"
        action={
          <select
            value={week ?? ""}
            onChange={(e) => setWeek(Number(e.target.value))}
            className="min-h-9 rounded-lg border border-border bg-surface-2 px-2 text-sm"
            aria-label="Choose week"
          >
            {Array.from({ length: info.data?.weeks ?? 14 }, (_, i) => i + 1).map((w) => (
              <option key={w} value={w}>
                Wk {w}
              </option>
            ))}
          </select>
        }
      >
        <div className="mb-3 grid grid-cols-3 gap-2 text-center">
          <div className="rounded-lg bg-surface-2/60 py-2">
            <p className="text-[10px] uppercase text-muted-foreground">Points</p>
            <p className="text-lg font-bold tabular-nums">{(data?.actual ?? 0).toFixed(1)}</p>
          </div>
          <div className="rounded-lg bg-surface-2/60 py-2">
            <p className="text-[10px] uppercase text-muted-foreground">Live proj</p>
            <p className="text-lg font-bold tabular-nums">{(data?.liveProjected ?? data?.projected ?? 0).toFixed(1)}</p>
          </div>
          <div className="rounded-lg bg-surface-2/60 py-2">
            <p className="text-[10px] uppercase text-muted-foreground">Yet to play</p>
            <p className="text-lg font-bold tabular-nums">{data?.yetToPlay ?? 0}</p>
          </div>
        </div>

        {teamWeek.isLoading && <p className="text-sm text-muted-foreground">Loading your roster…</p>}

        <ul className="space-y-1.5">
          {(data?.slots ?? []).map((s) => {
            const legal = roster.filter((p) => slotAccepts(s.slot, p.position) && (!used.has(p.id) || draft[s.slotId] === p.id));
            const p = s.player;
            return (
              <li key={s.slotId} className="rounded-lg border border-border bg-surface-2/60 px-2.5 py-2">
                <div className="flex items-center gap-2">
                  <span className="w-9 shrink-0 text-[11px] font-bold uppercase text-muted-foreground">
                    {SLOT_LABEL[s.slot] ?? s.slot}
                  </span>
                  <select
                    value={draft[s.slotId] ?? ""}
                    onChange={(e) => setDraft((d) => ({ ...d, [s.slotId]: e.target.value || null }))}
                    className="min-h-10 min-w-0 flex-1 rounded-lg border border-border bg-background px-2 text-sm"
                    aria-label={`${s.slot} slot`}
                  >
                    <option value="">Empty</option>
                    {legal.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.name} · {o.position} {o.nflTeam || ""}
                      </option>
                    ))}
                  </select>
                </div>
                {p && (
                  <div className="mt-1 flex items-center justify-between gap-2 pl-11 text-[11px] text-muted-foreground">
                    <button
                      type="button"
                      onClick={() => openPlayer(p.id)}
                      className="flex min-w-0 items-center gap-1.5 truncate text-left"
                    >
                      <StatusDot status={p.gameStatus} />
                      <span className="truncate">
                        {p.name} · {p.opponent}
                        {p.gameStatus === "in" ? ` · Q${p.period} ${p.clock}` : p.gameStatus === "post" ? " · Final" : ""}
                      </span>
                    </button>
                    <span className="flex shrink-0 items-center gap-2 tabular-nums">
                      <span className="font-semibold text-foreground">{p.points.toFixed(1)}</span>
                      <span>proj {p.liveProjected.toFixed(1)}</span>
                      <button
                        type="button"
                        onClick={() => {
                          if (confirm(`Drop ${p.name}?`)) drop.mutate(p.id);
                        }}
                        className="rounded-md border border-border px-1.5 py-0.5 font-semibold text-destructive"
                      >
                        Drop
                      </button>
                    </span>
                  </div>
                )}
              </li>
            );
          })}
        </ul>

        <div className="mt-3 flex items-center justify-between gap-3">
          <Link to="/players" className="text-xs font-semibold text-primary">
            Add a free agent
          </Link>
          <Button onClick={() => save.mutate()} disabled={save.isPending}>
            {save.isPending ? "Saving…" : "Save lineup"}
          </Button>
        </div>
      </SectionCard>
    </div>
  );
}
