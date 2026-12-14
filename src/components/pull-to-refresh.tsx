/**
 * Pull down from the top of a screen to refresh every query it's showing.
 * The gold logo mark follows the finger, locks in past the threshold and
 * spins while the data reloads. Works on a scrolling element or the window.
 */
import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { useDesignMode } from "@/components/design-mode";
import { haptic } from "@/lib/haptics";
import { BRAND_MARK } from "@/lib/brand";
import { cn } from "@/lib/utils";

const THRESHOLD = 72;
const MAX = 110;

export function PullToRefresh({
  children,
  scrollRef,
  onRefresh,
  className,
}: {
  children: ReactNode;
  /** The element that scrolls; omit when the window scrolls. */
  scrollRef?: RefObject<HTMLElement | null>;
  onRefresh?: () => Promise<unknown>;
  className?: string;
}) {
  const premium = useDesignMode() === "premium";
  const queryClient = useQueryClient();
  const [pull, setPull] = useState(0);
  const [busy, setBusy] = useState(false);
  const start = useRef<number | null>(null);
  const armed = useRef(false);
  const wrap = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!premium) return;
    const host = wrap.current;
    if (!host) return;
    const scrollTop = () => (scrollRef?.current ? scrollRef.current.scrollTop : window.scrollY);
    let pulling = 0;
    let startX = 0;
    // Decided once per touch: a pull only when the finger clearly moves down first. A
    // sideways swipe (chip rows, carousels) that drifts down a little used to be taken
    // as a pull and stop the row from sliding.
    let decided: "pull" | "other" | null = null;
    const inSideScroller = (target: EventTarget | null) => {
      let el = target instanceof Element ? target : null;
      while (el && el !== host) {
        if (el.hasAttribute("data-no-pull")) return true;
        const style = getComputedStyle(el);
        if (/(auto|scroll)/.test(style.overflowX) && el.scrollWidth > el.clientWidth + 2) return true;
        el = el.parentElement;
      }
      return false;
    };
    const onStart = (e: TouchEvent) => {
      if (busy || scrollTop() > 0 || inSideScroller(e.target)) { start.current = null; return; }
      const t = e.touches[0]; if (!t) return;
      start.current = t.clientY; startX = t.clientX; decided = null; armed.current = false; pulling = 0;
    };
    const onMove = (e: TouchEvent) => {
      if (start.current === null || busy) return;
      const t = e.touches[0]; if (!t) return;
      const dy = t.clientY - start.current;
      const dx = t.clientX - startX;
      if (decided === null) {
        if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
        decided = dy > 0 && dy > Math.abs(dx) * 1.4 ? "pull" : "other";
      }
      if (decided !== "pull") { start.current = null; return; }
      if (dy <= 0 || scrollTop() > 0) { if (pulling) { pulling = 0; setPull(0); } return; }
      // Resist the pull so it feels elastic.
      pulling = Math.min(MAX, dy * 0.55);
      setPull(pulling);
      if (pulling >= THRESHOLD && !armed.current) { armed.current = true; haptic("light"); }
      if (pulling < THRESHOLD) armed.current = false;
      if (e.cancelable && pulling > 8) e.preventDefault();
    };
    const onEnd = async () => {
      if (start.current === null) return;
      start.current = null;
      if (!armed.current) { setPull(0); return; }
      armed.current = false;
      setBusy(true); setPull(THRESHOLD * 0.75);
      try {
        // The spinner shows for at least half a second (a fast refresh otherwise just flickers)
        // and never more than 7 s: one slow background list used to hold it for as long as it took,
        // even though the scores on screen had already updated. Anything still loading finishes on its own.
        const work = Promise.resolve(onRefresh ? onRefresh() : queryClient.refetchQueries({ type: "active" })).catch(() => null);
        await Promise.all([
          Promise.race([work, new Promise((r) => setTimeout(r, 7_000))]),
          new Promise((r) => setTimeout(r, 500)),
        ]);
        haptic("success");
      } catch { /* queries report their own errors */ }
      finally { setBusy(false); setPull(0); }
    };
    host.addEventListener("touchstart", onStart, { passive: true });
    host.addEventListener("touchmove", onMove, { passive: false });
    host.addEventListener("touchend", onEnd);
    host.addEventListener("touchcancel", onEnd);
    return () => {
      host.removeEventListener("touchstart", onStart); host.removeEventListener("touchmove", onMove);
      host.removeEventListener("touchend", onEnd); host.removeEventListener("touchcancel", onEnd);
    };
  }, [premium, busy, onRefresh, queryClient, scrollRef]);

  if (!premium) return <>{children}</>;
  const progress = Math.min(1, pull / THRESHOLD);
  return (
    <div ref={wrap} className={cn("relative", className)}>
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 z-30 flex justify-center"
        style={{ transform: `translateY(${pull - 44}px)`, opacity: Math.min(1, pull / 24), transition: pull === 0 ? "transform .25s ease, opacity .2s ease" : "none" }}
      >
        <span className={cn("bb-ptr-mark flex h-10 w-10 items-center justify-center rounded-full", busy && "bb-ptr-busy")} style={{ transform: busy ? undefined : `rotate(${progress * 300}deg) scale(${0.7 + progress * 0.3})` }}>
          <img loading="lazy" decoding="async" src={BRAND_MARK} alt="" width={40} height={40} className="block rounded-full" draggable={false} />
        </span>
      </div>
      <div style={{ transform: pull ? `translateY(${pull}px)` : undefined, transition: pull === 0 ? "transform .25s ease" : "none" }}>{children}</div>
    </div>
  );
}
