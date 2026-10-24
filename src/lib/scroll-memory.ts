import { useEffect, useRef } from "react";
import { useRouterState } from "@tanstack/react-router";

/**
 * The fantasy shell scrolls an inner <main> instead of the window, so the
 * browser's own scroll restoration never sees it — every screen used to open
 * wherever the previous one left off (scroll down on Profile, open Site admin,
 * and you land halfway down). This keeps a scroll position per screen: a place
 * you haven't been this session opens at the top, and coming back — including
 * the back gesture — puts you where you were.
 */
export function useScrollMemory<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const href = useRouterState({ select: (s) => s.location.href });
  const memory = useRef(new Map<string, number>());
  const last = useRef<string | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const prev = last.current;
    if (prev !== null && prev !== href) memory.current.set(prev, el.scrollTop);
    last.current = href;

    const target = memory.current.get(href) ?? 0;
    const place = () => {
      if (el.scrollTop !== target) el.scrollTo(0, target);
      el.dataset.scrollHref = href;
    };

    place();
    // Panels that load after the screen opens can make it taller; a restore
    // that happened while the page was still short needs a second try.
    if (target > 0) requestAnimationFrame(place);
  }, [href]);

  return ref;
}
