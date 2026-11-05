/**
 * Animates the incoming screen on navigation: a quick fade-and-rise between
 * sibling screens, a slide in from the right when drilling deeper (a game, a
 * player), and from the left when going back. Only the entering view moves,
 * which keeps it cheap and never blocks taps. Premium only; respects
 * prefers-reduced-motion through CSS.
 */
import { useEffect, useRef, type ReactNode } from "react";
import { useRouterState } from "@tanstack/react-router";

import { useDesignMode } from "@/components/design-mode";

type Direction = "forward" | "back" | "cross";

function depth(path: string) {
  return path.split("/").filter(Boolean).length;
}

export function PageTransition({ children, scope = "page" }: { children: ReactNode; scope?: "page" | "root" }) {
  const premium = useDesignMode() === "premium";
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  // At the root, only a change of section (/live → /league) counts as a navigation;
  // nested shells handle their own screens.
  const key = scope === "root" ? (pathname.split("/")[1] ?? "") : pathname;
  const prev = useRef<string | null>(null);
  const dirRef = useRef<Direction | null>(null);
  if (prev.current !== null && prev.current !== key) {
    const a = depth(prev.current), b = depth(key);
    const launchHop = scope === "root" && (prev.current === "" || prev.current === "start" || key === "start");
    dirRef.current = launchHop ? null : scope === "root" ? "cross" : b > a ? "forward" : b < a ? "back" : "cross";
  }
  useEffect(() => { prev.current = key; }, [key]);
  const dir = prev.current === null || prev.current === key ? null : dirRef.current;
  if (!premium) return <>{children}</>;
  return (
    <div key={key} data-page-anim={dir ?? undefined} className="bb-page min-h-0 flex-1">
      {children}
    </div>
  );
}
