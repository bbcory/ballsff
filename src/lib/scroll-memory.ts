import { useEffect, useLayoutEffect, useRef } from "react";
import { useRouterState } from "@tanstack/react-router";

// The layout is server-rendered, where useLayoutEffect can't run; fall back to
// a plain effect there so the console stays clean.
const useIsoLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

/**
 * The fantasy shell scrolls an inner <main> instead of the window, so the
 * browser's own scroll restoration never sees it — every screen opened wherever
 * the previous one left off, and as the new screen's panels arrived the page
 * drifted down until it sat at the bottom (scroll Profile, open Site admin, and
 * you start at the bottom of it). This keeps a scroll position per screen: a
 * place you haven't been this session opens at the top, and coming back —
 * including the back gesture — puts you where you were.
 */
export function useScrollMemory<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const href = useRouterState({ select: (s) => s.location.href });
  const memory = useRef(new Map<string, number>());
  const last = useRef<string | null>(null);

  useIsoLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const prev = last.current;
    if (prev !== null && prev !== href) memory.current.set(prev, el.scrollTop);
    last.current = href;

    const target = memory.current.get(href) ?? 0;
    const dbg = ((window as unknown as { __scrollDbg?: unknown[] }).__scrollDbg ??= []) as unknown[];
    dbg.push({ ev: "effect", href, before: Math.round(el.scrollTop), target, h: Math.round(el.scrollHeight), t: Math.round(performance.now()) });
    el.scrollTo(0, target);
    dbg.push({ ev: "after", top: Math.round(el.scrollTop), t: Math.round(performance.now()) });
    requestAnimationFrame(() => dbg.push({ ev: "raf", top: Math.round(el.scrollTop), h: Math.round(el.scrollHeight), t: Math.round(performance.now()) }));
    if (target <= 0) return;


    // Panels that arrive after the screen opens make it taller, which would
    // clamp the position we just restored — keep pushing until it settles.
    let height = el.scrollHeight;
    let idle = 0;
    let frames = 0;
    let raf = 0;
    const tick = () => {
      if (el.scrollHeight !== height) {
        height = el.scrollHeight;
        el.scrollTo(0, target);
        idle = 0;
      } else if (++idle > 20) return;
      if (++frames > 600) return;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [href]);

  return ref;
}
