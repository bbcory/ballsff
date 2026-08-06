import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";

import { useLeague, useMyLeagueTeam } from "@/lib/league-hooks";
import { MINE_ROW, YouTag } from "@/components/league/you-tag";
import { PageHeader } from "@/components/league/page-header";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export const Route = createFileRoute("/_league/draft-order")({
  head: () => ({
    meta: [
      { title: "Draft Order — Balls League" },
      {
        name: "description",
        content:
          "Full 16-round snake draft order for the league, round by round, with current pick owners.",
      },
      { property: "og:title", content: "Draft Order — Balls League" },
      { property: "og:description", content: "Every slot of the 16-round snake draft, in order." },
    ],
  }),
  component: DraftOrderPage,
});

const ROUNDS = 16;

function DraftOrderPage() {
  const data = useLeague();
  const { teamId: myTeamId } = useMyLeagueTeam();
  const [roundFilter, setRoundFilter] = useState<string>("all");

  const order = useMemo(
    () => [...data.teams].sort((a, b) => a.sort_order - b.sort_order),
    [data.teams],
  );

  const teamById = useMemo(() => new Map(data.teams.map((t) => [t.id, t])), [data.teams]);
  const year = useMemo(
    () => (data.picks.length ? Math.min(...data.picks.map((p) => p.year)) : new Date().getFullYear()),
    [data.picks],
  );

  const ownerFor = (teamId: string, round: number) => {
    const pick = data.picks.find(
      (p) => p.year === year && p.round === round && p.original_team_id === teamId,
    );
    if (!pick) return null;
    return teamById.get(pick.current_team_id) ?? null;
  };

  const rounds = Array.from({ length: ROUNDS }, (_, i) => i + 1).filter(
    (r) => roundFilter === "all" || Number(roundFilter) === r,
  );

  if (order.length === 0) {
    return (
      <>
        <PageHeader eyebrow="Draft" title="Draft Order" />
        <p className="panel px-6 py-12 text-center text-sm text-muted-foreground">
          Add teams to see the draft order.
        </p>
      </>
    );
  }

  return (
    <>
      <PageHeader
        eyebrow="Draft"
        title="Draft Order"
        description={`${ROUNDS}-round snake draft. Round 1 runs 1 → ${order.length}, then every even round reverses.`}
      />

      <div className="mb-5 flex flex-wrap items-center gap-3">
        <Select value={roundFilter} onValueChange={setRoundFilter}>
          <SelectTrigger className="h-11 w-44 bg-surface-2">
            <SelectValue placeholder="All rounds" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All rounds</SelectItem>
            {Array.from({ length: ROUNDS }, (_, i) => i + 1).map((r) => (
              <SelectItem key={r} value={String(r)}>
                Round {r}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <p className="text-xs text-muted-foreground">
          <span className="num">{order.length}</span> teams ·{" "}
          <span className="num">{order.length * ROUNDS}</span> total picks
        </p>
      </div>

      <div className="panel mb-5 p-4">
        <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">
          Round 1 order
        </p>
        <ol className="flex flex-wrap gap-2">
          {order.map((team, i) => (
            <li
              key={team.id}
              className={`flex items-center gap-2 rounded-lg border border-border bg-surface-2 px-2.5 py-1.5 text-xs ${
                myTeamId !== null && team.id === myTeamId ? MINE_ROW : ""
              }`}
            >
              <span className="num font-bold text-primary">{i + 1}</span>
              <span className="font-semibold">{team.abbrev}</span>
              <span className="hidden text-muted-foreground sm:inline">{team.name}</span>
            </li>
          ))}
        </ol>
      </div>

      <div className="space-y-4">
        {rounds.map((round) => {
          const reversed = round % 2 === 0;
          const slots = reversed ? [...order].reverse() : order;
          return (
            <section key={round} className="panel p-4">
              <div className="mb-3 flex items-center justify-between gap-3">
                <h2 className="text-sm font-extrabold uppercase tracking-tight">
                  Round <span className="num">{round}</span>
                </h2>
                <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
                  {reversed ? <ArrowUp className="h-3.5 w-3.5" /> : <ArrowDown className="h-3.5 w-3.5" />}
                  {reversed ? "Reverse" : "Forward"}
                </span>
              </div>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {slots.map((team, i) => {
                  const overall = (round - 1) * order.length + i + 1;
                  const owner = ownerFor(team.id, round);
                  const traded = owner && owner.id !== team.id;
                  const mine = myTeamId !== null && (owner?.id ?? team.id) === myTeamId;
                  return (
                    <div
                      key={team.id}
                      className={`flex items-center gap-3 rounded-xl border border-border bg-surface-2 px-3 py-2 ${mine ? MINE_ROW : ""}`}
                    >
                      <span className="num w-12 shrink-0 text-xs font-semibold text-muted-foreground">
                        {round}.{String(i + 1).padStart(2, "0")}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="flex items-center gap-2 truncate text-sm font-semibold">
                          <span className="truncate">{traded ? owner!.name : team.name}</span>
                          {mine && <YouTag />}
                        </p>
                        <p className="truncate text-[11px] text-muted-foreground">
                          {traded ? `via ${team.abbrev}` : team.owner_name || team.abbrev}
                        </p>
                      </div>
                      <span className="num shrink-0 text-[11px] text-muted-foreground">#{overall}</span>
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </>
  );
}
