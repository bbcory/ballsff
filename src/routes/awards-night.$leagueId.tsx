import { useCallback, useRef } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Trophy, X } from "lucide-react";

import { AwardsNight } from "@/components/finale/awards-night";
import { useAuth } from "@/lib/auth";
import { markSeasonFinaleSeen, seasonFinaleQuery } from "@/lib/season-finale.functions";

export const Route = createFileRoute("/awards-night/$leagueId")({
  head: () => ({
    meta: [
      { title: "Awards Night — BB Sports" },
      { name: "description", content: "Your league's end-of-season awards, revealed one at a time, ending with the champion." },
      { property: "og:title", content: "Awards Night — BB Sports" },
      { property: "og:description", content: "Your league's end-of-season awards, revealed one at a time." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AwardsNightPage,
});

function AwardsNightPage() {
  const { leagueId } = Route.useParams();
  const { user, ready } = useAuth();
  const q = useQuery({ ...seasonFinaleQuery(leagueId), enabled: ready && !!user });
  const qc = useQueryClient();
  const marked = useRef(false);
  const onSeen = useCallback(() => {
    if (marked.current || !q.data || q.data.state !== "final") return;
    marked.current = true;
    void markSeasonFinaleSeen({ data: { leagueId, season: q.data.season, what: "awards" } }).then(() => qc.invalidateQueries({ queryKey: ["season-finale", "mine"] })).catch(() => null);
  }, [q.data, leagueId, qc]);

  if (ready && !user) return <Waiting text="Sign in to watch your league's Awards Night." />;
  if (q.isLoading || !ready) return <Waiting text="Setting the stage…" loading />;
  if (q.isError || !q.data) return <Waiting text="Couldn't load Awards Night. Try again in a minute." />;
  if (q.data.state === "waiting" || q.data.state === "early") return <Waiting text={q.data.state === "early" ? "Awards Night opens the moment your championship is decided." : q.data.waitingNote ?? "Awards Night opens when your championship is decided."} />;
  return <AwardsNight view={q.data} onSeen={onSeen} />;
}

function Waiting({ text, loading }: { text: string; loading?: boolean }) {
  return (
    <main className="flex min-h-[100dvh] flex-col items-center justify-center bg-background px-8 text-center">
      <Link to="/" aria-label="Close" className="absolute right-4 top-[max(1rem,var(--safe-top))] flex h-9 w-9 items-center justify-center rounded-full border border-border bg-surface-2 text-muted-foreground"><X className="h-4 w-4" /></Link>
      <Trophy className={`h-12 w-12 text-primary ${loading ? "animate-pulse" : ""}`} />
      <h1 className="mt-4 font-display text-[36px] uppercase leading-none">Awards Night</h1>
      <p className="mt-3 max-w-xs text-[14px] text-muted-foreground">{text}</p>
      {!loading && <Link to="/superlatives" className="mt-6 text-[13px] font-semibold text-primary">See this season's award races →</Link>}
    </main>
  );
}
