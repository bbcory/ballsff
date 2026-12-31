// Never shipped: the boards and the crowd for rivals, play-offs and the title game. window.shot("rivalry") gives the picture.
import { Stage } from "@/components/rebuild/gameday/stage3d";
import { loadAthletes } from "@/components/rebuild/athlete/athlete";
import { loadHero } from "@/components/rebuild/athlete/hero";
import { autoDepth, lineupFrom } from "@/lib/rebuild/depth";
import { newSave, rosterOf } from "@/lib/rebuild/season";
import { PASS_PLAYS } from "@/lib/rebuild/play/design";
import { PlaySim } from "@/lib/rebuild/play/sim";
import { makeRng } from "@/lib/games/rng";
import { forceArcade } from "@/lib/rebuild/arcade";
/* eslint-disable @typescript-eslint/no-explicit-any */
type Any = any;
localStorage.setItem("bb-arcade", "1");
forceArcade(true);
const pack = await (await fetch("/rebuild-data/nfl.v7.json")).json();
await Promise.all([loadAthletes("nfl"), loadHero(1, true), loadHero(2, true)]);
const save = (newSave as Any)(pack, 6, 0, 3), L = (t: number) => lineupFrom(autoDepth(rosterOf(save, t)), rosterOf(save, t));
const cv = document.getElementById("g") as HTMLCanvasElement, st = new Stage(cv) as Any;
st.resize(844, 390, 2);
const sim = new PlaySim({ off: L(1), def: L(5), play: PASS_PLAYS[1], look: "zone", los: 45, rng: makeRng(7), arcade: { o: 0, d: 0 } } as Any) as Any;
let clock = 0;
(window as Any).shot = (occasion: string, height: number, back: number, ahead: number) => {
  const kit = { oc: "#1d3f8f", oc2: "#f2c230", dc: "#7a1230", ez: "#1d3f8f", ezName: "HOME", ...(occasion ? { occasion } : {}) } as Any;
  for (let i = 0; i < 90; i++) {
    clock += 1 / 60;
    st.aim({ fx: sim.ball.x, fy: sim.ball.y, back, height, ahead, flip: false, lift: 0, speed: 20, orbit: 0 }, 1 / 60, false);
    st.frame(sim, kit, { clock, shake: 0, toGo: 10, side: "o", plain: false }, 1 / 60);
  }
  return cv.toDataURL("image/jpeg", 0.9);
};
document.title = "ready";
