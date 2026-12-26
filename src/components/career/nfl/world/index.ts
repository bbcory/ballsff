/**
 * Career · Football world screens. Owned by the Football world chat.
 * Export `DrillScreen`: plays one practice drill or combine event and calls onDone with a score.
 * The screen itself loads only when a drill opens. This module also hangs his extra gear on the player model
 * (gear-draw.ts, through the engine's hook): the game screen imports it before the first snap.
 */
import { createElement, lazy, type ComponentType } from "react";
import { type GearDresser, registerGearDresser } from "@/components/rebuild/gameday/gear3d";
import { arcadeOn } from "@/lib/rebuild/arcade";
import type { DrillScreenProps } from "../../slots";
import { dressCareerPlayer } from "./gear-draw";

/** The arcade man's gear comes down only for somebody with that look on; a player made before it lands is dressed when it does. */
let gear: typeof import("./arcade-gear") | null = null;
const arcade: GearDresser = (parts, ctx) => {
  if (gear) return gear.dressArcadePlayer(parts, ctx);
  let off: void | (() => void);
  let gone = false;
  void import("./arcade-gear").then(
    (m) => void (gone || (off = m.dressArcadePlayer(parts, ctx))),
    () => void (gone || (off = dressCareerPlayer(parts, ctx))),
  );
  return () => {
    gone = true;
    off?.();
  };
};
registerGearDresser(arcadeOn() ? arcade : dressCareerPlayer);
/** A game asks for this before its men are made (gear3d.ts gearComing): the gear is here, and everybody's paint has its lines in it. Gives back what takes them out again. */
export async function gearReady(): Promise<() => void> {
  gear ??= await import("./arcade-gear");
  return gear.gearPaintOn();
}

const Drill = lazy(() => import("./drill"));

export const DrillScreen: ComponentType<DrillScreenProps> | null = (props) => createElement(Drill, props);
