/** City · through the Lot's gate: the real five on five, the app's own, opened over the street and closed back onto it. Asked for only when somebody goes in. */
import "@/styles.css";
import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from "@tanstack/react-router";
import { createRoot } from "react-dom/client";
import { LotFootball } from "@/components/park/football/game";
import { lastLotTeam, lotRecord, phone } from "@/lib/park/football/lot/kept";
import { footballNext } from "@/components/park/menu/football-side";
import { setParkNight } from "@/lib/park/hour";
import { standIn } from "@/lib/park/stand-in";
import { cityYou } from "./city-you";

/** Opens the game against whoever is next for him, at the street's hour; `back` once he has left it. */
export function openLot(night: boolean, back: () => void): void {
  setParkNight(night);
  void cityYou().then((y) => ((standIn.num = y.num), open(back)));
}

function open(back: () => void): void {
  const host = document.createElement("div");
  host.style.cssText = "position:fixed;inset:0;z-index:20;background:#0d1320";
  document.body.append(host);
  const root = createRoot(host);
  const leave = () => {
    root.unmount();
    host.remove();
    setParkNight(null);
    standIn.num = "1";
    back();
  };
  const next = footballNext(lastLotTeam(phone()) ?? "", lotRecord(phone()));
  const top = createRootRoute({ component: () => <LotFootball team={next.id} seed={Math.floor(Math.random() * 1e6)} onLeave={leave} /> });
  const router = createRouter({ routeTree: top, history: createMemoryHistory({ initialEntries: ["/"] }) });
  root.render(<div className="rebuild gmd"><RouterProvider router={router as never} /></div>);
}
