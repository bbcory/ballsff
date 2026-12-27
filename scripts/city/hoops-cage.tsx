/**
 * City · the doors of the basketball part, each onto the real game laid over the street: the Cage (one on one, components/park/cage-one.tsx), the Old
 * Gym (five on five) and the Shore (three on three, both components/park/play.tsx). Rows, records, whom he meets next and a game the phone cut
 * off are the same as from Park's own page. Scripts only.
 */
import "@/styles.css";
import { createRoot } from "react-dom/client";
import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from "@tanstack/react-router";
import { CageOne } from "@/components/park/cage-one";
import { ParkDoor, upAtShore } from "@/components/park/play";
import { parkSquadFor } from "@/lib/park/game/squad";
import { setParkNight } from "@/lib/park/court";
import { oneMan } from "@/lib/park/game/one";
import { phone } from "@/lib/park/kept";
import { keptOne } from "@/lib/park/one-kept";

/** Whose team is on the wall: the man he meets next. */
export function cageBoss(): { name: string; a: string; b: string } {
  const t = nextMan().team;
  return { name: t.name.toUpperCase(), a: t.c, b: "#1b1b1b" };
}
export function nextMan() {
  const k = keptOne(phone());
  return oneMan(k.game?.number ?? (k.offer ?? k.row.won).length + 1);
}
export type DoorId = "cage" | "gym" | "shore";
/** What is said of it as he stands there. */
export const doorSays = (id: DoorId): string =>
  id === "cage" ? `THE CAGE · one on one against ${nextMan().player.n}` : id === "gym" ? "THE OLD GYM · five on five, winner stays" : `THE SHORE · three on three against ${upAtShore().name}`;
/** Opens the game; `done` when he has come out. By night in town it is night at the Shore too. */
export function openGame(id: DoorId, night: boolean, done: () => void) {
  setParkNight(night);
  const over = document.createElement("div");
  over.style.cssText = "position:fixed;inset:0;z-index:30;background:#0b0d14";
  document.body.append(over);
  const root = createRoot(over);
  const out = () => {
    // (Not in the middle of its own last picture.)
    setTimeout(() => (root.unmount(), setParkNight(false), over.remove(), done()), 0);
  };
  void parkSquadFor(null).then((squad) => {
    const page = () => (
      <div className="rebuild gmd min-h-[100dvh] text-foreground">
        {id === "cage" ? <CageOne me={squad[0]!} you={null} onDone={out} /> : <ParkDoor at={id} onDone={out} />}
      </div>
    );
    const router = createRouter({ routeTree: createRootRoute({ component: page }), history: createMemoryHistory({ initialEntries: ["/"] }) });
    root.render(<RouterProvider router={router as never} />);
  }, out);
}
