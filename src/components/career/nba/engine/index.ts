/**
 * Career · Basketball game screen. Owned by the Basketball engine chat.
 * Export `GameScreen`: plays one career game (Full or Moments) and calls onDone with the result.
 * The screen itself (and the 3D court behind it) loads only when a game is opened.
 */
import { createElement, lazy, type ComponentType } from "react";
import type { GameScreenProps } from "../../slots";

const Screen = lazy(() => import("./game-screen").then((m) => ({ default: m.CareerHoopGame })));

export const GameScreen: ComponentType<GameScreenProps> | null = (props) => createElement(Screen, props);
