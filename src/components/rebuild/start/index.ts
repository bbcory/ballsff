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
import { StartScene, type StartInfo } from "./scene";

export type { StartInfo, StartSide } from "./scene";
let up = false;
export function gameStart(info: StartInfo, go: () => void): void {
  if (!arcadeOn() || up || typeof document === "undefined") return go();
  up = true;
  beginStart();
  const box = document.body.appendChild(document.createElement("div")), root = createRoot(box);
  // (The game stands still till he can see it.)
  coverGame(true);
  let gone = false;
  const over = () => {
    if (gone) return;
    gone = true;
    up = false;
    coverGame(false);
    setTimeout(() => (root.unmount(), box.remove()), 0);
  };
  flushSync(() => root.render(createElement(StartScene, { info, onShown: go, onOver: over })));
}
