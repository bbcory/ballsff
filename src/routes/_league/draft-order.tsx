import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";

import { PageHeader } from "@/components/league/page-header";
import { YouTag } from "@/components/league/you-tag";
import { ReplayRevealButton } from "@/components/draft/order-reveal";
import { useActiveLeague } from "@/lib/active-league";
import { leagueBundleQuery, leagueSettingsQuery, teamOwnersQuery } from "@/lib/engine-queries";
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
      { title: "Draft Order — BB Sports" },
      {
        name: "description",
        content: "Round-by-round draft order for your league, built from your own draft settings.",
      },
      { property: "og:title", content: "Draft Order — BB Sports" },
      { property: "og:description", content: "Every pick of your league's draft, in order." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: DraftOrderPage,
});

function DraftOrderPage() {
  const { activeLeagueId: leagueId } = useActiveLeague();
  const bundle = useQuery(leagueBundleQuery(leagueId));
  const settings = useQuery(leagueSettingsQuery(leagueId));
  const owners = useQuery(teamOwnersQuery(leagueId));
  const ownerName = new Map((owners.data?.teams ?? []).map((t) => [t.id, t.ownerName]));
  const [roundFilter, setRoundFilter] = useState("all");

  const myTeamId = bundle.data?.myTeamId ?? null;
  const order = useMemo(() => {
    const teams = bundle.data?.teams ?? [];
    return [...teams].sort((a, b) => (a.draft_slot ?? 99) - (b.draft_slot ?? 99));
  }, [bundle.data]);

  const totalRounds = settings.data?.settings?.draft?.rounds ?? 16;
  const isSnake = (settings.data?.settings?.draft?.type ?? "snake") === "snake";

  const rounds = Array.from({ length: totalRounds }, (_, i) => i + 1).filter(
    (r) => roundFilter === "all" || Number(roundFilter) === r,
  );

  if (!leagueId) {
    return (
      <>
        <PageHeader eyebrow="Draft" title="Draft order" />
        <p className="panel px-6 py-12 text-center text-sm text-muted-foreground">Pick a league first.</p>
      </>
    );
  }

  return (
    <>
      <PageHeader
        eyebrow="Draft"
        title="Draft order"
        description={`${totalRounds} rounds · ${isSnake ? "Snake" : "Linear"} order · ${order.length} teams`}
        action={
          <div className="flex items-center gap-2">
          <ReplayRevealButton />
          <Select value={roundFilter} onValueChange={setRoundFilter}>
            <SelectTrigger className="h-10 w-36 bg-surface-2">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All rounds</SelectItem>
              {Array.from({ length: totalRounds }, (_, i) => i + 1).map((r) => (
                <SelectItem key={r} value={String(r)}>
                  Round {r}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          </div>
        }
      />

      {order.length === 0 ? (
        <p className="panel px-6 py-12 text-center text-sm text-muted-foreground">
          No teams in this league yet.
        </p>
      ) : (
        <div className="space-y-5">
          {rounds.map((round) => {
            const reversed = isSnake && round % 2 === 0;
            const teamsThisRound = reversed ? [...order].reverse() : order;
            return (
              <section key={round} className="panel overflow-hidden">
                <header className="flex items-center justify-between border-b border-border bg-surface-2 px-4 py-2.5">
                  <h2 className="text-sm font-bold uppercase tracking-widest">Round {round}</h2>
                  {reversed && (
                    <span className="text-[10px] font-bold uppercase tracking-widest text-primary">
                      Reverse
                    </span>
                  )}
                </header>
                <ul className="divide-y divide-border">
                  {teamsThisRound.map((team, index) => {
                    const overall = (round - 1) * order.length + index + 1;
                    const mine = team.id === myTeamId;
                    return (
                      <li
                        key={team.id}
                        className={`flex items-center gap-3 px-4 py-2.5 ${mine ? "bg-primary/5" : ""}`}
                      >
                        <span className="num w-14 shrink-0 text-xs text-muted-foreground">
                          {round}.{String(index + 1).padStart(2, "0")}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold">
                            {team.name}
                            {mine && <YouTag />}
                          </span>
                          <span className="block truncate text-[11px] text-muted-foreground">{ownerName.get(team.id) ?? "Open team"}</span>
                        </span>
                        <span className="num shrink-0 text-xs text-muted-foreground">#{overall}</span>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
        </div>
      )}
    </>
  );
}
