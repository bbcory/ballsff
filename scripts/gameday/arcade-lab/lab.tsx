import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import "@/styles.css";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ParkPlay } from "@/components/park/play";
import { CareerHoopGame } from "@/components/career/nba/engine/game-screen";
import { NbaPractice } from "@/components/rebuild/nba/gameday/practice";
import { newCareer } from "@/lib/career/core";
import { engine } from "@/lib/career/nba/engine";
import { world } from "@/lib/career/nba/world";
import { hsAsk } from "@/lib/career/nba/world/hs";
import { givePack } from "@/lib/career/nba/world/league";
import { loadScenes } from "@/lib/career/story";

const q = new URLSearchParams(location.search);
const m = q.get("m") ?? "game";
const again = () => location.reload();

function Career() {
  const [ask, setAsk] = useState<any>(null);
  useEffect(() => {
    void (async () => {
      givePack(await (await fetch("/rebuild-data/nba.v1.json")).json());
      const kit: any = { engine, world, scenes: await loadScenes("nba", world.scenes) };
      const s: any = newCareer(kit, "nba", 0, { first: "Test", last: "Player", num: "4", town: "Morristown, TN", origin: "bluechip", build: kit.engine.tables[q.get("pos") ?? "SF"].starters[1].build, look: { skin: "#8d5524", head: "a", face: {}, hair: { style: "short", color: "#14100e" }, beard: { style: "none", color: "#14100e" }, shape: {}, tattoos: {} }, gear: {} } as any, 2025, 40, 0);
      setAsk(hsAsk(s.world, s.player, 1, "full"));
    })();
  }, []);
  return ask ? <CareerHoopGame ask={ask} onDone={again} onQuit={again} /> : null;
}
const Page = () => (m === "career" ? <Career /> : m === "park" ? <ParkPlay onClose={again} /> : <NbaPractice open={m as "game" | "half" | "def"} team={Number(q.get("team") ?? 3)} onClose={again} />);
// (The pause menu asks the router whether the page may be left.)
const router = createRouter({ routeTree: createRootRoute({ component: Page }), history: createMemoryHistory({ initialEntries: ["/"] }) });
createRoot(document.getElementById("root")!).render(
  <QueryClientProvider client={new QueryClient()}>
    <RouterProvider router={router as never} />
  </QueryClientProvider>,
);
