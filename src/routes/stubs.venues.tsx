import { useMemo } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { MapPin } from "lucide-react";

import { APP_NAME } from "@/lib/app-config";
import { stubStats } from "@/lib/stubs";
import { StubSkeleton, StubsShell, stubsQuery } from "@/components/stubs/stubs-ui";

export const Route = createFileRoute("/stubs/venues")({
  head: () => ({
    meta: [
      { title: `Stadiums Visited — Stubs | ${APP_NAME}` },
      { name: "description", content: "Every stadium and arena you've watched a game in." },
      { property: "og:title", content: `Stadiums Visited | ${APP_NAME}` },
      { property: "og:description", content: "Your stadium checklist from Stubs." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: VenuesPage,
});

function VenuesPage() {
  const { data, isLoading } = useQuery(stubsQuery());
  const venues = useMemo(() => stubStats(data?.stubs ?? []).venues, [data]);
  const max = venues[0]?.[1] ?? 1;
  return (
    <StubsShell title="Stadiums" subtitle={`${venues.length} visited`} back>
      {isLoading ? <StubSkeleton /> : venues.length === 0 ? (
        <p className="rounded-xl border border-border bg-surface-1 p-4 text-sm text-muted-foreground">Log a game with a stadium and it shows up here.</p>
      ) : (
        <ol className="overflow-hidden rounded-xl border border-border bg-surface-1">
          {venues.map(([name, n], i) => (
            <li key={name} className="relative flex items-center gap-3 border-b border-border/70 px-3 py-3 last:border-b-0">
              <span aria-hidden className="absolute inset-y-0 left-0 bg-primary/8" style={{ width: `${(n / max) * 100}%` }} />
              <span className="relative w-5 text-center font-display text-sm text-muted-foreground">{i + 1}</span>
              <MapPin className="relative h-4 w-4 shrink-0 text-primary" />
              <span className="relative min-w-0 flex-1 truncate text-sm font-semibold">{name}</span>
              <span className="relative font-display text-lg tabular-nums">{n}</span>
            </li>
          ))}
        </ol>
      )}
    </StubsShell>
  );
}
