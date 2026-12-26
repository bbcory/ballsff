// Arcade basketball in the arena, five on five, for stills: /arena.html?team=6&foe=12. `__sim` is the game. Never shipped.
import "@/styles.css";
import { createRoot } from "react-dom/client";
import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from "@tanstack/react-router";
import { NbaPractice } from "@/components/rebuild/nba/gameday/practice";
import { HoopSim } from "@/lib/rebuild/nba/play/sim";
try {
  localStorage.setItem("bb-arcade", "1");
} catch {
  /* private mode */
}
const step0 = HoopSim.prototype.step;
HoopSim.prototype.step = function (this: HoopSim) {
  Object.assign(window, { __sim: this });
  if (!(window as { __hold?: boolean }).__hold) step0.call(this);
};
const q = new URLSearchParams(location.search);
const Page = () => <NbaPractice open="game" team={Number(q.get("team") ?? 6)} foe={Number(q.get("foe") ?? 12)} onClose={() => undefined} />;
const router = createRouter({ routeTree: createRootRoute({ component: Page }), history: createMemoryHistory({ initialEntries: ["/"] }) });
createRoot(document.getElementById("root")!).render(<RouterProvider router={router as never} />);
