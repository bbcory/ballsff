import { useQuery } from "@tanstack/react-query";
import { ArrowLeftRight, Newspaper } from "lucide-react";

import { SectionCard } from "@/components/league/section-card";
import { useActiveLeague } from "@/lib/active-league";
import { tradeNewsQuery } from "@/lib/engine-queries";
import { cn } from "@/lib/utils";

interface StorySide {
  teamName: string;
  letter: string;
  deltaPerWeek: number;
  receives: Array<{ id: string; name: string; position: string; nflTeam: string }>;
}

function tone(letter: string) {
  if (letter.startsWith("A")) return "border-success/50 bg-success/15 text-success";
  if (letter.startsWith("B")) return "border-primary/50 bg-primary/15 text-primary";
  if (letter.startsWith("C")) return "border-warning/50 bg-warning/15 text-warning";
  return "border-destructive/50 bg-destructive/15 text-destructive";
}

function ageLabel(createdAt: string) {
  const hours = Math.max(1, Math.round((Date.now() - new Date(createdAt).getTime()) / 3_600_000));
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  return `${days}d ago`;
}

export function TradeNewsArchive({ mode = "archive", limit = 5 }: { mode?: "archive" | "all"; limit?: number }) {
  const { activeLeagueId } = useActiveLeague();
  const { data } = useQuery(tradeNewsQuery(activeLeagueId, limit, mode));
  const stories = (data?.rows ?? []).filter((s) => (s.sides?.length ?? 0) === 2);

  if (stories.length === 0) return null;

  return (
    <SectionCard title="Recent trade stories" eyebrow="Graded archive" icon={Newspaper} collapsible defaultOpen={mode === "all"} weight="quiet">
      <div className="space-y-2">
        {stories.map((story) => {
          const sides = story.sides as unknown as StorySide[];
          return (
            <article key={story.id} className="rounded-xl border border-border bg-surface-2/70 p-3">
              <div className="mb-2 flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{story.headline}</p>
                  <p className="mt-0.5 text-[11px] uppercase tracking-wide text-muted-foreground">
                    {ageLabel(story.createdAt)} · {story.verdict}
                  </p>
                </div>
                <ArrowLeftRight className="h-4 w-4 shrink-0 text-primary" />
              </div>
              <div className="grid grid-cols-2 gap-2">
                {sides.map((side) => (
                  <div key={side.teamName} className="rounded-lg border border-border/60 bg-background/50 p-2">
                    <div className="flex items-center gap-2">
                      <span className={cn("flex h-7 w-7 shrink-0 items-center justify-center rounded-md border text-xs font-black", tone(side.letter))}>
                        {side.letter}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-xs font-semibold">{side.teamName}</span>
                        <span className="block text-[10px] text-muted-foreground">
                          {side.deltaPerWeek > 0 ? "+" : ""}{side.deltaPerWeek} pts/wk
                        </span>
                      </span>
                    </div>
                    <p className="mt-1 truncate text-[11px] text-muted-foreground">
                      Gets {side.receives.map((p) => p.name).join(", ") || "nothing"}
                    </p>
                  </div>
                ))}
              </div>
            </article>
          );
        })}
      </div>
    </SectionCard>
  );
}
