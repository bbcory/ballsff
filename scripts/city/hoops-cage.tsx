/**
 * City · the doors of the basketball part, each onto the real game laid over the street: the Cage (one on one, components/park/cage-one.tsx), the Old
 * Gym (five on five) and the Shore (three on three, both components/park/play.tsx). Rows, records, whom he meets next and a game the phone cut
 * off are the same as from Park's own page. Scripts only.
 */
import "@/styles.css";
import { createRoot } from "react-dom/client";
import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from "@tanstack/react-router";
import { CageOne } from "@/components/park/cage-one";
import { gameBack, gameStart } from "@/components/rebuild/start";
import { arcadeOn } from "@/lib/rebuild/arcade";
import { cageStart, ParkDoor, upAtShore } from "@/components/park/play";
import { parkSquadFor } from "@/lib/park/game/squad";
import { nextMan } from "./hoops-boss";
import { setParkNight } from "@/lib/park/court";
import { standIn } from "@/lib/park/stand-in";
import { cityYou } from "./city-you";

export type DoorId = "cage" | "gym" | "shore";
/** (SOLE DOCTOR is a room, not a game: hoops.ts opens it itself.) */
/** What is said of it as he stands there. */
export const doorSays = (id: DoorId | "sole"): string =>
  id === "sole" ? "SOLE DOCTOR · your soles and laces, your colours" : id === "cage" ? `THE CAGE · one on one against ${nextMan().player.n}` : id === "gym" ? "THE OLD GYM · five on five, winner stays" : `THE SHORE · three on three against ${upAtShore().name}`;
/** Opens the game; `done` when he has come out. By night in town it is night at the Shore too. */
/**
 * The gate as he saw it, over the game while its court is made, with a ball going up and down. The page stands still for parts of that; a movement
 * of `transform` alone goes on through it. Gone when the game has stopped saying that it loads (or after half a minute, whatever it says).
 */
function behind(gate: string): () => void {
  const el = document.createElement("div");
  el.setAttribute("role", "status");
  el.setAttribute("aria-label", "Loading the court");
  el.style.cssText = `position:fixed;inset:0;z-index:31;background:#0b0d14 url(${gate}) center/cover`;
  el.innerHTML = '<div style="position:absolute;left:50%;bottom:18%;width:34px;height:34px;margin-left:-17px;border-radius:50%;background:#e8742c;box-shadow:inset -6px -6px 0 rgba(0,0,0,.22),0 0 0 3px #20242c"></div>';
  const ball = el.firstElementChild as HTMLElement;
  if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches)
    ball.animate([{ transform: "translateY(-46px)" }, { transform: "translateY(0) scale(1.12,.88)" }], { duration: 420, direction: "alternate", iterations: Infinity, easing: "cubic-bezier(.45,0,.9,.55)" });
  document.body.append(el);
  let said = false;
  const t0 = performance.now();
  const gone = () => (clearInterval(look), el.remove());
  const look = setInterval(() => {
    const loads = [...document.querySelectorAll(".rebuild.gmd div")].some((e) => !e.childElementCount && /Loading the court/.test(e.textContent ?? ""));
    said ||= loads;
    if ((said && !loads) || performance.now() - t0 > 30000) gone();
  }, 100);
  return gone;
}
export function openGame(id: DoorId, night: boolean, gate: string, done: () => void) {
  setParkNight(night);
  const over = document.createElement("div");
  over.style.cssText = "position:fixed;inset:0;z-index:30;background:#0b0d14";
  document.body.append(over);
  // (Only the Cage goes straight into its game: the other doors open on a screen that must not be covered.)
  // (New look: the scene every game starts with stands in front instead. The other two doors bring it themselves.)
  const lift = id === "cage" && !arcadeOn() ? behind(gate) : () => undefined;
  const root = createRoot(over);
  const out = () => {
    // (Not in the middle of its own last picture.)
    setTimeout(() => (lift(), root.unmount(), setParkNight(null), (standIn.num = "1"), over.remove(), done()), 0);
  };
  // (His own number, the one on his back out here.)
  void cityYou().then((y) => ((standIn.num = y.num), parkSquadFor(null))).then((squad) => {
    const page = () => (
      <div className="rebuild gmd min-h-[100dvh] text-foreground">
        {id === "cage" ? <CageOne me={squad[0]!} you={null} onDone={() => gameBack(out)} /> : <ParkDoor at={id} onDone={out} />}
      </div>
    );
    const router = createRouter({ routeTree: createRootRoute({ component: page }), history: createMemoryHistory({ initialEntries: ["/"] }) });
    const show = () => root.render(<RouterProvider router={router as never} />);
    if (id === "cage") gameStart(cageStart(nextMan()), show);
    else show();
  }, out);
}
