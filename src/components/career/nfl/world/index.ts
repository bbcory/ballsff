/**
 * Career · Football world screens. Owned by the Football world chat.
 * Export `DrillScreen`: plays one practice drill or combine event and calls onDone with a score.
 * The screen itself loads only when a drill opens.
 */
import { createElement, lazy, Suspense, type ComponentType } from "react";
import type { DrillScreenProps } from "../../slots";

const Drill = lazy(() => import("./drill"));

export const DrillScreen: ComponentType<DrillScreenProps> | null = (props) => createElement(Suspense, { fallback: createElement("div", { className: "fixed inset-0 z-[1000] bg-background" }) }, createElement(Drill, props));
