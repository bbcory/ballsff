import { lazy, Suspense } from "react";
import { createFileRoute, Navigate } from "@tanstack/react-router";

import { APP_NAME } from "@/lib/app-config";
import { GAME_INFO, SPORT_GAMES, isGameKey, isGameSport, type GameKey, type GameSport } from "@/lib/games/sports";
import { GamesShell, GamesSplash, PackGate } from "@/components/games/kit";
import { gameTitle } from "@/components/games/covers";

const PerfectSeason = lazy(() => import("@/components/games/perfect-season").then((m) => ({ default: m.PerfectSeason })));
const BuilderGame = lazy(() => import("@/components/games/builder-game").then((m) => ({ default: m.BuilderGame })));
const MysteryGame = lazy(() => import("@/components/games/mystery-game").then((m) => ({ default: m.MysteryGame })));
const GridGame = lazy(() => import("@/components/games/grid-game").then((m) => ({ default: m.GridGame })));
const PathGame = lazy(() => import("@/components/games/path-game").then((m) => ({ default: m.PathGame })));
const ChainGame = lazy(() => import("@/components/games/chain-game").then((m) => ({ default: m.ChainGame })));
const HigherGame = lazy(() => import("@/components/games/higher-game").then((m) => ({ default: m.HigherGame })));
const MatchGame = lazy(() => import("@/components/games/match-game").then((m) => ({ default: m.MatchGame })));
const RankGame = lazy(() => import("@/components/games/rank-game").then((m) => ({ default: m.RankGame })));

export const Route = createFileRoute("/games/$sport/$game")({
  validateSearch: (search: { mode?: string; v?: string }) => ({
    mode: search["mode"] === "unlimited" ? ("unlimited" as const) : ("daily" as const),
    v: typeof search["v"] === "string" && search["v"].length <= 40 ? search["v"] : undefined,
  }),
  head: ({ params }) => {
    const sport = isGameSport(params.sport) ? params.sport : "nba";
    const game = isGameKey(params.game) ? params.game : "perfect";
    const name = gameTitle(game, sport);
    return {
      meta: [
        { title: `${name} · ${SPORT_GAMES[sport].label} Games | ${APP_NAME}` },
        { name: "description", content: GAME_INFO[game].blurb },
        { property: "og:title", content: `${name} | ${APP_NAME} Games` },
        { property: "og:description", content: GAME_INFO[game].blurb },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary" },
      ],
    };
  },
  component: GameScreen,
});

function GameScreen() {
  const { sport, game } = Route.useParams();
  const search = Route.useSearch();
  if (!isGameSport(sport) || !isGameKey(game)) return <Navigate to="/games" />;
  if (game === "duel") return <Navigate to="/games/play" search={{ kind: "builder", code: undefined }} />;
  const s = sport as GameSport;
  const g = game as GameKey;
  return (
    <GamesShell title={gameTitle(g, s)} game={g}>
      <PackGate sport={s}>
        {(index) => (
          <Suspense fallback={<GamesSplash />}>
            {g === "perfect" && <PerfectSeason key={`${s}-${search.mode}`} index={index} sport={s} mode={search.mode} variant={search.v} />}
            {g === "builder" && <BuilderGame key={s} index={index} sport={s} variant={search.v} />}
            {g === "mystery" && <MysteryGame key={`${s}-${search.mode}`} index={index} sport={s} mode={search.mode} />}
            {g === "grid" && <GridGame key={`${s}-${search.mode}`} index={index} sport={s} mode={search.mode} />}
            {g === "path" && <PathGame key={`${s}-${search.mode}`} index={index} sport={s} mode={search.mode} />}
            {g === "chain" && <ChainGame key={`${s}-${search.mode}`} index={index} sport={s} mode={search.mode} />}
            {g === "higher" && <HigherGame key={`${s}-${search.mode}`} index={index} sport={s} mode={search.mode} variant={search.v} />}
            {g === "match" && <MatchGame key={`${s}-${search.mode}`} index={index} sport={s} mode={search.mode} />}
            {g === "rank" && <RankGame key={`${s}-${search.mode}`} index={index} sport={s} mode={search.mode} />}
          </Suspense>
        )}
      </PackGate>
    </GamesShell>
  );
}
