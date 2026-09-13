import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_league/matchups_/$week/$home")({
  beforeLoad: () => {
    throw redirect({ to: "/scores", replace: true });
  },
  head: () => ({
    meta: [
      { title: "Matchup — BB Fantasy" },
      { name: "description", content: "Open the current standalone fantasy matchup." },
      { property: "og:title", content: "Matchup — BB Fantasy" },
      { property: "og:description", content: "Open the current standalone fantasy matchup." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});