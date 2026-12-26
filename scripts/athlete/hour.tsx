// A career's first hour as a newcomer has it: hour.html?arcade=1&sport=nba. The open builder, then the career itself with
// its tabs working, nothing marked as seen. Slot 0 is kept on a reload; &fresh=1 wipes it and what the phone remembers.
import "@/styles.css";
import { useState } from "react";
import { createRoot } from "react-dom/client";
import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from "@tanstack/react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ConfirmHost } from "@/components/confirm-host";
import { CareerApp, type CareerView } from "@/components/career/career-app";
import { OpenCreate } from "@/components/career/open-create";
import type { CareerSport } from "@/lib/career/contract";
import { loadKit } from "@/lib/career/kit";
import { cardOf, deleteCareer, loadCareer, writeCareer } from "@/lib/career/store";

const q = new URLSearchParams(location.search);
const sport = (q.get("sport") ?? "nba") as CareerSport;
const kit = (await loadKit(sport))!;
if (q.get("fresh")) {
  await deleteCareer(sport, 0);
  localStorage.clear();
}
localStorage.setItem("bb-career-sport", sport);
const had = !!(await loadCareer(sport, 0).catch(() => null));
function Walk() {
  const [made, setMade] = useState(had);
  const [view, setView] = useState<CareerView>("home");
  if (made) return <CareerApp sport={sport} slot={0} view={view} go={setView} onExit={() => setMade(false)} />;
  return <div className="rebuild gmd rx-hub"><main className="rx-main"><div className="cr-front"><OpenCreate kit={kit} sport={sport} slot={0} onBack={() => undefined} onDone={(s) => void writeCareer(s, cardOf(kit, s, 56)).then(() => setMade(true))} /></div></main></div>;
}
const root = createRootRoute({ component: Walk });
const router = createRouter({ routeTree: root, history: createMemoryHistory({ initialEntries: ["/"] }) });
createRoot(document.getElementById("root")!).render(
  <QueryClientProvider client={new QueryClient()}>
    <RouterProvider router={router as never} />
    <ConfirmHost />
  </QueryClientProvider>,
);
document.title = "up";
