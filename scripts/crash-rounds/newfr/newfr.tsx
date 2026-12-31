// The app's own franchise doors (new franchise, pick a team) and franchise screens, only the sign-in stood in for. ?sport=nfl|nba
import "@/styles.css";
import { lazy, Suspense, useState } from "react";
import { createRoot } from "react-dom/client";
import { createMemoryHistory, createRootRoute, createRoute, createRouter, Outlet, RouterProvider, useParams } from "@tanstack/react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const NflDoor = lazy(() => import("@/components/rebuild/nfl-door").then((m) => ({ default: m.NflDoor })));
const NbaDoor = lazy(() => import("@/components/rebuild/nba/nba-door").then((m) => ({ default: m.NbaDoor })));
const NflFranchise = lazy(() => import("@/components/rebuild/nfl-franchise").then((m) => ({ default: m.NflFranchise })));
const NbaFranchise = lazy(() => import("@/components/rebuild/nba/nba-franchise").then((m) => ({ default: m.NbaFranchise })));
const sport = new URLSearchParams(location.search).get("sport") ?? "nfl";
localStorage.setItem("bb-arcade", "1");
const blank = <div className="min-h-dvh bg-background" />;
function Franchise() {
  const { slot } = useParams({ strict: false }) as { slot: string };
  const [search, set] = useState<object>({ tab: "hub" });
  const go = (next: object) => set((s) => ({ ...s, ...next }));
  return <Suspense fallback={blank}>{sport === "nba" ? <NbaFranchise slot={0} search={search as never} go={go as never} /> : <NflFranchise slot={slot} search={search as never} go={go as never} />}</Suspense>;
}
const root = createRootRoute({ component: Outlet });
const front = createRoute({ getParentRoute: () => root, path: "/", component: () => <Suspense fallback={blank}>{sport === "nba" ? <NbaDoor /> : <NflDoor />}</Suspense> });
const one = createRoute({ getParentRoute: () => root, path: "/rebuild/$slot", component: Franchise });
const router = createRouter({ routeTree: root.addChildren([front, one]), history: createMemoryHistory({ initialEntries: ["/"] }) });
createRoot(document.getElementById("root")!).render(
  <QueryClientProvider client={new QueryClient()}>
    <RouterProvider router={router as never} />
  </QueryClientProvider>,
);
