import type { NbaSave } from "./save";

/** Replaced in phase 5. */
export function finishLive(save: NbaSave) {
  delete save.live;
}
