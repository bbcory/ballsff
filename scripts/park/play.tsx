// Park: three on three against the computer's teams. A bare test page around the app's own Park page
// (src/components/park/play.tsx, the one page there is), never shipped.
//   bun --bun node_modules/vite/bin/vite.js --config scripts/park/vite.config.ts   then   http://127.0.0.1:5292/play.html
// For scripts: `__park` is the game being played, `__hoop` the HoopSim under it.
import "@/styles.css";
import { createRoot } from "react-dom/client";
import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from "@tanstack/react-router";
import { ParkPlay } from "@/components/park/play";
import { ParkGame } from "@/lib/park/game/game";

// The arcade look, on this page always.
try {
  localStorage.setItem("bb-arcade", "1");
} catch {
  /* private mode */
}
const step0 = ParkGame.prototype.step;
ParkGame.prototype.step = function (this: ParkGame) {
  Object.assign(window, { __park: this, __hoop: this.sim });
  step0.call(this);
};

function Page() {
  return <ParkPlay onClose={() => location.reload()} />;
}
/** Starts the page. (Kept as a function: a build that drops unused top-level statements keeps a call.) */
export function show() {
  const router = createRouter({ routeTree: createRootRoute({ component: Page }), history: createMemoryHistory({ initialEntries: ["/"] }) });
  createRoot(document.getElementById("root")!).render(<RouterProvider router={router as never} />);
}
show();
