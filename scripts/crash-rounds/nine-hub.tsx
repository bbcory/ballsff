// The franchise home on its own, at the re-signing step of the offseason, for the assistant button. Copied into scripts/gameday to build. Never shipped.
import "@/styles.css";
import { useState } from "react";
import { createRoot } from "react-dom/client";
import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from "@tanstack/react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Hub } from "@/components/rebuild/hub";
import { advanceOffseason, beginOffseason } from "@/lib/rebuild/offseason";
import { newSave, SEASON_OVER, simWeek, type RebuildSave } from "@/lib/rebuild/season";

localStorage.setItem("bb-arcade", "1");
const pack = await (await fetch("/rebuild-data/nfl.v7.json")).json();
const save0 = newSave(pack, 6, 0, 5);
while (save0.week < SEASON_OVER) simWeek(save0);
beginOffseason(save0);
while (save0.off && save0.off.stage !== "resign") advanceOffseason(save0);
const nothing = () => undefined;
function Page() {
  const [save, setSave] = useState<RebuildSave>(save0);
  (window as any).__save = save;
  const change = (fn: (s: RebuildSave) => void) => setSave((s) => { const n = structuredClone(s); fn(n); return n; });
  return (
    <div className="rebuild gmd rx-hub"><main className="rx-main">
      <Hub save={save} update={change} work={(_l, fn) => change(fn)} busy={null} openGame={nothing} openPlayer={nothing} goTab={nothing} openCall={nothing} openJump={nothing} goTrade={nothing} />
    </main></div>
  );
}
const router = createRouter({ routeTree: createRootRoute({ component: Page }), history: createMemoryHistory({ initialEntries: ["/"] }) });
createRoot(document.getElementById("root")!).render(<QueryClientProvider client={new QueryClient()}><RouterProvider router={router as never} /></QueryClientProvider>);
