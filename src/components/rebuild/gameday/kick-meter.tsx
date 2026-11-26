/**
 * Jump In — the kick meter. Two taps: the first stops the needle (aim), the
 * second stops the bar (power). What the two numbers do is decided by
 * lib/rebuild/play/kick.ts; this only collects them.
 */
import { useEffect, useRef, useState } from "react";

import { haptic } from "@/lib/haptics";
import { fgNeed, fgWindow, type KickInput } from "@/lib/rebuild/play/kick";

import { sfx, unlockGameSound } from "./sound";

export function KickMeter({
  kind,
  dist,
  kpw,
  kac,
  seconds = 12,
  onDone,
  onCancel,
}: {
  kind: "fg" | "punt";
  /** Field goal distance in yards (ignored for a punt). */
  dist: number;
  kpw: number;
  kac: number;
  /** Time to finish before it's kicked for you. */
  seconds?: number;
  /** null = time ran out (the game kicks it). */
  onDone: (k: KickInput | null) => void;
  onCancel?: (() => void) | undefined;
}) {
  const [step, setStep] = useState<"aim" | "power" | "done">("aim");
  const [left, setLeft] = useState(seconds);
  const aim = useRef(0);
  const power = useRef(0);
  const needle = useRef<HTMLDivElement | null>(null);
  const bar = useRef<HTMLDivElement | null>(null);
  const stepRef = useRef(step);
  stepRef.current = step;
  const done = useRef(onDone);
  done.current = onDone;
  const need = kind === "fg" ? Math.min(1, fgNeed(dist, kpw)) : 0;
  const win = kind === "fg" ? fgWindow(dist, kac) : 0.25;

  useEffect(() => {
    let raf = 0;
    const t0 = performance.now();
    const loop = (now: number) => {
      const t = (now - t0) / 1000;
      if (stepRef.current === "aim") {
        // A longer kick has a quicker needle.
        aim.current = Math.sin(t * (kind === "fg" ? 3.4 + Math.max(0, dist - 30) * 0.05 : 3.6));
        if (needle.current) needle.current.style.left = `${50 + aim.current * 50}%`;
      } else if (stepRef.current === "power") {
        // Up and back down: the top is only there for a moment.
        power.current = Math.abs(Math.sin(t * 2.9));
        if (bar.current) bar.current.style.width = `${power.current * 100}%`;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    const tick = setInterval(() => {
      const s = seconds - Math.floor((performance.now() - t0) / 1000);
      setLeft(Math.max(0, s));
      if (s <= 0 && stepRef.current !== "done") {
        stepRef.current = "done";
        setStep("done");
        done.current(null);
      }
    }, 250);
    return () => (cancelAnimationFrame(raf), clearInterval(tick));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const tap = () => {
    unlockGameSound();
    if (step === "aim") {
      sfx.tick();
      haptic("light");
      setStep("power");
    } else if (step === "power") {
      sfx.hit();
      haptic("medium");
      setStep("done");
      onDone({ power: Math.round(power.current * 1000) / 1000, aim: Math.round(aim.current * 1000) / 1000 });
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex flex-col items-center justify-end bg-background/80 p-4 pb-[calc(1rem+var(--safe-bottom,0px))]" style={{ touchAction: "none" }}>
      <div className="w-full max-w-sm rounded-2xl border border-border bg-background p-4">
        <div className="flex items-baseline justify-between">
          <div className="font-display text-2xl">{kind === "fg" ? `${dist}-yard field goal` : "Punt"}</div>
          <div className="text-xs tabular-nums text-muted-foreground">{left}s</div>
        </div>
        <p className="text-xs text-muted-foreground">{step === "aim" ? "Tap when the needle is in the middle." : kind === "fg" ? "Now tap when the bar is past the line." : "Now tap when the bar is full."}</p>

        <div className="mt-4 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Aim</div>
        <div className="relative mt-1 h-8 overflow-hidden rounded-lg border border-border bg-surface-2">
          <div className="absolute inset-y-0 bg-success/40" style={{ left: `${50 - win * 50}%`, width: `${win * 100}%` }} />
          <div className="absolute inset-y-0 left-1/2 w-px bg-foreground/40" />
          <div ref={needle} className="absolute inset-y-0 -ml-[2px] w-1 rounded bg-foreground" style={{ left: "50%" }} />
        </div>

        <div className="mt-3 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Power</div>
        <div className={`relative mt-1 h-8 overflow-hidden rounded-lg border border-border bg-surface-2 ${step === "aim" ? "opacity-40" : ""}`}>
          <div ref={bar} className="absolute inset-y-0 left-0 bg-primary" style={{ width: "0%" }} />
          {kind === "fg" && <div className="absolute inset-y-0 w-0.5 bg-foreground" style={{ left: `${need * 100}%` }} />}
        </div>
        {kind === "fg" && <p className="mt-1 text-[11px] text-muted-foreground">{need >= 1 ? "This is at the very edge of his range: it needs a full bar." : "Anything past the line has the distance."}</p>}

        <button type="button" onPointerDown={tap} disabled={step === "done"} className="mt-4 h-14 w-full rounded-xl bg-primary font-display text-xl text-primary-foreground disabled:opacity-60">
          {step === "aim" ? "Set aim" : step === "power" ? "Kick" : "Away it goes"}
        </button>
        {onCancel && step === "aim" && (
          <button type="button" onClick={onCancel} className="mt-2 w-full text-center text-xs font-semibold text-muted-foreground">
            Back
          </button>
        )}
      </div>
    </div>
  );
}
