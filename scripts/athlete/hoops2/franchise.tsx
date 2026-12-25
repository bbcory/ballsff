// A franchise game on the phone page, from a save made up on the spot: in ?go=playnba, (await import("/@fs/<repo>/scripts/athlete/hoops2/franchise.tsx")).open()
import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from "@tanstack/react-router";
import { createRoot } from "react-dom/client";
import "@/lib/rebuild/nba/wire";
import { newSave } from "@/lib/rebuild/nba/league";
import { simDay, userGameToday } from "@/lib/rebuild/nba/season";
import { NbaFranchiseGame } from "@/components/rebuild/nba/gameday/franchise-game";
export async function open(team = 3) {
  const pack = await (await fetch("/rebuild-data/nba.v1.json")).json();
  const save = newSave(pack, { slot: 0, team, seed: 5, start: "today" });
  for (let k = 0; k < 12 && !userGameToday(save); k++) simDay(save);
  document.getElementById("root")!.remove();
  const el = document.body.appendChild(document.createElement("div")); el.id = "root";
  const Game = () => <NbaFranchiseGame save={save} update={(fn) => void fn(save)} onClose={() => undefined} openBox={() => undefined} />;
  createRoot(el).render(<RouterProvider router={createRouter({ routeTree: createRootRoute({ component: Game }), history: createMemoryHistory({ initialEntries: ["/"] }) }) as never} />);
}
