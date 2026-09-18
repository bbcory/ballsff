import { useEffect, useRef } from "react";
import { useRouter } from "@tanstack/react-router";

/**
 * Native-style edge-swipe-back: swiping right from the left edge of the screen
 * goes back to the previous screen the user was on. Only claims gestures that
 * start within the edge zone and move horizontally, so vertical scrolling and
 * horizontal carousels (game pager) keep working. Opt a subtree out with
 * `data-no-swipe-back` on any ancestor.
 */
const EDGE_ZONE_PX = 28;
const TRIGGER_PX = 80;
const FULL_SWIPE_PX = 120; // distance that maps to 100% edge-bar progress
const DOMINANCE = 1.35; // vertical movement must not exceed this vs horizontal
const SLOP_PX = 10;

export function SwipeBackNavigator() {
  const router = useRouter();
  const barRef = useRef<HTMLDivElement | null>(null);
  const state = useRef({
    startX: 0,
    startY: 0,
    tracking: false,
    claimed: false,
    progress: 0,
    fired: false,
  });

  useEffect(() => {
    const st = state.current;

    const setBar = (progress: number) => {
      const bar = barRef.current;
      if (!bar) return;
      if (progress > 0) {
        bar.style.transition = "none";
        bar.style.transform = `scaleX(${progress})`;
        bar.style.opacity = String(0.35 + progress * 0.65);
      } else {
        bar.style.transition = "transform 160ms ease-out, opacity 160ms ease-out";
        bar.style.transform = "scaleX(0)";
        bar.style.opacity = "0";
      }
    };

    const reset = () => {
      st.progress = 0;
      setBar(0);
    };

    const isExcluded = (target: EventTarget | null) =>
      target instanceof Element &&
      !!target.closest(
        'input, textarea, select, [contenteditable="true"], [data-no-swipe-back]',
      );

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      const t = e.touches[0]!;
      st.tracking =
        t.clientX <= EDGE_ZONE_PX &&
        router.history.canGoBack() &&
        !isExcluded(e.target);
      st.claimed = false;
      st.fired = false;
      st.startX = t.clientX;
      st.startY = t.clientY;
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!st.tracking) return;
      const t = e.touches[0]!;
      const dx = t.clientX - st.startX;
      const dy = t.clientY - st.startY;

      if (!st.claimed) {
        if (Math.abs(dx) < SLOP_PX && Math.abs(dy) < SLOP_PX) return;
        // Vertical scroll or leftward movement: hand the gesture back.
        if (Math.abs(dy) > Math.abs(dx) * DOMINANCE || dx < 0) {
          st.tracking = false;
          return;
        }
        st.claimed = true;
      }

      // Claimed back gesture: keep it to ourselves so page scrolling and
      // carousels (which read touch events) do not also react.
      e.preventDefault();
      e.stopPropagation();

      st.progress = Math.max(0, Math.min(1, dx / FULL_SWIPE_PX));
      setBar(st.progress);

      if (dx >= TRIGGER_PX && !st.fired) {
        st.fired = true;
        st.tracking = false;
        st.claimed = false;
        reset();
        router.history.back();
      }
    };

    const onTouchEnd = () => {
      if (st.claimed && !st.fired && st.progress > 0.6) {
        router.history.back();
      }
      st.tracking = false;
      st.claimed = false;
      reset();
    };

    const opts = { capture: true, passive: true } as const;
    const moveOpts = { capture: true, passive: false } as const;
    document.addEventListener("touchstart", onTouchStart, opts);
    document.addEventListener("touchmove", onTouchMove, moveOpts);
    document.addEventListener("touchend", onTouchEnd, opts);
    document.addEventListener("touchcancel", onTouchEnd, opts);
    return () => {
      document.removeEventListener("touchstart", onTouchStart, opts);
      document.removeEventListener("touchmove", onTouchMove, moveOpts);
      document.removeEventListener("touchend", onTouchEnd, opts);
      document.removeEventListener("touchcancel", onTouchEnd, opts);
    };
  }, [router]);

  return (
    <div
      ref={barRef}
      aria-hidden
      className="pointer-events-none fixed left-0 z-[90] w-1 origin-left scale-x-0 rounded-r-sm bg-primary opacity-0"
      style={{ top: "var(--safe-top, 0px)", bottom: "var(--safe-bottom, 0px)" }}
    />
  );
}
