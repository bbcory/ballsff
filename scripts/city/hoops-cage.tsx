/**
 * City · the Cage's door: the real one on one (components/park/cage-one.tsx), laid over the street. The row, the man he meets next and a game the
 * phone cut off are the same as from Park's own menu. Scripts only.
 */
import "@/styles.css";
import { createRoot } from "react-dom/client";
import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from "@tanstack/react-router";
import { CageOne } from "@/components/park/cage-one";
import { parkSquadFor } from "@/lib/park/game/squad";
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
/** Opens the game; `done` when he has come out. */
export function openCage(done: () => void) {
  const over = document.createElement("div");
  over.style.cssText = "position:fixed;inset:0;z-index:30;background:#0b0d14";
  document.body.append(over);
  const root = createRoot(over);
  const out = () => {
    // (Not in the middle of its own last picture.)
    setTimeout(() => (root.unmount(), over.remove(), done()), 0);
  };
  void parkSquadFor(null).then((squad) => {
    const page = () => (
      <div className="rebuild gmd min-h-[100dvh] text-foreground">
        <CageOne me={squad[0]!} you={null} onDone={out} />
      </div>
    );
    const router = createRouter({ routeTree: createRootRoute({ component: page }), history: createMemoryHistory({ initialEntries: ["/"] }) });
    root.render(<RouterProvider router={router as never} />);
  }, out);
}
