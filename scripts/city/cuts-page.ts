// FRESH CUTS as a page of its own (cuts.html): the room, and Out goes back. With a scene of the career on this phone that waits here, that first.
import { freshCuts } from "./cuts";
import { answered, taleTown } from "./tale-town";
import { faces } from "./corner-paint";
// (The street has the town's letters already; a page of its own asks for them.)
void Promise.all([taleTown(), faces()]).then(([{ scenes, soap }]) => {
  const scene = scenes.find((s) => s.room === "FRESH CUTS");
  return freshCuts(document.body, () => history.back(), {}, { tale: scene ? { show: scene.show, said: (pick) => answered(scene, pick) } : null, soap });
});
