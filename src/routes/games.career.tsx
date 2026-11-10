import { lazy, Suspense } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";

import { APP_NAME } from "@/lib/app-config";
import { isGameSport, SPORT_GAMES, type GameSport } from "@/lib/games/sports";
import { CAREER_SPORTS } from "@/lib/games/career/career";
import { GamesShell, GamesSplash, PackGate, SportPills } from "@/components/games/kit";

const CareerGame = lazy(() => import("@/components/games/career/career-game").then((m) => ({ default: m.CareerGame })));

export const Route = createFileRoute("/games/career")({
  validateSearch: (search: { sport?: string; v?: string }) => ({
    sport: typeof search["sport"] === "string" && isGameSport(search["sport"]) ? (search["sport"] as GameSport) : undefined,
    v: typeof search["v"] === "string" && search["v"].length <= 40 ? search["v"] : undefined,
  }),
  head: () => ({
    meta: [
      { title: `Becoming a Baller · Games | ${APP_NAME}` },
      { name: "description", content: "Build your player from real players' attributes, get drafted by a real team, play out your career and chase the Hall of Fame." },
      { property: "og:title", content: `Becoming a Baller | ${APP_NAME} Games` },
      { property: "og:description", content: "Build your player, get drafted, play your career." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: CareerScreen,
});

function CareerScreen() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const sport: GameSport = search.sport && CAREER_SPORTS.includes(search.sport) ? search.sport : "nba";
  return (
    <GamesShell title="Becoming a Baller">
      <div className="career-gold space-y-3">
        <SportPills sport={sport} sports={CAREER_SPORTS} onPick={(s) => void navigate({ to: "/games/career", search: { sport: s, v: undefined } })} />
        <PackGate sport={sport}>
          {(index) => (
            <Suspense fallback={<GamesSplash />}>
              <CareerGame key={`${sport}-${search.v ?? ""}`} index={index} sport={sport} version={search.v} />
            </Suspense>
          )}
        </PackGate>
        <p className="sr-only">{SPORT_GAMES[sport].label}</p>
      </div>
    </GamesShell>
  );
}
