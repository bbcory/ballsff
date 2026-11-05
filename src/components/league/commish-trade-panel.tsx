import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { ArrowLeftRight, Check } from "lucide-react";

import { useActiveLeague } from "@/lib/active-league";
import { leagueBundleQuery, leagueRostersQuery } from "@/lib/engine-queries";
import { commishExecuteLeagueTrade } from "@/lib/engine.functions";
import { Button } from "@/components/ui/button";
import { SectionCard } from "@/components/league/section-card";
import { LoadingLine } from "@/components/loading";

/**
 * Lets the commissioner record a trade the two managers already agreed on and
 * apply it straight to both rosters — no offer or review step.
 */
export function CommishTradePanel() {
  const { activeLeagueId } = useActiveLeague();
  const bundle = useQuery(leagueBundleQuery(activeLeagueId));
  const rosters = useQuery(leagueRostersQuery(activeLeagueId));
  const queryClient = useQueryClient();
  const execute = useServerFn(commishExecuteLeagueTrade);

  const teams = bundle.data?.teams ?? [];
  const rows = rosters.data?.rows ?? [];

  const [teamA, setTeamA] = useState("");
  const [teamB, setTeamB] = useState("");
  const [sendA, setSendA] = useState<string[]>([]);
  const [sendB, setSendB] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const rosterA = useMemo(() => rows.filter((r) => r.teamId === teamA), [rows, teamA]);
  const rosterB = useMemo(() => rows.filter((r) => r.teamId === teamB), [rows, teamB]);

  const toggle = (list: string[], set: (v: string[]) => void, id: string) =>
    set(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

  const reset = () => {
    setSendA([]);
    setSendB([]);
  };

  const submit = async () => {
    if (!activeLeagueId || !teamA || !teamB) return;
    setBusy(true);
    try {
      await execute({
        data: {
          leagueId: activeLeagueId,
          fromTeamId: teamA,
          toTeamId: teamB,
          sendPlayerIds: sendA,
          receivePlayerIds: sendB,
          note: "Processed by the commissioner",
        },
      });
      toast.success("Trade processed. Both rosters are updated.");
      reset();
      await queryClient.invalidateQueries({ queryKey: ["engine"] });
      await queryClient.invalidateQueries({ queryKey: ["league"] });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not process that trade.");
    } finally {
      setBusy(false);
    }
  };

  const canSubmit =
    Boolean(teamA) && Boolean(teamB) && teamA !== teamB && sendA.length + sendB.length > 0 && !busy;

  return (
    <SectionCard title="Process a trade" icon={ArrowLeftRight}>
      <p className="mb-4 text-sm text-muted-foreground">
        Pick both teams, tap the players each side is giving up, then process it. The players swap
        rosters right away and the move shows in the league feed.
      </p>

      <div className="grid gap-4 sm:grid-cols-2">
        <TeamColumn
          label="Team A gives up"
          teams={teams}
          value={teamA}
          onTeam={(id) => {
            setTeamA(id);
            setSendA([]);
          }}
          roster={rosterA}
          selected={sendA}
          onToggle={(id) => toggle(sendA, setSendA, id)}
          loading={rosters.isLoading}
        />
        <TeamColumn
          label="Team B gives up"
          teams={teams}
          value={teamB}
          onTeam={(id) => {
            setTeamB(id);
            setSendB([]);
          }}
          roster={rosterB}
          selected={sendB}
          onToggle={(id) => toggle(sendB, setSendB, id)}
          loading={rosters.isLoading}
        />
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Button disabled={!canSubmit} onClick={() => void submit()}>
          <Check className="mr-1.5 h-3.5 w-3.5" /> {busy ? "Processing…" : "Process trade"}
        </Button>
        <Button variant="outline" onClick={reset} disabled={busy}>
          Clear players
        </Button>
      </div>
    </SectionCard>
  );
}

type RosterRow = { playerId: string; name: string; position: string; nflTeam: string };

function TeamColumn({
  label,
  teams,
  value,
  onTeam,
  roster,
  selected,
  onToggle,
  loading,
}: {
  label: string;
  teams: { id: string; name: string }[];
  value: string;
  onTeam: (id: string) => void;
  roster: RosterRow[];
  selected: string[];
  onToggle: (id: string) => void;
  loading: boolean;
}) {
  return (
    <div className="rounded-xl border border-border bg-surface-2 p-3">
      <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.18em] text-primary">{label}</p>
      <select
        value={value}
        onChange={(e) => onTeam(e.target.value)}
        className="mb-3 h-11 w-full rounded-lg border border-border bg-background px-2 text-sm"
      >
        <option value="">Choose a team…</option>
        {teams.map((t) => (
          <option key={t.id} value={t.id}>
            {t.name}
          </option>
        ))}
      </select>

      {!value && <p className="text-xs text-muted-foreground">Pick a team to see its players.</p>}
      {value && loading && <LoadingLine className="text-xs text-muted-foreground">Loading roster…</LoadingLine>}
      {value && !loading && roster.length === 0 && (
        <p className="text-xs text-muted-foreground">No players on that roster.</p>
      )}

      <ul className="max-h-72 space-y-1 overflow-y-auto">
        {roster.map((p) => {
          const on = selected.includes(p.playerId);
          return (
            <li key={p.playerId}>
              <button
                type="button"
                onClick={() => onToggle(p.playerId)}
                className={`flex min-h-11 w-full items-center gap-2 rounded-lg border px-2.5 py-2 text-left text-sm ${
                  on ? "border-primary/60 bg-primary/10" : "border-border bg-background"
                }`}
              >
                <span className="min-w-0 flex-1 truncate font-medium">{p.name}</span>
                <span className="shrink-0 text-[11px] uppercase tracking-widest text-muted-foreground">
                  {p.position} · {p.nflTeam}
                </span>
                {on && <Check className="h-3.5 w-3.5 shrink-0 text-primary" />}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
