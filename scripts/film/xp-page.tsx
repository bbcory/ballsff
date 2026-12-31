/** A real Gameday game against the computer, opened right at his extra point (`n` touchdowns in): for a look at it by hand. */
/* eslint-disable @typescript-eslint/no-explicit-any */
import "@/styles.css";
import { useState } from "react";
import { createRoot } from "react-dom/client";
import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from "@tanstack/react-router";
import { JumpInGame } from "@/components/rebuild/gameday/game";
import { answerCall, startCall } from "@/lib/rebuild/live";
import { KICK_HAND } from "@/lib/rebuild/play/kick-hand";
import { newSave } from "@/lib/rebuild/season";
const W = window as any, q = new URLSearchParams(location.search);
localStorage.setItem("bb-arcade", "1");
KICK_HAND.on = true;
const pack = await (await fetch("/rebuild-data/nfl.v7.json")).json(), save = newSave(pack, 6, 0, Number(q.get("seed") ?? 3));
const s = startCall(save, "jump", true)!;
for (let n = Number(q.get("n") ?? 1), over = false, i = 0; !over && i < 900; i++) {
  if (s.game.waiting?.kind === "xp" && --n <= 0) break;
  over = answerCall(save, s, null);
}
W.__at = { score: [...s.game.score], q: s.game.q, kind: s.game.waiting?.kind, side: s.side };
function Page() {
  const [v, set] = useState(save);
  W.__save = v;
  return <JumpInGame save={v} update={(fn: any) => set((o) => { const c = structuredClone(o); fn(c); return c; })} onClose={() => undefined} openBox={() => undefined} />;
}
createRoot(document.getElementById("root")!).render(<RouterProvider router={createRouter({ routeTree: createRootRoute({ component: Page }), history: createMemoryHistory({ initialEntries: ["/"] }) }) as never} />);
