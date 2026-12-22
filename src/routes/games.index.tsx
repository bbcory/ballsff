import { createFileRoute, Navigate } from "@tanstack/react-router";

import { GamesHome } from "@/components/games/hub";
import { APP_NAME } from "@/lib/app-config";
import { gamesHomeQuery } from "@/lib/games.functions";
import { hasSavedSignIn } from "@/lib/profile-cache";
import { useRebuildAccess } from "@/lib/rebuild-flag";

export const Route = createFileRoute("/games/")({
  loader: ({ context }) => {
    // A preload only warms data; it must never be able to break the screen (Dec 14, 2026).
    try {
      if (typeof window === "undefined" || !hasSavedSignIn()) return;
      void context.queryClient.prefetchQuery(gamesHomeQuery());
    } catch {
      /* the screen loads its own data as usual */
    }
  },
  head: () => ({
    meta: [
      { title: `Games — 82-0, 17-0, 162-0, Build-a-Player and daily puzzles | ${APP_NAME}` },
      { name: "description", content: "Draft an unbeaten season from every player since the early 2000s, build a player from spun skills, and play daily ball-knowledge games." },
      { property: "og:title", content: `Games | ${APP_NAME}` },
      { property: "og:description", content: "82-0, 17-0, 162-0, Build-a-Player, 1v1, Mystery Player, Grid and more across the NBA, NFL, MLB, NHL, WNBA and college." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: GamesRoute,
});

/** Once Rebuild has the Games spot in the main tabs, the games live in Levels. Every link here still lands on them. */
function GamesRoute() {
  const { allowed } = useRebuildAccess();
  return allowed ? <Navigate to="/points" search={{ tab: "games" }} replace /> : <GamesHome />;
}
