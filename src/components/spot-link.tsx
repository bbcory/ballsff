import type { MouseEvent, ReactNode } from "react";
import { useNavigate, useRouter } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";

import { sectionOf, smartBack, spotFor, type Section } from "@/lib/nav-history";

/**
 * Section / bottom-tab memory. Put the returned handler on a tab's <Link onClick>:
 *  - coming from another area → opens the screen you last had open there (same tab/filter,
 *    same scroll position) instead of the area's home;
 *  - already in that area → the Link runs as written (the area's home); if you're already
 *    on that exact screen, it scrolls to the top.
 */
export function useSpotJump() {
  const router = useRouter();
  return (e: MouseEvent, inArea: (path: string) => boolean, home?: string) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const here = router.state.location.pathname;
    const spot = spotFor(here, inArea);
    if (spot) {
      e.preventDefault();
      // A new history entry that reuses the old screen's scroll key, so it opens where you left it.
      router.history.push(spot.href, { __bbScroll: spot.scrollKey } as never);
      return;
    }
    if (home && here === home) {
      for (const el of document.querySelectorAll<HTMLElement>("[data-scroll-restoration-id], main")) el.scrollTo({ top: 0, behavior: "smooth" });
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };
}

export const inSection = (s: Section) => (path: string) => sectionOf(path) === s;

/** Back arrow that follows the app's back rules; `fallback` is where it goes with no history. */
export function BackButton({ fallback, className, label = "Back", children }: { fallback?: string | undefined; className?: string | undefined; label?: string | undefined; children?: ReactNode }) {
  const router = useRouter();
  const navigate = useNavigate();
  return (
    <button type="button" aria-label={label} className={className} onClick={() => smartBack(router, fallback ? () => void navigate({ to: fallback as never }) : undefined)}>
      {children ?? <ArrowLeft className="h-4 w-4" />}
    </button>
  );
}
