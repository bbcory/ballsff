/**
 * Career · Football, arcade look: his takeover has just come on. For about a second the camera is on him while he makes his move of it, with
 * his name and the takeover's, before the play card comes up. A tap skips it; the takeover stays on. Between downs only, so no clock runs.
 */
import { useEffect, useRef } from "react";
import { Emblem, sliceTint } from "@/components/career/takeover";
import { isPaused } from "@/components/rebuild/gameday/sideways";

/** Seconds. */
export const MOMENT = 1.25;

export function TakeoverOn({ own, who, onDone }: { own: { name: string; icon: string; i: number }; who: string; onDone: () => void }) {
  const done = useRef(onDone);
  done.current = onDone;
  const over = useRef(false);
  const end = () => {
    if (over.current) return;
    over.current = true;
    done.current();
  };
  useEffect(() => {
    let [id, t, was] = [0, 0, performance.now()];
    const go = (now: number) => {
      if (!isPaused()) t += Math.min(0.1, Math.max(0, (now - was) / 1000));
      was = now;
      if (t >= MOMENT) return end();
      id = requestAnimationFrame(go);
    };
    id = requestAnimationFrame(go);
    return () => cancelAnimationFrame(id);
  }, []);
  // (The click is for a keyboard only: a finger coming up off the button that turned it on would skip it.)
  return (
    <button type="button" aria-label="Skip" onPointerDown={end} onClick={(e) => e.detail === 0 && end()} className="absolute inset-0 z-30 flex select-none items-end p-4 text-left" style={{ touchAction: "none" }}>
      <span className="flex items-center gap-3 rounded-2xl bg-background/80 py-2 pl-2 pr-5" role="status" style={{ boxShadow: `0 0 0 1.5px ${sliceTint(own.i)}` }}>
        <span className="block h-14 w-14 shrink-0">
          <Emblem icon={own.icon} i={own.i} solid />
        </span>
        <span>
          <span className="block text-[13px] font-semibold leading-tight text-muted-foreground">{who}</span>
          <span className="block font-display text-4xl leading-none">{own.name}</span>
        </span>
      </span>
    </button>
  );
}
