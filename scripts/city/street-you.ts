/** City · you, walking: number 7 in street clothes, a full arcade player whose own legs take him (as on Coral Street, corner.ts). */
import * as THREE from "three";
import { gearOfOutfit, loadPrints, loadStreet, piecesOf, withPaint, type Outfit } from "@/components/park/clothes/wear";
import type { Keep } from "@/components/park/courts/kit";
import { loadInk } from "@/components/rebuild/athlete/arcade";
import { Athlete, Drive, loadAthletes } from "@/components/rebuild/athlete/athlete";
import { loadHero, makeHero } from "@/components/rebuild/athlete/hero";
import { appearanceOf } from "@/lib/rebuild/nba/play/appearance";
import { shadowOf } from "./corner-scene";

export interface You {
  root: THREE.Object3D;
  dark: THREE.Object3D;
  put(x: number, y: number, z: number, heading: number): void;
  /** On by `dt` at so many feet a second. */
  step(dt: number, speed: number): void;
}
const WEAR = { top: "tee", topA: "#f3e6cc", topB: "#e8735a", topP: "plain", low: "shorts", lowA: "#27324f", lowB: "#f3e6cc", hat: "none", hatA: "#27324f", hatB: "#f3e6cc", shoe: "#f4f4f0" } as Outfit;

export async function you(night: boolean, keep: Keep): Promise<You> {
  await Promise.all([loadAthletes("nba"), loadHero(1), loadInk(), loadStreet(1, piecesOf(WEAR)).then(loadPrints)]);
  const ap = appearanceOf({ id: "city-you", ht: 78, wt: 212 } as Parameters<typeof appearanceOf>[0]);
  const kit = { body: "#1f8f95", edge: "#f3e6cc", ink: "#f3e6cc", word: "", num: "7", name: "", shoe: "#ffffff", accent: "#1f8f95", sole: "#ffffff", sock: "#ffffff" };
  const a = new Athlete(6.5, ap.build, "arcade", true);
  const man = withPaint("all", () => makeHero(a, { ap, build: ap.build, gear: gearOfOutfit(WEAR), kit, level: 1, seed: 7 } as Parameters<typeof makeHero>[1]));
  keep({ dispose: () => man.dispose() });
  const d = new Drive();
  const dark = shadowOf(0, 0, night, keep);
  let [clock, pace, first] = [0, 0, true];
  return {
    root: a.root,
    dark,
    put(x, y, z, heading) {
      a.root.position.set(x, y, z);
      a.root.rotation.y = heading;
      dark.position.set(x, y + 0.06, z);
    },
    step(dt, speed) {
      clock += dt;
      const was = pace;
      pace += (speed - pace) * Math.min(1, dt * 8);
      a.move({ dt, vf: pace / a.H, vl: 0, af: dt > 0 ? (pace - was) / dt / a.H : 0, al: 0, low: false, ball: false, stand: "i_tall" as never, snap: first, clock, seed: 0.3 } as Parameters<Athlete["move"]>[0]);
      a.finish(d, dt, first);
      first = false;
      a.root.updateMatrixWorld(true);
    },
  };
}
