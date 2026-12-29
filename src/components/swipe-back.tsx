import { useEffect, useRef } from "react";
import { useRouter } from "@tanstack/react-router";
import { ChevronLeft } from "lucide-react";

import { backArrow, swipeNeeds, swipeProgress } from "@/lib/back-swipe";
import { askToLeave } from "@/lib/leave-guard";
import { smartBack, trackNavigation } from "@/lib/nav-history";

/**
 * Native-style edge-swipe-back: swiping right from the left edge of the screen
 * goes back by the app's back rules (see nav-history): up within the section you're in,
 * closing an open sheet first. It goes on letting go only, past about half the screen (lib/back-swipe).
 * Only claims gestures that start within the edge zone and move horizontally,
 * so vertical scrolling and horizontal carousels (game pager) keep working.
 * Opt a subtree out with `data-no-swipe-back` on any ancestor.
 */
const EDGE_ZONE_PX = 28;
const DOMINANCE = 1.35; // vertical movement must not exceed this vs horizontal
const SLOP_PX = 10;

export function SwipeBackNavigator() {
  const router = useRouter();
  const pillRef = useRef<HTMLDivElement | null>(null);
  const state = useRef({
    startX: 0,
    startY: 0,
    tracking: false,
    claimed: false,
    dx: 0,
  });

  useEffect(() => {
    trackNavigation(router);
    const st = state.current;

    const setPill = (progress: number) => {
      const pill = pillRef.current;
      if (!pill) return;
      if (progress > 0) {
        pill.style.transition = "none";
        // Slide in from off-screen left to a resting spot 14px from the edge.
        pill.style.transform = `translate(${-52 + progress * 66}px, -50%) scale(${0.85 + progress * 0.15})`;
        pill.style.opacity = String(Math.min(1, progress * 1.4));
        // Filled in: letting go now goes back.
        pill.toggleAttribute("data-armed", progress >= 1);
      } else {
        pill.style.transition = "transform 180ms ease-out, opacity 180ms ease-out";
        pill.style.transform = "translate(-52px, -50%) scale(0.85)";
        pill.style.opacity = "0";
      }
    };

    const reset = () => {
      st.dx = 0;
      setPill(0);
    };

    // An open sheet or pop-up closes first; the page underneath stays.
    const escape = () => document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    const goBack = () => {
      if (document.querySelector('[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"]')) {
        // A sheet with something half made in it (`data-back-asks`) is asked about before it closes.
        const made = document.querySelector<HTMLElement>('[role="dialog"][data-state="open"] [data-back-asks]');
        if (!made || document.querySelector('[role="alertdialog"][data-state="open"]')) return escape();
        // (The question has to be gone before Escape reaches the sheet under it.)
        void askToLeave(made.dataset["backAsks"]).then((ok) => { if (ok) window.setTimeout(escape, 300); });
        return;
      }
      const arrow = backArrow(document);
      if (arrow === "covered") return;
      if (!arrow) return smartBack(router);
      const asks = arrow.dataset["backAsks"];
      if (!asks) return arrow.click();
      void askToLeave(asks, "").then((ok) => { if (ok) arrow.click(); });
    };

    // A row that scrolls sideways and isn't at its start: the finger is pulling the row back,
    // not asking to leave the screen (sport tabs, day strips, stat tables).
    const insideScrolledRow = (el: Element) => {
      for (let node: Element | null = el; node && node !== document.body; node = node.parentElement) {
        if (node.scrollLeft > 2 && node.scrollWidth > node.clientWidth + 2) return true;
      }
      return false;
    };
    const isExcluded = (target: EventTarget | null) =>
      target instanceof Element &&
      (!!target.closest(
        'input, textarea, select, [contenteditable="true"], [data-no-swipe-back]',
      ) || insideScrolledRow(target));

    // The blocking move listener is only attached while a touch starts at the screen
    // edge. Listening (non-passively) to every finger move on every screen made the
    // browser wait on us before scrolling anything, which felt sticky.
    const moveOpts = { capture: true, passive: false } as const;
    let listening = false;
    const listen = (on: boolean) => {
      if (on === listening) return;
      listening = on;
      if (on) document.addEventListener("touchmove", onTouchMove, moveOpts);
      else document.removeEventListener("touchmove", onTouchMove, moveOpts);
    };
    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      const t = e.touches[0]!;
      st.tracking =
        t.clientX <= EDGE_ZONE_PX &&
        !isExcluded(e.target);
      st.claimed = false;
      st.dx = 0;
      st.startX = t.clientX;
      st.startY = t.clientY;
      listen(st.tracking);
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
          listen(false);
          return;
        }
        st.claimed = true;
      }

      // Claimed back gesture: keep it to ourselves so page scrolling and
      // carousels (which read touch events) do not also react.
      e.preventDefault();
      e.stopPropagation();

      st.dx = dx;
      setPill(swipeProgress(dx, window.innerWidth));
    };

    const onTouchEnd = (e: TouchEvent) => {
      // A touch the phone takes over (a call, a system gesture) never goes back.
      if (st.claimed && e.type === "touchend" && st.dx >= swipeNeeds(window.innerWidth)) goBack();
      st.tracking = false;
      st.claimed = false;
      reset();
      listen(false);
    };

    const opts = { capture: true, passive: true } as const;
    document.addEventListener("touchstart", onTouchStart, opts);
    document.addEventListener("touchend", onTouchEnd, opts);
    document.addEventListener("touchcancel", onTouchEnd, opts);
    return () => {
      document.removeEventListener("touchstart", onTouchStart, opts);
      listen(false);
      document.removeEventListener("touchend", onTouchEnd, opts);
      document.removeEventListener("touchcancel", onTouchEnd, opts);
    };
  }, [router]);

  return (
    <div
      ref={pillRef}
      aria-hidden
      className="group pointer-events-none fixed left-0 top-1/2 z-[90] opacity-0"
      style={{ transform: "translate(-52px, -50%)" }}
    >
      <div className="flex h-11 w-11 items-center justify-center rounded-full border border-border bg-surface-1 text-primary shadow-lg shadow-black/30 group-data-[armed]:bg-primary group-data-[armed]:text-primary-foreground">
        <ChevronLeft className="h-5 w-5" />
      </div>
    </div>
  );
}
