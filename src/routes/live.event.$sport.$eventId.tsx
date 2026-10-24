import { createFileRoute, useNavigate } from "@tanstack/react-router";

import { LiveShell } from "@/components/live/live-shell";
import { EventCenter } from "@/components/live/event-sports";
import { APP_NAME } from "@/lib/app-config";
import { SPORT_LONG_NAMES, type SportKey } from "@/lib/sports-config";

type EventSport = "nascar" | "f1" | "golf" | "tennis";
const EVENT_SPORTS: EventSport[] = ["nascar", "f1", "golf", "tennis"];

export const Route = createFileRoute("/live/event/$sport/$eventId")({
  validateSearch: (s: { competition?: string; session?: string }) => ({
    competition: typeof s.competition === "string" ? s.competition : undefined,
    session: typeof s.session === "string" ? s.session : undefined,
  }),
  head: ({ params }) => {
    const name = SPORT_LONG_NAMES[params.sport as SportKey] ?? "Event";
    return {
      meta: [
        { title: `${name} live — leaderboard & feed | ${APP_NAME}` },
        { name: "description", content: `Live ${name} timing, leaderboard, results and feed.` },
        { property: "og:title", content: `${name} live | ${APP_NAME}` },
        { property: "og:description", content: `Live ${name} leaderboard and updates.` },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary" },
      ],
    };
  },
  component: EventPage,
});

function EventPage() {
  const { sport, eventId } = Route.useParams();
  const { competition, session } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const s: EventSport = EVENT_SPORTS.includes(sport as EventSport) ? (sport as EventSport) : "f1";
  return (
    <LiveShell title={SPORT_LONG_NAMES[s]} back backSearch={{ sport: s, ...(competition ? { competition } : {}) }}>
      <EventCenter
        key={`${s}:${competition ?? ""}:${eventId}`}
        sport={s}
        eventId={eventId}
        competition={competition ?? ""}
        session={session ?? ""}
        onSession={(next) => void navigate({ search: (prev) => ({ ...prev, session: next }), replace: true })}
      />
    </LiveShell>
  );
}
