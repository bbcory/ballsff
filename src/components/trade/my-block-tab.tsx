import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";

import { PlayerHead, PosChip } from "@/components/draft/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { setBlockStatusFn, setPickBlockFn, saveWantsFn } from "@/lib/trade-block.functions";
import { ValueGrade } from "./value-grade";
import {
  BLOCK_LABELS,
  BLOCK_TONE,
  type BlockStatus,
  type TradeHubData,
} from "@/lib/trade-block-types";
import { positionFilters } from "@/lib/fantasy-sports";

const STATUSES: BlockStatus[] = ["shopping", "listening", "untouchable"];
/** Your own shop window: what you'll move, what you won't, what you want. */
export function MyBlockTab({ leagueId, hub }: { leagueId: string; hub: TradeHubData }) {
  const qc = useQueryClient();
  const setStatus = useServerFn(setBlockStatusFn);
  const setPick = useServerFn(setPickBlockFn);
  const saveWants = useServerFn(saveWantsFn);
  const myTeamId = hub.myTeamId;

  const mine = hub.players.filter((p) => p.teamId === myTeamId);
  const maxValue = Math.max(1, ...hub.players.map((player) => player.value));
  const myPicks = hub.picks.filter((p) => p.teamId === myTeamId && !p.pickId.startsWith("su:"));
  const myWants = hub.wants.find((w) => w.teamId === myTeamId);

  const [positions, setPositions] = useState<string[]>(myWants?.positions ?? []);
  const [note, setNote] = useState(myWants?.note ?? "");
  const [busy, setBusy] = useState(false);
  const positionOptions = positionFilters(hub.sport).slice(1);

  useEffect(() => {
    setPositions(myWants?.positions ?? []);
    setNote(myWants?.note ?? "");
  }, [myWants?.positions, myWants?.note]);

  const refresh = () => qc.invalidateQueries({ queryKey: ["engine", "trade-hub", leagueId] });

  if (!myTeamId) {
    return <p className="panel px-4 py-8 text-center text-sm text-muted-foreground">You don't have a team in this league.</p>;
  }

  async function pickStatus(playerId: string, status: BlockStatus | null, asking?: string[]) {
    setBusy(true);
    try {
      await setStatus({ data: { leagueId, teamId: myTeamId!, playerId, status, ...(asking ? { asking } : {}) } });
      await refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "That did not save.");
    } finally {
      setBusy(false);
    }
  }

  async function pickBlock(pickId: string, status: BlockStatus | null) {
    setBusy(true);
    try {
      await setPick({ data: { leagueId, teamId: myTeamId!, pickId, status } });
      await refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "That did not save.");
    } finally {
      setBusy(false);
    }
  }

  async function submitWants() {
    setBusy(true);
    try {
      await saveWants({ data: { leagueId, teamId: myTeamId!, positions, rounds: [], note } });
      toast.success("Saved — the league can see what you're after.");
      await refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "That did not save.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3">
      <section className="panel p-3">
        <p className="mb-2 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
          What you're after
        </p>
        <div className="mb-2 flex flex-wrap gap-1.5">
          {positionOptions.map((p) => {
            const on = positions.includes(p);
            return (
              <button
                key={p}
                type="button"
                onClick={() => setPositions(on ? positions.filter((x) => x !== p) : [...positions, p])}
                className={`h-7 rounded-md px-3 text-[11px] font-semibold uppercase ${
                  on ? "bg-primary text-primary-foreground" : "bg-surface-2 text-muted-foreground"
                }`}
              >
                {p}
              </button>
            );
          })}
        </div>
        <Input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder={hub.sport === "nba" ? "e.g. need assists and steals, open to a package" : hub.sport === "nhl" ? "e.g. need a goalie, open to a package" : hub.sport === "mlb" ? "e.g. need starting pitching and steals" : "e.g. need a starting running back, will pay up"}
          className="h-10 bg-surface-2"
        />
        <Button size="sm" className="mt-2" disabled={busy} onClick={submitWants}>
          Save
        </Button>
      </section>

      <section>
        <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
          Your roster
        </p>
        <div className="panel divide-y divide-border">
          {mine.map((p) => (
            <div key={p.playerId} className="px-3 py-2">
              <div className="flex items-center gap-2.5">
                <PlayerHead
                  name={p.name}
                  headshot={p.headshot}
                  position={p.position}
                  nflTeam={p.nflTeam}
                  size={32}
                  round
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px] font-semibold">{p.name}</p>
                  <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-muted-foreground">
                    <PosChip position={p.position} />
                    <span>{p.nflTeam}</span>
                    {p.targetedBy.length > 0 && (
                      <span className="text-warning">
                        {p.targetedBy.length} team{p.targetedBy.length > 1 ? "s" : ""} want him
                      </span>
                    )}
                  </div>
                </div>
                <ValueGrade value={p.value} maxValue={maxValue} compact />
              </div>
              <div className="mt-1.5 flex gap-1.5">
                {STATUSES.map((s) => {
                  const on = p.status === s;
                  return (
                    <button
                      key={s}
                      type="button"
                      disabled={busy}
                      onClick={() => pickStatus(p.playerId, on ? null : s)}
                      className={`h-7 flex-1 rounded-md border text-[10px] font-bold uppercase tracking-widest ${
                        on ? BLOCK_TONE[s] : "border-border bg-surface-2 text-muted-foreground"
                      }`}
                    >
                      {BLOCK_LABELS[s]}
                    </button>
                  );
                })}
              </div>
              {(p.status === "shopping" || p.status === "listening") && (
                <div className="mt-1.5 flex flex-wrap items-center gap-1">
                  <span className="mr-0.5 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">Asking</span>
                  {positionOptions.map((pos) => {
                    const ask = p.asking ?? [];
                    const on = ask.includes(pos);
                    return (
                      <button
                        key={pos}
                        type="button"
                        disabled={busy}
                        onClick={() => pickStatus(p.playerId, p.status, on ? ask.filter((x) => x !== pos) : [...ask, pos])}
                        className={`h-6 rounded px-2 text-[10px] font-semibold uppercase ${on ? "bg-primary text-primary-foreground" : "bg-surface-2 text-muted-foreground"}`}
                      >
                        {pos}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {hub.dynasty && myPicks.length > 0 && (
        <section>
          <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
            Your picks
          </p>
          <div className="panel divide-y divide-border">
            {myPicks.map((p) => (
              <div key={p.pickId} className="flex items-center gap-2 px-3 py-2">
                <span className="min-w-0 flex-1 truncate text-[13px] font-semibold">{p.label}</span>
                {STATUSES.map((s) => {
                  const on = p.status === s;
                  return (
                    <button
                      key={s}
                      type="button"
                      disabled={busy}
                      onClick={() => pickBlock(p.pickId, on ? null : s)}
                      className={`h-7 rounded-md border px-2 text-[10px] font-bold uppercase tracking-widest ${
                        on ? BLOCK_TONE[s] : "border-border bg-surface-2 text-muted-foreground"
                      }`}
                    >
                      {BLOCK_LABELS[s]}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
