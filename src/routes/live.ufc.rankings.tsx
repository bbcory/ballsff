import { createFileRoute } from "@tanstack/react-router";

import { APP_NAME } from "@/lib/app-config";
import { LiveShell } from "@/components/live/live-shell";
import { UfcRankingsView } from "@/components/live/ufc";

export const Route = createFileRoute("/live/ufc/rankings")({
  head: () => ({
    meta: [
      { title: `UFC Rankings — Pound for Pound & Divisions | ${APP_NAME}` },
      { name: "description", content: "Current UFC champions, pound-for-pound lists and every division's top 15 with records and movement." },
      { property: "og:title", content: `UFC Rankings | ${APP_NAME}` },
      { property: "og:description", content: "UFC champions, pound-for-pound and division rankings." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => (
    <LiveShell title="UFC Rankings" back backSearch={{ sport: "ufc" }}>
      <UfcRankingsView />
    </LiveShell>
  ),
});
