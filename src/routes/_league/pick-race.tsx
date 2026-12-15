import { lazy, Suspense, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Sparkles } from "lucide-react";

import { PickRace } from "@/components/dynasty/pick-race";
import { PageHeader } from "@/components/league/page-header";
import { useActiveLeague } from "@/lib/active-league";
import { isDailySport } from "@/lib/fantasy-sports";
import { useAuth } from "@/lib/auth";
import { pickRaceQuery } from "@/lib/dynasty-queries";
import { getSeasonReveal } from "@/lib/season-reveal.functions";
import type { RevealData } from "@/lib/season-reveal";

const SeasonReveal = lazy(() => import("@/components/season-reveal/season-reveal"));

export const Route = createFileRoute("/_league/pick-race")({
  head: () => ({
    meta: [
      { title: "Race to the 1.01 — BB Sports" },
      { name: "description", content: "Who's leading the race for next year's first rookie pick in your dynasty league, updated as scores come in." },
    ],
  }),
  component: PickRacePage,
});

/** Race to the first pick, on its own screen (League menu → Dynasty, league home, Standings). */
function PickRacePage() {
  const { activeLeagueId, activeLeague } = useActiveLeague();
  const football = !isDailySport(activeLeague?.sport);
  return (
    <div className="space-y-3">
      <PageHeader title="Race to the 1.01" description="Who's in line for next year's first rookie pick, counting this week's scores as they come in." />
      {activeLeague?.isDynasty && football ? (
        <>
          <PickRace leagueId={activeLeagueId} myTeamId={activeLeague?.myTeamId ?? null} />
          <RevealButton leagueId={activeLeagueId} />
        </>
      ) : (
        <p className="rounded-2xl border border-border bg-card px-3 py-3 text-xs text-muted-foreground">This is for football dynasty leagues. <Link to="/standings" className="font-semibold text-primary">Standings</Link></p>
      )}
    </div>
  );
}

/** Replays the season reveal once the order is final; the site admin can preview it any time. Plays right here. */
function RevealButton({ leagueId }: { leagueId: string | null }) {
  const { isSiteAdmin } = useAuth();
  const { data } = useQuery(pickRaceQuery(leagueId));
  const decided = Boolean(data && data.enabled && data.decided);
  const [state, setState] = useState<"idle" | "loading" | string>("idle");
  const [show, setShow] = useState<RevealData | null>(null);
  if (!leagueId || (!decided && !isSiteAdmin)) return null;
  const open = async () => {
    setState("loading");
    try {
      const d = await getSeasonReveal({ data: { leagueId, preview: true } });
      if (d && !("pending" in d)) { setShow(d); setState("idle"); }
      else setState("The reveal unlocks once the regular season is final and the playoffs are seeded. Try again in a minute.");
    } catch (e) {
      setState(`Couldn't load the reveal: ${e instanceof Error ? e.message : "unknown error"}`);
    }
  };
  return (
    <>
      <button
        type="button"
        disabled={state === "loading"}
        onClick={() => void open()}
        className="flex w-full items-center justify-center gap-2 rounded-2xl border border-dynasty/40 bg-card px-3 py-3 text-sm font-bold text-dynasty active:bg-surface-2 disabled:opacity-60"
      >
        <Sparkles className="h-4 w-4" />
        {state === "loading" ? "Loading the reveal…" : decided ? "Watch the season reveal" : "Preview the season reveal (admin)"}
      </button>
      {state !== "idle" && state !== "loading" ? <p className="px-1 text-xs text-muted-foreground">{state}</p> : null}
      {show ? (
        <Suspense fallback={null}>
          <SeasonReveal data={show} onDone={() => setShow(null)} />
        </Suspense>
      ) : null}
    </>
  );
}
