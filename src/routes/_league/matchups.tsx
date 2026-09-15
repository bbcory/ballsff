import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_league/matchups")({
  beforeLoad: () => {
    throw redirect({ to: "/scores", replace: true });
  },
  head: () => ({
    meta: [
      { title: "Scores — BB Sports" },
      { name: "description", content: "Live weekly fantasy football scores." },
      { property: "og:title", content: "Scores — BB Sports" },
      { property: "og:description", content: "Live weekly fantasy football scores." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});