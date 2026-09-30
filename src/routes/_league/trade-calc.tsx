import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, RotateCcw } from "lucide-react";

import { Button } from "@/components/ui/button";
import { TradeWorkspace } from "@/components/trade/offer-builder";
import { useActiveLeague } from "@/lib/active-league";
import { tradeHubQuery } from "@/lib/trade-block-queries";

export const Route = createFileRoute("/_league/trade-calc")({
  head: () => ({
    meta: [
      { title: "Trade Calculator — BB Sports" },
      { name: "description", content: "Build and grade fantasy trades with league scoring, player value, roster fit and lineup impact." },
      { property: "og:title", content: "Trade Calculator — BB Sports" },
      { property: "og:description", content: "Build and grade trades with your league settings, rankings and lineup impact." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: TradeCalcPage,
});

function TradeCalcPage() {
  const { activeLeagueId: leagueId } = useActiveLeague();
  const navigate = useNavigate();
  const hubQuery = useQuery(tradeHubQuery(leagueId));
  const hub = hubQuery.data;
  const [teamA, setTeamA] = useState("");
  const [teamB, setTeamB] = useState("");
  const [sideA, setSideA] = useState<string[]>([]);
  const [sideB, setSideB] = useState<string[]>([]);
  const [picksA, setPicksA] = useState<string[]>([]);
  const [picksB, setPicksB] = useState<string[]>([]);

  useEffect(() => {
    if (!hub || teamA || teamB || hub.teams.length < 2) return;
    const first = hub.myTeamId ?? hub.teams[0]?.id ?? "";
    const second = hub.teams.find((team) => team.id !== first)?.id ?? "";
    setTeamA(first);
    setTeamB(second);
  }, [hub, teamA, teamB]);

  function changeTeamA(value: string) {
    setTeamA(value);
    setSideA([]);
    setPicksA([]);
  }

  function changeTeamB(value: string) {
    setTeamB(value);
    setSideB([]);
    setPicksB([]);
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2 border-b border-border pb-2">
        <div className="min-w-0">
          <p className="text-[9px] font-bold uppercase text-primary">League trade lab</p>
          <h1 className="font-display text-xl uppercase leading-none">Trade calculator</h1>
          <p className="mt-1 text-[11px] text-muted-foreground">Build the package, then see value, lineup fit, and depth impact together.</p>
        </div>
        <Button asChild variant="outline" size="icon" className="h-9 w-9 shrink-0" aria-label="Back to Trade Hub"><Link to="/trades"><ArrowLeft className="h-4 w-4" /></Link></Button>
      </div>

      {!leagueId ? (
        <p className="rounded-lg border border-border bg-surface-1 px-6 py-14 text-center text-sm text-muted-foreground">Pick a league first.</p>
      ) : hubQuery.isLoading || !hub || !teamA || !teamB ? (
        <div className="space-y-3" aria-label="Loading trade calculator">
          <div className="h-40 animate-pulse rounded-lg border border-border bg-surface-1" />
          <div className="grid gap-3 md:grid-cols-2"><div className="h-80 animate-pulse rounded-lg border border-border bg-surface-1" /><div className="h-80 animate-pulse rounded-lg border border-border bg-surface-1" /></div>
        </div>
      ) : (
        <TradeWorkspace
          leagueId={leagueId}
          hub={hub}
          teamA={teamA}
          teamB={teamB}
          sideA={sideA}
          sideB={sideB}
          picksA={picksA}
          picksB={picksB}
          onTeamAChange={changeTeamA}
          onTeamBChange={changeTeamB}
          onSideAChange={setSideA}
          onSideBChange={setSideB}
          onPicksAChange={setPicksA}
          onPicksBChange={setPicksB}
          onSent={() => void navigate({ to: "/trades" })}
        />
      )}
    </div>
  );
}
