import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Sparkles, Trophy } from "lucide-react";

import { SectionCard } from "@/components/league/section-card";
import { Button } from "@/components/ui/button";
import { useActiveLeague } from "@/lib/active-league";
import { draftRecapQuery } from "@/lib/engine-queries";

export const Route = createFileRoute("/_league/draft-recap")({
  head: () => ({
    meta: [
      { title: "Draft Recap — BB Sports" },
      {
        name: "description",
        content: "Your full draft class, a grade for every team, plus the biggest steals and reaches.",
      },
      { property: "og:title", content: "Draft Recap — BB Sports" },
      { property: "og:description", content: "Every pick, every team grade, right after the draft." },
    ],
  }),
  validateSearch: (s: Record<string, unknown>) => ({ player: typeof s["player"] === "string" ? (s["player"] as string) : undefined } as { player?: string | undefined }),
  component: DraftRecapPage,
});

const ROLE_LABEL: Record<string, string> = {
  starter: "Starter",
  flex: "Flex",
  insurance: "Bench",
};

function gradeTone(score: number) {
  if (score >= 87) return "text-success";
  if (score >= 75) return "text-primary";
  if (score >= 67) return "text-foreground";
  return "text-destructive";
}

function DraftRecapPage() {
  const { activeLeagueId, activeLeague } = useActiveLeague();
  const recap = useQuery(draftRecapQuery(activeLeagueId));
  const teams = useMemo(() => recap.data?.teams ?? [], [recap.data]);
  const mine = teams.find((t) => t.isMine) ?? null;
  const [openTeam, setOpenTeam] = useState<string | null>(null);
  const { player: spotlight } = Route.useSearch();
  const board = useMemo(
    () => teams.flatMap((t) => t.picks.map((p) => ({ ...p, team: t.name }))).sort((a, b) => a.overall - b.overall),
    [teams],
  );
  useEffect(() => {
    if (!spotlight || !board.length) return;
    const el = document.getElementById(`pick-${spotlight}`);
    el?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [spotlight, board.length]);

  if (recap.isLoading) {
    return <p className="py-10 text-center text-sm text-muted-foreground">Grading the draft…</p>;
  }

  if (!recap.data?.ready) {
    return (
      <SectionCard title="No draft recap yet" eyebrow={activeLeague?.name ?? "League"} icon={Trophy}>
        <p className="text-sm text-muted-foreground">
          This recap appears as soon as your league finishes its draft.
        </p>
        <Button className="mt-3" asChild>
          <Link to="/">Back home</Link>
        </Button>
      </SectionCard>
    );
  }

  return (
    <>
      {mine && (
        <SectionCard title="Your draft" eyebrow={activeLeague?.name ?? "League"} icon={Sparkles}>
          <div className="flex items-center gap-4">
            <div className="text-center">
              <p className={`num text-4xl font-extrabold ${gradeTone(mine.score)}`}>{mine.grade}</p>
              <p className="text-[10px] uppercase tracking-widest text-muted-foreground">Grade</p>
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{mine.name}</p>
              <p className="text-xs text-muted-foreground">
                {mine.picks.length} picks · {mine.projectedStarterPoints} projected starting points left this season
              </p>
              {mine.bestPick && (
                <p className="mt-1 text-xs text-muted-foreground">
                  Best value: <span className="font-semibold text-foreground">{mine.bestPick.name}</span> in round{" "}
                  {mine.bestPick.round}
                </p>
              )}
              <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{mine.summary}</p>
            </div>
          </div>

          <ul className="mt-3 divide-y divide-border rounded-lg border border-border">
            {mine.picks.map((p) => (
              <li key={p.playerId} className="flex items-center gap-2 px-3 py-2">
                <span className="num w-10 shrink-0 text-xs text-muted-foreground">
                  {p.round}.{p.pickInRound}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{p.name}</span>
                  <span className="block text-[11px] text-muted-foreground">
                    {p.position === "DEF" ? "D/ST" : p.position}
                    {p.nflTeam ? ` · ${p.nflTeam}` : ""} · {ROLE_LABEL[p.role]}
                    {p.isAutopick ? " · auto" : ""}
                  </span>
                </span>
                <span className="num text-xs text-muted-foreground">{p.ros}</span>
              </li>
            ))}
          </ul>

          <Button className="mt-4 w-full" asChild>
            <Link to="/roster">
              Go to my team <ArrowRight className="ml-1.5 h-4 w-4" />
            </Link>
          </Button>
        </SectionCard>
      )}

      <SectionCard title="Draft grades" eyebrow="Every team" icon={Trophy}>
        <ul className="divide-y divide-border rounded-lg border border-border">
          {teams.map((t, i) => (
            <li key={t.teamId}>
              <button
                type="button"
                onClick={() => setOpenTeam((cur) => (cur === t.teamId ? null : t.teamId))}
                className="flex w-full items-center gap-3 px-3 py-2.5 text-left"
              >
                <span className="num w-5 text-xs text-muted-foreground">{i + 1}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">
                    {t.name}
                    {t.isMine && <span className="ml-1.5 text-[10px] uppercase text-primary">You</span>}
                  </span>
                  <span className="block text-[11px] text-muted-foreground">
                    {t.projectedStarterPoints} projected starting points
                    {t.bestPick ? ` · steal: ${t.bestPick.name}` : ""}
                  </span>
                </span>
                <span className={`num text-lg font-bold ${gradeTone(t.score)}`}>{t.grade}</span>
              </button>
              {openTeam === t.teamId && (
                <ul className="border-t border-border bg-surface-2/50 px-3 py-2">
                  <li className="pb-2 text-xs leading-relaxed text-muted-foreground">{t.summary}</li>
                  {t.picks.map((p) => (
                    <li key={p.playerId} className="flex items-center gap-2 py-1 text-xs">
                      <span className="num w-10 text-muted-foreground">
                        {p.round}.{p.pickInRound}
                      </span>
                      <span className="min-w-0 flex-1 truncate font-medium">{p.name}</span>
                      <span className="text-muted-foreground">
                        {p.position === "DEF" ? "D/ST" : p.position}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      </SectionCard>
      <SectionCard title="Full draft board" eyebrow={`${board.length} picks`} icon={Trophy}>
        <ol className="divide-y divide-border rounded-lg border border-border">
          {board.map((p, i) => {
            const newRound = i === 0 || board[i - 1]!.round !== p.round;
            const lit = p.playerId === spotlight;
            return (
              <li key={p.playerId} id={`pick-${p.playerId}`}>
                {newRound && <p className="bg-muted/50 px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Round {p.round}</p>}
                <div className={`flex items-center gap-2 px-3 py-2 transition-colors ${lit ? "bb-pulse bg-dynasty/20 ring-2 ring-inset ring-dynasty" : ""}`}>
                  <span className="num w-10 shrink-0 text-xs text-muted-foreground">{p.round}.{p.pickInRound}</span>
                  {p.headshot ? <img decoding="async" src={p.headshot} alt="" loading="lazy" className="h-7 w-7 rounded-full bg-muted object-cover" /> : <span className="h-7 w-7 rounded-full bg-muted" />}
                  <span className="min-w-0 flex-1">
                    <span className={`block truncate text-sm ${lit ? "font-bold text-dynasty" : "font-semibold"}`}>{p.name}</span>
                    <span className="block truncate text-[11px] text-muted-foreground">{p.position} · {p.nflTeam ?? "FA"} · {p.team}</span>
                  </span>
                  <span className="num text-[11px] text-muted-foreground">#{p.overall}</span>
                </div>
              </li>
            );
          })}
        </ol>
      </SectionCard>
    </>
  );
}
