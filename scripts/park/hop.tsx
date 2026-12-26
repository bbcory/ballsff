// The real Play Now screen (components/gameday/play.tsx with gameday/app.tsx round it) opened from an invitation's
// link, with nobody signed in and no service: hop.html?arcade=1&at=gameday&sport=nba&park=ABCDE. Never shipped.
import "@/styles.css";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { useState } from "react";
import { createRoot } from "react-dom/client";
import { useGameday } from "@/components/gameday/app";
import { PlayTab } from "@/components/gameday/play";

const q = new URLSearchParams(location.search);
function Hop() {
  const [sport, setSport] = useState<string>(q.get("sport") ?? "nba");
  const g = useGameday({ sport, onSport: setSport, onTab: () => undefined });
  return (
    <div className="rebuild gmd">
      {g.here && (
        <PlayTab key={g.sport} g={g} onFriend={() => undefined} onRank={() => undefined} />
      )}
      {g.notices}
      {g.overlays}
    </div>
  );
}
const router = createRouter({
  routeTree: createRootRoute({ component: Hop }),
  history: createMemoryHistory({ initialEntries: ["/"] }),
});
createRoot(document.getElementById("root")!).render(
  <QueryClientProvider client={new QueryClient()}>
    <RouterProvider router={router as never} />
  </QueryClientProvider>,
);
