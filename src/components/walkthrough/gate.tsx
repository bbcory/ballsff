/** Holds the welcome's place in the shell; its screen loads only for somebody who is due it. */
import { lazy, Suspense } from "react";
import { useRouterState } from "@tanstack/react-router";
import { introRunning, useIntro } from "@/lib/app-intro";

const AppIntro = lazy(() => import("./app-intro"));

export function AppIntroGate() {
  const at = useIntro();
  const front = useRouterState({ select: (s) => s.location.pathname === "/" || s.location.pathname === "/start" });
  if (!introRunning(at) || (at === "new" && !front)) return null;
  return (
    <Suspense fallback={null}>
      <AppIntro at={at} />
    </Suspense>
  );
}
