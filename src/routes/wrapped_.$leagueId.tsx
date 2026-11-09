import { useCallback, useRef } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Sparkles, X } from "lucide-react";

import { WrappedStory } from "@/components/finale/wrapped-story";
import { useAuth } from "@/lib/auth";
import { markSeasonFinaleSeen, seasonFinaleQuery } from "@/lib/season-finale.functions";

export const Route = createFileRoute("/wrapped_/$leagueId")({
  head: () => ({
    meta: [
      { title: "Season Wrapped — BB Sports" },
      { name: "description", content: "Your fantasy season, wrapped: record, MVP, best week, bench regrets, luck, rival and awards." },
      { property: "og:title", content: "Season Wrapped — BB Sports" },
      { property: "og:description", content: "Your fantasy season, wrapped up and ready to share." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: WrappedLeaguePage,
});

function WrappedLeaguePage() {
  const { leagueId } = Route.useParams();
  const { user, ready } = useAuth();
  const q = useQuery({ ...seasonFinaleQuery(leagueId), enabled: ready && !!user });
  const qc = useQueryClient();
  const marked = useRef(false);
  const onDone = useCallback(() => {
    if (marked.current || !q.data || q.data.state !== "final") return;
    marked.current = true;
    void markSeasonFinaleSeen({ data: { leagueId, season: q.data.season, what: "wrapped" } }).then(() => qc.invalidateQueries({ queryKey: ["season-finale", "mine"] })).catch(() => null);
  }, [q.data, leagueId, qc]);

  if (ready && !user) return <Waiting text="Sign in to see your Season Wrapped." />;
  if (q.isLoading || !ready) return <Waiting text="Wrapping up your season…" loading />;
  if (q.isError || !q.data) return <Waiting text="Couldn't load your Wrapped. Try again in a minute." />;
  if (q.data.state === "waiting") return <Waiting text={q.data.waitingNote ?? "Your Wrapped opens when your championship is decided."} />;
  if (!q.data.myWrap) return <Waiting text="You don't have a team in this league's final season." />;
  return <WrappedStory wrap={q.data.myWrap} league={q.data.league} leagueId={leagueId} preview={q.data.state === "preview"} onDone={onDone} />;
}

function Waiting({ text, loading }: { text: string; loading?: boolean }) {
  return (
    <main className="flex min-h-[100dvh] flex-col items-center justify-center bg-background px-8 text-center">
      <Link to="/wrapped" aria-label="Close" className="absolute right-4 top-[max(1rem,var(--safe-top))] flex h-9 w-9 items-center justify-center rounded-full border border-border bg-surface-2 text-muted-foreground"><X className="h-4 w-4" /></Link>
      <Sparkles className={`h-12 w-12 text-primary ${loading ? "animate-pulse" : ""}`} />
      <h1 className="mt-4 font-display text-[36px] uppercase leading-none">Season Wrapped</h1>
      <p className="mt-3 max-w-xs text-[14px] text-muted-foreground">{text}</p>
    </main>
  );
}
