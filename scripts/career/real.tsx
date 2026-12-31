// The app's own career tab, career route and franchise screens, each loaded when the app would load it and nothing before, with only the
// sign-in stood in for (no-server-admin.ts). For timing a start: ?screen=tab|home|franchise&sport=nfl|nba
import "@/styles.css";
import { lazy, Suspense, useState } from "react";
import { createRoot } from "react-dom/client";
import { createMemoryHistory, createRootRoute, createRoute, createRouter, Outlet, RouterProvider, useNavigate, useParams } from "@tanstack/react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const CareerTab = lazy(() => import("@/components/career/tab").then((m) => ({ default: m.CareerTab })));
const CareerRoute = lazy(() => import("@/components/career/route").then((m) => ({ default: m.CareerRoute })));
const NbaFranchise = lazy(() => import("@/components/rebuild/nba/nba-franchise").then((m) => ({ default: m.NbaFranchise })));

const q = new URLSearchParams(location.search);
const sport = q.get("sport") ?? "nfl";
const screen = q.get("screen") ?? "home";
localStorage.setItem("bb-arcade", "1");
const blank = <div className="min-h-dvh bg-background" />;

function Career() {
  const { slot } = useParams({ strict: false }) as { slot: string };
  const nav = useNavigate();
  return <Suspense fallback={blank}><CareerRoute param={slot} view={undefined} go={() => undefined} onExit={() => void nav({ to: "/" })} /></Suspense>;
}
function Franchise() {
  const [search, set] = useState<object>({ tab: "hub" });
  return <Suspense fallback={blank}><NbaFranchise slot={0} search={search as never} go={(next) => set((s) => ({ ...s, ...next }))} /></Suspense>;
}
const root = createRootRoute({ component: Outlet });
const front = createRoute({ getParentRoute: () => root, path: "/", component: () => <Suspense fallback={blank}><div className="rebuild gmd rx-hub"><main className="rx-main"><CareerTab /></main></div></Suspense> });
const one = createRoute({ getParentRoute: () => root, path: "/rebuild/$slot", component: Career });
const fr = createRoute({ getParentRoute: () => root, path: "/franchise", component: Franchise });
const at = screen === "franchise" ? "/franchise" : screen === "tab" ? "/" : `/rebuild/c${sport === "nfl" ? "f" : "b"}0`;
const router = createRouter({ routeTree: root.addChildren([front, one, fr]), history: createMemoryHistory({ initialEntries: [at] }) });
createRoot(document.getElementById("root")!).render(
  <QueryClientProvider client={new QueryClient()}>
    <RouterProvider router={router as never} />
  </QueryClientProvider>,
);
