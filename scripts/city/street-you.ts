/** City · you, walking: in what you wear, a full arcade player whose own legs take him (as on Coral Street, corner.ts). */
import { sunHim, takesSun } from "./sun";
import * as THREE from "three";
import { gearOfOutfit, loadPrints, loadStreet, piecesOf, withPaint, type Outfit } from "@/components/park/clothes/wear";
import type { Keep } from "@/components/park/courts/kit";
import { loadInk } from "@/components/rebuild/athlete/arcade";
import { Athlete, loadAthletes } from "@/components/rebuild/athlete/athlete";
import { loadHero, makeHero } from "@/components/rebuild/athlete/hero";
import { appearanceOf } from "@/lib/rebuild/nba/play/appearance";
import { shadowOf } from "./corner-scene";
import { finish } from "./people-finish";
import { Body } from "./you-body";
import { cityYou } from "./city-you";

export interface You {
  root: THREE.Object3D;
  dark: THREE.Object3D;
  put(x: number, y: number, z: number, heading: number): void;
  /** On by `dt` at so many feet a second. */
  step(dt: number, speed: number): void;
  /** His body, for what his arms do besides walking. */
  body?(): Body;
}

/** `as`: somebody else, as their phone told it (a friend in the street, friends.ts); left out, this phone's own player. */
export async function you(night: boolean, keep: Keep, as?: Awaited<ReturnType<typeof cityYou>>): Promise<You> {
  // (What he has on in Park, as on the other streets: his own picks, or the one he starts with, its number on his back.)
  const { num, wear } = as ?? (await cityYou());
  await Promise.all([loadAthletes("nba"), loadHero(1), loadInk(), loadStreet(1, piecesOf(wear)).then(loadPrints)]);
  const ap = appearanceOf({ id: "city-you", ht: as?.ht ?? 78, wt: as?.wt ?? 212 } as Parameters<typeof appearanceOf>[0]);
  const kit = { body: "#1f8f95", edge: "#f3e6cc", ink: "#f3e6cc", word: "", num, name: "", shoe: "#ffffff", accent: "#1f8f95", sole: "#ffffff", sock: "#ffffff" };
  const a = new Athlete(6.5, ap.build, "arcade", true);
  const man = withPaint("all", () => makeHero(a, { ap, build: ap.build, gear: gearOfOutfit(wear), kit: { ...kit, shoe: wear.shoe, accent: wear.shoeB, sole: wear.sole }, level: 1, seed: 7 } as Parameters<typeof makeHero>[1]));
  keep({ dispose: () => man.dispose() });
  finish(a.root);
  takesSun(a.root);
  sunHim(a.root, a.bones);
  const body = new Body(a);
  const dark = shadowOf(0, 0, night, keep);
  return {
    root: a.root,
    dark,
    put(x, y, z, heading) {
      a.root.position.set(x, y, z);
      a.root.rotation.y = heading;
      dark.position.set(x, y + 0.06, z);
    },
    step: (dt, speed) => body.step(dt, speed),
    body: () => body,
  };
}
