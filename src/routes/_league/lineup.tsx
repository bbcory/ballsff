import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_league/lineup")({
  beforeLoad: () => {
    throw redirect({ to: "/roster", replace: true });
  },
  head: () => ({
    meta: [
      { title: "My Team — BB Fantasy" },
      { name: "description", content: "Manage your fantasy roster and weekly lineup." },
      { property: "og:title", content: "My Team — BB Fantasy" },
      { property: "og:description", content: "Manage your fantasy roster and weekly lineup." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});