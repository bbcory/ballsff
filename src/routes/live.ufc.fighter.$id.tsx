import { createFileRoute } from "@tanstack/react-router";

import { APP_NAME } from "@/lib/app-config";
import { LiveShell } from "@/components/live/live-shell";
import { UfcFighterProfile } from "@/components/live/ufc";

export const Route = createFileRoute("/live/ufc/fighter/$id")({
  head: () => ({
    meta: [
      { title: `UFC Fighter Profile | ${APP_NAME}` },
      { name: "description", content: "UFC fighter record, ranking, win streak, tale of the tape and recent fight history." },
      { property: "og:title", content: `UFC Fighter | ${APP_NAME}` },
      { property: "og:description", content: "Record, ranking, streak and fight history." },
      { property: "og:type", content: "profile" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: FighterPage,
});

function FighterPage() {
  const { id } = Route.useParams();
  return (
    <LiveShell title="Fighter" back backSearch={{ sport: "ufc" }}>
      <UfcFighterProfile id={id} />
    </LiveShell>
  );
}
