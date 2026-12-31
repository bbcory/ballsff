/**
 * `gameStart(info, go)`: call it where a game is started, in the tap. The scene comes in, `go` puts the game's own screen up under it, and the scene opens when
 * that can be seen. Old look: `go` at once, as ever.
 */
import { createElement } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { arcadeOn } from "@/lib/rebuild/arcade";
import { beginStart } from "@/lib/rebuild/start-load";
import { coverGame } from "../gameday/sideways";
import { mark, StartScene, type Lies, type StartInfo } from "./scene";

export type { StartInfo, StartSide } from "./scene";
/** The scene's off switch: false, and every door goes straight through, as before it. */
export const START_SCENE = false;
/** Whether a door shows it: the switch, and the new look. */
export const startShows = (on: boolean = START_SCENE, look: boolean = arcadeOn()): boolean => on && look;
let up = false;
/** The game that was started last this way: the way back shows the same two. */
let last: StartInfo | null = null;
export function gameStart(info: StartInfo, go: () => void): void {
  if (!startShows() || up || typeof document === "undefined") return go();
  beginStart();
  last = info;
  // (The code of the field or the court comes down while the two halves close: the game's screen itself is built from the same moment, unseen.)
  void (info.sport === "nfl" ? import("../gameday/stage3d").then((m) => m.stageReady()) : import("../nba/gameday/court3d")).catch(() => undefined);
  show(info, go, [false, !info.upright]);
}
/** Back to the menus the same way round: call it where the game's screen is taken away. */
export function gameBack(go: () => void): void {
  const info = last;
  last = null;
  if (!info || !startShows() || up || typeof document === "undefined") return go();
  show(info, go, [!info.upright, false], true);
}
/** From one game straight to the next: it lies already, and nothing turns. Without `info` the same two as before (he had to choose something first). */
export function gameNext(next: StartInfo | null, go: () => void): void {
  const info = next ?? last;
  if (!info || !startShows() || up || typeof document === "undefined") return go();
  beginStart();
  last = info;
  show(info, go, [true, true]);
}
function show(info: StartInfo, go: () => void, lies: Lies, back = false): void {
  up = true;
  const box = document.body.appendChild(document.createElement("div")), root = createRoot(box);
  // (The game stands still till he can see it.)
  if (!info.live) coverGame(true);
  if (!back) {
    for (const w of ["tap", "go", "closed", "lies", "ready", "open", "gone"]) performance.clearMarks?.(`gs:${w}`);
    mark("tap");
    document.documentElement.dataset["gsHold"] = "1";
  }
  let gone = false;
  const over = () => {
    if (gone) return;
    gone = true;
    up = false;
    coverGame(false);
    delete document.documentElement.dataset["gsHold"];
    mark("gone");
    setTimeout(() => (root.unmount(), box.remove()), 0);
  };
  flushSync(() => root.render(createElement(StartScene, { info, lies, back, onShown: () => (mark("go"), go()), onOpen: () => (coverGame(false), box.firstElementChild?.setAttribute("data-open", "")), onOver: over })));
}
