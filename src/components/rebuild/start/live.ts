import { useLayoutEffect } from "react";
import { gameStart } from "./index";
import type { StartInfo } from "./scene";

/**
 * For a game with somebody at the other end: called in the game's own screen, so that is there and loading from the first moment and nobody waits for the scene. It only
 * stands in front, turns at once and is gone as soon as there is something to see.
 */
export function useLiveStart(info: StartInfo): void {
  useLayoutEffect(() => {
    // (Not in the middle of React's own work, but before the first picture.)
    queueMicrotask(() => gameStart({ ...info, live: true }, () => undefined));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
