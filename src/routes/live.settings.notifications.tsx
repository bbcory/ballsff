import { lastScoresSport } from "@/lib/scores-sport";
import { createFileRoute } from "@tanstack/react-router";

import { LiveShell } from "@/components/live/live-shell";
import { NotificationSettingsPage } from "@/routes/_league/settings.notifications";

export const Route = createFileRoute("/live/settings/notifications")({
  head: () => ({
    meta: [
      { title: "Scores Notifications — BB Sports" },
      { name: "description", content: "Choose which fantasy and live sports alerts reach your phone." },
      { property: "og:title", content: "Scores Notifications — BB Sports" },
      { property: "og:description", content: "Choose the BB Sports alerts you receive." },
    ],
  }),
  component: LiveNotificationSettingsPage,
});

function LiveNotificationSettingsPage() {
  return (
    <LiveShell title="Notifications" back backSearch={{ sport: lastScoresSport() ?? "nfl" }}>
      <NotificationSettingsPage scoresMode />
    </LiveShell>
  );
}