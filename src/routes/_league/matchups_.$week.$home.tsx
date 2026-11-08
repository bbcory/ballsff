import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_league/matchups_/$week/$home")({
  // Old links and push alerts still point here: keep them on the same matchup.
  beforeLoad: ({ params }) => {
    throw redirect({ to: "/scores/$week/$home", params: { week: params.week, home: params.home }, replace: true });
  },
  head: () => ({
    meta: [
      { title: "Matchup — BB Sports" },
      { name: "description", content: "Open the current standalone fantasy matchup." },
      { property: "og:title", content: "Matchup — BB Sports" },
      { property: "og:description", content: "Open the current standalone fantasy matchup." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});