/** Football career's own screen from its card before kick-off, in the old look (?arcade=0), for startcount.ts. Never shipped. */
import "@/styles.css";
import { createRoot } from "react-dom/client";
import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from "@tanstack/react-router";
import CareerGame from "@/components/career/nfl/engine/game";
import { footAsk } from "./ask";
const q = new URLSearchParams(location.search);
localStorage.setItem("bb-arcade", q.get("arcade") ?? "0");
const pack = await (await fetch("/rebuild-data/nfl.v7.json")).json(), ask = footAsk(pack, q.get("pos") ?? "WR", 3, "full");
createRoot(document.getElementById("root")!).render(<RouterProvider router={createRouter({ routeTree: createRootRoute({ component: () => <CareerGame ask={ask} onDone={() => undefined} onQuit={() => undefined} /> }), history: createMemoryHistory({ initialEntries: ["/"] }) }) as never} />);
