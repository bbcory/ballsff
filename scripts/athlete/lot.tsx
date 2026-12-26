// Park football, the played game, on a page of its own: lot.html?arcade=1&team=night&seed=1
// (served by scripts/park/vite.lot.config.ts). Never shipped.
//   frames=1: a stand-in for the browser's frame clock, for a pane that is not on screen (looking only).
import "@/styles.css";
import { createRoot } from "react-dom/client";
import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from "@tanstack/react-router";
import { LotFootball } from "@/components/park/football/game";
import { FOOT_RULES } from "@/lib/park/football/rules";

const q = new URLSearchParams(location.search);
// to=8: a short game, to see the end of one.
const rules = q.get("to") ? { ...FOOT_RULES, to: Number(q.get("to")) } : undefined;
if (q.get("frames")) {
  window.requestAnimationFrame = (cb) => setTimeout(() => cb(performance.now()), 16) as unknown as number;
  window.cancelAnimationFrame = (id) => clearTimeout(id);
}
function Page() {
  return (
    <div className="rebuild gmd">
      <LotFootball team={q.get("team") ?? "night"} seed={Number(q.get("seed") ?? 1)} rules={rules} onLeave={() => location.reload()} />
    </div>
  );
}
const root = createRootRoute({ component: Page });
const router = createRouter({ routeTree: root, history: createMemoryHistory({ initialEntries: ["/"] }) });
createRoot(document.getElementById("root")!).render(<RouterProvider router={router as never} />);
document.title = "lot";
