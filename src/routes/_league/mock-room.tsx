import { createFileRoute } from "@tanstack/react-router";

import { MockRoom } from "@/components/draft/mock-room";

export const Route = createFileRoute("/_league/mock-room")({
  validateSearch: (search: Record<string, unknown>) => ({ id: typeof search["id"] === "string" ? search["id"].slice(0, 64) : "" }),
  head: () => ({
    meta: [
      { title: "Mock Draft Room — BB Sports" },
      { name: "description", content: "Your mock draft, in the same room as the real draft: board, player cards, queue and clock." },
      { property: "og:title", content: "Mock Draft Room — BB Sports" },
      { property: "og:description", content: "Practice in the real draft room." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: MockRoomPage,
});

function MockRoomPage() {
  const { id } = Route.useSearch();
  return <MockRoom id={id} />;
}
