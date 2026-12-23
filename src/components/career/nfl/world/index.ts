/**
 * Career · Football world screens. Owned by the Football world chat.
 * Export `DrillScreen`: plays one practice drill or combine event and calls onDone with a score.
 * The screen itself loads only when a drill opens. This module also hangs his extra gear on the player model
 * (gear-draw.ts, through the engine's hook): the game screen imports it before the first snap.
 */
import { createElement, lazy, Suspense, type ComponentType } from "react";
import { registerGearDresser } from "@/components/rebuild/gameday/gear3d";
import type { DrillScreenProps } from "../../slots";
import { dressCareerPlayer } from "./gear-draw";

registerGearDresser(dressCareerPlayer);

const Drill = lazy(() => import("./drill"));

export const DrillScreen: ComponentType<DrillScreenProps> | null = (props) => createElement(Suspense, { fallback: createElement("div", { className: "fixed inset-0 z-[1000] bg-background" }) }, createElement(Drill, props));
