/**
 * Career · Football game screen. Owned by the Football engine chat.
 * Export `GameScreen`: plays one career game (Full or Moments) and calls onDone with the result.
 * The screen itself (the 3D field and everything with it) is loaded only when a game is opened.
 */
import { createElement, lazy, Suspense, type ComponentType } from "react";
import type { GameScreenProps } from "../../slots";

const Game = lazy(() => import("./game"));

export const GameScreen: ComponentType<GameScreenProps> | null = (props) => createElement(Suspense, { fallback: createElement("div", { className: "fixed inset-0 z-[1000] bg-background" }) }, createElement(Game, props));
