/**
 * Career · Basketball world screens. Owned by the Basketball world chat.
 * Export `DrillScreen`: plays one practice drill, combine event or private workout and calls onDone with a score.
 * The court behind it loads only when one is opened.
 */
import { createElement, lazy, Suspense, type ComponentType } from "react";
import type { DrillScreenProps } from "../../slots";

const Screen = lazy(() => import("./drill-screen").then((m) => ({ default: m.HoopDrill })));

export const DrillScreen: ComponentType<DrillScreenProps> | null = (props) => createElement(Suspense, { fallback: createElement("div", { className: "fixed inset-0 z-50 bg-background" }) }, createElement(Screen, props));
