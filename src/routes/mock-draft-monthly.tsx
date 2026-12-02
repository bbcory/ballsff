/**
 * BB Mock Draft: our own mock of the next NFL / NBA / NHL / MLB draft, a new
 * edition every Tuesday (the path keeps its old name). For every fan, signed in or not: the picks with a value
 * tag against the board, a grade for each team's haul, the prospect board and
 * how the class rates. Dynasty leagues get their own view of it at /scouting.
 */
import { createFileRoute } from "@tanstack/react-router";

import { ScoutingScreen } from "@/components/draft-night/scouting-screen";
import { APP_NAME } from "@/lib/app-config";
import { isScoutSport, type ScoutSport } from "@/lib/scouting";

// Path cast: the generated route list picks this file up on the next build.
export const Route = createFileRoute("/mock-draft-monthly")({
  validateSearch: (s: Record<string, unknown>): { sport?: ScoutSport } => (isScoutSport(s["sport"]) ? { sport: s["sport"] } : {}),
  head: () => ({
    meta: [
      { title: `Weekly Mock Draft | ${APP_NAME}` },
      { name: "description", content: "A new NFL, NBA, NHL and MLB mock draft every week: risers and fallers with the reasons, every pick with a value tag, a grade for each team, the prospect board and a rating of the class." },
      { property: "og:title", content: `Weekly Mock Draft | ${APP_NAME}` },
      { property: "og:description", content: "Our mock of the next draft, updated weekly, with risers, pick values and team grades." },
    ],
  }),
  component: () => <ScoutingScreen mode="public" />,
});
