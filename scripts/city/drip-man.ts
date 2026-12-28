/** City · who stands behind DRIP SHOP's counter. Loaded when the room is built (with the town), so he is there before anyone goes in. */
import type * as THREE from "three";
import { loadInk } from "@/components/rebuild/athlete/arcade";
import { loadAthletes } from "@/components/rebuild/athlete/athlete";
import { loadHero } from "@/components/rebuild/athlete/hero";
import { want } from "@/components/rebuild/athlete/packs";
import { loadPrints, loadStreet, piecesOf, type Outfit } from "@/components/park/clothes/wear";
import { alive, loadFull } from "./full";
import { faces } from "./corner-paint";
import { COUNTER } from "./drip-shop";
import { FULL } from "./people";

export async function dripMan(night: boolean): Promise<THREE.Object3D> {
  const who = FULL.find((p) => p.id === "city-lou")!, amos = FULL.find((p) => p.id === "city-amos")!;
  const fit: Outfit = { ...who.day, top: "hoodie", topA: "#27324f", topB: "#f3e6cc", topX: "none", hat: "beanie", low: "longs", lowA: "#4a4f58" };
  await Promise.all([faces(), loadAthletes("nba"), loadHero(1), loadInk(), want("nba-offball")]);
  await loadFull([1], piecesOf(who.day));
  await loadStreet(1, piecesOf(fit)).then(loadPrints);
  const man = alive({ ...amos, id: "city-drip", name: "", size: 0.95, look: { ...amos.look, skin: "#c98e63", hair: "#2a1c14" }, day: fit, night: fit, pose: "i_tall", holds: null, bow: 0.04, tilt: [0, 0, 0] } as typeof amos, night, 1, -37);
  man.ath.root.position.set((COUNTER.x0 + COUNTER.x1) / 2 - 1.2, 0, COUNTER.z0 - 0.9);
  man.ath.root.rotation.y = -0.15;
  man.step(0.05, 0);
  return man.ath.root;
}
