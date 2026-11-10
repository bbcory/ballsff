import { lazy, Suspense } from "react";
import { createFileRoute } from "@tanstack/react-router";

import { APP_NAME } from "@/lib/app-config";
import { GamesShell, GamesSplash, PackGate } from "@/components/games/kit";

const KeyGamePreview = lazy(() => import("@/components/games/career/key-game-proto").then((m) => ({ default: m.KeyGamePreview })));

export const Route = createFileRoute("/games/career")({
  head: () => ({
    meta: [
      { title: `Becoming a Baller · Games | ${APP_NAME}` },
      { name: "description", content: "Play the key game: six big moments against a real NBA team, real defenders, and your timing on every shot." },
      { property: "og:title", content: `Becoming a Baller | ${APP_NAME} Games` },
      { property: "og:description", content: "Real defenders, real odds, your timing." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: CareerScreen,
});

function CareerScreen() {
  return (
    <GamesShell title="Becoming a Baller">
      <div className="career-gold">
        <PackGate sport="nba">
          {(index) => (
            <Suspense fallback={<GamesSplash />}>
              <KeyGamePreview index={index} />
            </Suspense>
          )}
        </PackGate>
      </div>
    </GamesShell>
  );
}
