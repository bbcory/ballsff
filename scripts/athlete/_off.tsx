// Gameday's football line with the new look OFF, to count what is drawn (numbers/_off_draws.ts). Never shipped.
import "@/styles.css";
import { useState } from "react";
import { createRoot } from "react-dom/client";
import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from "@tanstack/react-router";
import { JumpInGame } from "@/components/rebuild/gameday/game";
import { startCall } from "@/lib/rebuild/live";
import { newSave } from "@/lib/rebuild/season";

localStorage.clear(); localStorage.setItem("bb-arcade", "0");
const pack = await (await fetch("/rebuild-data/nfl.v7.json")).json();
const save: any = (newSave as any)(pack, 6, 0, 3);
(startCall as any)(save, "jump", true);
function Page() {
  const [, r] = useState(0);
  return <JumpInGame save={save} update={(f: any) => { f(save); r((x) => x + 1); }} onClose={() => undefined} openBox={() => undefined} />;
}
createRoot(document.getElementById("root")!).render(<RouterProvider router={createRouter({ routeTree: createRootRoute({ component: Page }), history: createMemoryHistory({ initialEntries: ["/"] }) }) as never} />);
