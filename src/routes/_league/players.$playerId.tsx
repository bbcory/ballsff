import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_league/players/$playerId")({
  beforeLoad: () => {
    throw redirect({ to: "/players", replace: true });
  },
  head: () => ({
    meta: [
      { title: "Players — BB Sports" },
      { name: "description", content: "Search players, stats, news and free agents." },
      { property: "og:title", content: "Players — BB Sports" },
      { property: "og:description", content: "Search players, stats, news and free agents." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});