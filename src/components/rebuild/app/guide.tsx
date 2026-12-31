/**
 * The first-time walkthrough's pointer: it rings a real button and waits for the tap. Everything else is
 * dimmed, one short sentence per step, Skip on every step. It reads the page as it finds it, so it works
 * with either look. A step whose button isn't there just has a Next.
 */
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { arcadeOn } from "@/lib/rebuild/arcade";
import "./poster.css";

export interface GuideStep {
  say: string;
  /** The real control to ring. */
  at?: (() => Element | null | undefined) | undefined;
  /** The step ends when he taps it. Without this there is a Next (and he may still tap). */
  tap?: boolean;
  /** Nothing is dimmed or blocked and the card sits at the top: for a screen he has to fill in. */
  open?: boolean;
}

/** The first button under `within` whose words start with `name`. */
export const button = (within: string, name: string) => () => [...document.querySelectorAll(`${within} button`)].find((b) => (b.textContent ?? "").trim().startsWith(name));

type Box = { x: number; y: number; w: number; h: number; r: string };
const PAD = 5;

export function Guide({ steps, end, onDone, onSkip = onDone, tip, from = 0, onStep }: { steps: GuideStep[]; end: string; onDone: () => void; onSkip?: () => void; tip?: boolean; from?: number; onStep?: (i: number) => void }) {
  const [i, setI] = useState(from);
  useEffect(() => onStep?.(i), [i]); // eslint-disable-line react-hooks/exhaustive-deps
  const [box, setBox] = useState<Box | null>(null);
  const [ready, setReady] = useState(false);
  const step = steps[i];
  const last = i === steps.length - 1;
  const next = () => (last ? onDone() : (setReady(false), setBox(null), setI(i + 1)));

  // Follow the target: screens slide in, lists load, the phone turns.
  useEffect(() => {
    let scrolled = false;
    let seen = "";
    const look = () => {
      const el = steps[i]?.at?.();
      const r = el?.getBoundingClientRect();
      if (el && r && r.width) {
        if (!scrolled && (r.top < 70 || r.bottom > window.innerHeight - 90) && !el.closest(".rx-nav-bar")) el.scrollIntoView({ block: "center" });
        scrolled = true;
        const k = [r.left, r.top, r.width, r.height].map(Math.round).join();
        // The light takes the button's own shape.
        const round = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0;
        if (k !== seen) setBox({ x: r.left - PAD, y: r.top - PAD, w: r.width + 2 * PAD, h: r.height + 2 * PAD, r: `${Math.min(round + PAD, (Math.min(r.width, r.height) + 2 * PAD) / 2)}px` });
        seen = k;
      } else if (seen) {
        setBox(null);
        seen = "";
      }
    };
    const first = setTimeout(() => (look(), setReady(true)), 450);
    const again = setInterval(look, 200);
    return () => {
      clearTimeout(first);
      clearInterval(again);
    };
  }, [i, steps]);

  useEffect(() => {
    const s = steps[i];
    if (!s || s.open) return;
    const hit = (e: Event) => {
      const el = s.at?.();
      if (el && e.target instanceof Node && el.contains(e.target)) setTimeout(next, 0);
    };
    document.addEventListener("click", hit, true);
    return () => document.removeEventListener("click", hit, true);
  });

  if (!step || !ready) return null;
  const dim = "fixed";
  // The card goes on whichever side of the ring has more room.
  const below = box ? box.y + box.h / 2 < window.innerHeight / 2 : false;
  // On the body, over pages that slide in; its own styles, so it looks the same from anywhere.
  return createPortal(
    <div role="dialog" aria-label="Getting started" className="rebuild ps-guide" data-arcade={arcadeOn() ? "1" : undefined} data-tip={tip ? "1" : undefined}>
      {step.open ? null : box ? (
        // (Four clear panes stop taps outside the button; the ring's shadow does the dimming.)
        <>
          <div className={`${dim} inset-x-0 top-0 z-[60]`} style={{ height: Math.max(0, box.y) }} />
          <div className={`${dim} inset-x-0 bottom-0 z-[60]`} style={{ top: box.y + box.h }} />
          <div className={`${dim} left-0 z-[60]`} style={{ top: box.y, height: box.h, width: Math.max(0, box.x) }} />
          <div className={`${dim} right-0 z-[60]`} style={{ top: box.y, height: box.h, left: box.x + box.w }} />
          <span aria-hidden className="pointer-events-none fixed z-[61] border-[3px] border-primary" style={{ left: box.x, top: box.y, width: box.w, height: box.h, borderRadius: box.r, boxShadow: "0 0 18px 2px var(--primary), 0 0 0 200vmax rgb(0 0 0 / .65)" }} />
        </>
      ) : (
        <div className={`${dim} inset-0 z-[60] bg-black/65`} />
      )}
      <div
        className="rx-panel !fixed inset-x-3 z-[62] mx-auto max-w-md p-4"
        style={step.open ? { top: box ? Math.min(box.y + box.h, window.innerHeight - 190) : "calc(3.8rem + var(--safe-top, 0px))" } : box ? (below ? { top: box.y + box.h + 12 } : { bottom: window.innerHeight - box.y + 12 }) : { bottom: "calc(6.5rem + var(--safe-bottom, 0px))" }}
      >
        <p className="text-[17px] font-semibold leading-snug">{step.say}</p>
        <div className="mt-3 flex items-center gap-3">
          {steps.length > 1 && (
            <span className="text-xs text-muted-foreground">
              {i + 1} of {steps.length}
            </span>
          )}
          <button type="button" onClick={onSkip} className="rx-alt !w-auto !min-h-11 ml-auto px-5">
            Skip
          </button>
          {(!step.tap || (!box && !step.open) || arcadeOn()) && (
            <button type="button" onClick={() => { const el = step.tap && box ? step.at?.() : null; if (el instanceof HTMLElement) el.click(); else next(); }} className="rx-cta !w-auto !min-h-11 px-7">
              {last ? end : "Next"}
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
