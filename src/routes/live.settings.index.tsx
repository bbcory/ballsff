import { lastScoresSport } from "@/lib/scores-sport";
import { createFileRoute } from "@tanstack/react-router";

import { LiveShell } from "@/components/live/live-shell";
import { SettingsPage } from "@/routes/_league/settings.index";

export const Route = createFileRoute("/live/settings/")({
  head: () => ({
    meta: [
      { title: "Scores Settings — BB Sports" },
      { name: "description", content: "Manage your BB Sports account and Scores preferences." },
      { property: "og:title", content: "Scores Settings — BB Sports" },
      { property: "og:description", content: "Manage your account and Scores preferences." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: LiveSettingsPage,
});

function LiveSettingsPage() {
  return (
    <LiveShell title="Settings" back backSearch={{ sport: lastScoresSport() ?? "nfl" }}>
      <SettingsPage scoresMode />
    </LiveShell>
  );
}