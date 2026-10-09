/** Pre-draft state: order, rounds, clock — folded into the room itself. */
import { useEffect, useState } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";

import { useActiveLeague } from "@/lib/active-league";
import { leagueSettingsQuery } from "@/lib/engine-queries";

import type { DraftRoomTeam } from "@/lib/draft-room.functions";

const SECONDS_CHOICES = [30, 45, 60, 90, 120, 180, 300];

export function DraftSetup({
  teams,
  isCommish,
  isDynasty,
  myTeamId,
  onStart,
  onSetOrder,
  onStartRookie,
  starting,
}: {
  teams: DraftRoomTeam[];
  isCommish: boolean;
  isDynasty: boolean;
  myTeamId: string | null;
  onStart: (rounds: number, seconds: number) => void;
  onSetOrder: (teamIds: string[]) => void;
  onStartRookie: () => void;
  starting: boolean;
}) {
  const initial = [...teams].sort((a, b) => (a.draftSlot ?? 99) - (b.draftSlot ?? 99)).map((t) => t.id);
  const [order, setOrder] = useState<string[]>(initial);
  const [rounds, setRounds] = useState(15);
  const [seconds, setSeconds] = useState(90);

  const { activeLeagueId } = useActiveLeague();
  const { data: settingsData } = useQuery(leagueSettingsQuery(activeLeagueId));
  // Start from the league's saved draft rules instead of fixed numbers.
  useEffect(() => {
    const d = settingsData?.settings?.draft;
    if (!d) return;
    setRounds(d.rounds);
    setSeconds(d.seconds_per_pick);
  }, [settingsData]);

  useEffect(() => setOrder(initial), [teams]); // eslint-disable-line react-hooks/exhaustive-deps

  const byId = new Map(teams.map((t) => [t.id, t]));
  const move = (index: number, dir: -1 | 1) => {
    const next = [...order];
    const target = index + dir;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target]!, next[index]!];
    setOrder(next);
    onSetOrder(next);
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-3 py-3">
      <div className="panel p-3">
        <h2 className="font-display text-sm font-bold uppercase tracking-widest">Draft setup</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          {isDynasty
            ? "Rookie drafts use your dynasty pick order. Start when everyone's ready."
            : isCommish
              ? "Set the order, pick the rounds and clock, then start the draft."
              : "The commissioner sets the order and starts the draft."}
        </p>

        {isCommish && (
          <div className="mt-3 grid grid-cols-2 gap-2">
            <label className="block">
              <span className="mb-1 block text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Rounds</span>
              <input
                type="number"
                min={1}
                max={30}
                value={rounds}
                onChange={(e) => setRounds(Math.max(1, Math.min(30, Number(e.target.value) || 15)))}
                className="num h-10 w-full rounded-lg border border-border bg-surface-2 px-3 text-sm"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Seconds / pick</span>
              <select
                value={seconds}
                onChange={(e) => setSeconds(Number(e.target.value))}
                className="num h-10 w-full rounded-lg border border-border bg-surface-2 px-2 text-sm"
              >
                {SECONDS_CHOICES.map((s) => (
                  <option key={s} value={s}>
                    {s}s
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}
      </div>

      {isDynasty && isCommish && (
        <button
          type="button"
          disabled={starting}
          onClick={onStartRookie}
          className="mt-3 h-12 w-full rounded-xl bg-primary text-sm font-bold uppercase tracking-widest text-primary-foreground disabled:opacity-50"
        >
          Start rookie draft
        </button>
      )}
      {isDynasty && !isCommish && (
        <p className="mt-3 rounded-xl border border-border bg-surface-2 px-3 py-2.5 text-xs text-muted-foreground">
          Rookie draft order follows traded picks automatically. The commissioner opens the room.
        </p>
      )}

      {isCommish && (
        <Link to="/league-settings" className="mt-3 block rounded-xl border border-border bg-surface-2 px-3 py-2.5 text-xs font-semibold text-primary">
          {teams.length} teams — change league size, scoring and roster in League settings →
        </Link>
      )}

      <section className="mt-3">
        <h3 className="mb-1.5 px-1 text-[11px] font-bold uppercase tracking-[0.18em] text-muted-foreground">Draft order</h3>
        <ul className="overflow-hidden rounded-xl border border-border">
          {order.map((id, i) => {
            const team = byId.get(id);
            if (!team) return null;
            return (
              <li
                key={id}
                className={`flex items-center gap-2.5 border-b border-border bg-surface-2/40 px-3 py-2.5 last:border-b-0 ${
                  id === myTeamId ? "bg-primary/5" : ""
                }`}
              >
                <span className="num w-5 text-center text-sm font-bold text-muted-foreground">{i + 1}</span>
                <span className="min-w-0 flex-1 truncate text-sm font-semibold">{team.name}</span>
                {id === myTeamId && (
                  <span className="rounded bg-primary/15 px-1.5 py-0.5 text-[10px] font-bold uppercase text-primary">You</span>
                )}
                {isCommish && (
                  <span className="flex shrink-0 flex-col">
                    <button
                      type="button"
                      onClick={() => move(i, -1)}
                      aria-label="Move up"
                      className="rounded p-0.5 text-muted-foreground active:bg-surface-2"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => move(i, 1)}
                      aria-label="Move down"
                      className="rounded p-0.5 text-muted-foreground active:bg-surface-2"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      {!isDynasty && isCommish && (
        <button
          type="button"
          disabled={starting || order.length < 2}
          onClick={() => onStart(rounds, seconds)}
          className="mt-4 h-12 w-full rounded-xl bg-primary text-sm font-bold uppercase tracking-widest text-primary-foreground disabled:opacity-50"
        >
          {starting ? "Starting…" : "Start draft"}
        </button>
      )}
    </div>
  );
}
