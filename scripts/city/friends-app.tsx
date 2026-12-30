// The City with a friend inside the app's own screen (TownScreen), for friends-app.ts. A test page: nothing in the app loads it.
//   on=1 testers=1 turn the switches on; admin=1 / tester=1 say who is looking.
import "@/styles.css";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from "@tanstack/react-router";
import { createRoot } from "react-dom/client";
import { TownScreen } from "@/components/park/town-screen";
import { CITY_FRIENDS } from "@/lib/park/net/city-friends";

const q = new URLSearchParams(location.search);
CITY_FRIENDS.on = q.get("on") === "1";
CITY_FRIENDS.testers = q.get("testers") === "1";
// (Football's game asks the app's router where it is: a bare one of one page.)
const router = createRouter({ routeTree: createRootRoute({ component: () => <TownScreen onBack={() => undefined} /> }), history: createMemoryHistory() });
createRoot(document.getElementById("root")!).render(
  <QueryClientProvider client={new QueryClient()}>
    <RouterProvider router={router as never} />
  </QueryClientProvider>,
);
