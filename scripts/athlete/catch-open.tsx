// Football Park's menu as the app opens it (components/park/football/page.tsx), with nothing tapped for him: for timing
// what happens between the tap on "Catch practice" and the first ball. Never shipped.
//   HTML=catch-open.html bun --bun node_modules/vite/bin/vite.js build --config scripts/park/vite.build-career.config.ts --outDir <folder>
//   PAGE=catch-open.html TAP="Catch practice" STEPS=catch bun scripts/park/first-open.ts <folder> 20 40 1 <folder for pictures>
import "@/styles.css";
import { createRoot } from "react-dom/client";
import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from "@tanstack/react-router";
import { FootballPark } from "@/components/park/football/page";
localStorage.setItem("bb-arcade", "1");
// ?ahead=0: as it was before the menu built anything ahead (warm.ts lotAhead leaves a phone that saves data alone).
if (new URLSearchParams(location.search).get("ahead") === "0") Object.defineProperty(navigator, "connection", { value: { saveData: true } });
const root = createRootRoute({ component: () => <FootballPark onClose={() => undefined} /> });
const router = createRouter({ routeTree: root, history: createMemoryHistory({ initialEntries: ["/"] }) });
createRoot(document.getElementById("root")!).render(
  <div className="rebuild gmd">
    <RouterProvider router={router as never} />
  </div>,
);
document.title = "catch";
