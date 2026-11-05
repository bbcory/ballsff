/**
 * Counts a big figure up from zero the first time it appears (about 650 ms,
 * eased), then tracks the real value. Keeps the decimals the caller wants.
 * Premium only; Classic shows the plain number.
 */
import { useEffect, useRef, useState } from "react";

import { useDesignMode } from "@/components/design-mode";

export function CountUp({ value, decimals = 0, className, format }: { value: number; decimals?: number; className?: string; format?: (n: number) => string }) {
  const premium = useDesignMode() === "premium";
  const [shown, setShown] = useState(premium ? 0 : value);
  const started = useRef(false);
  useEffect(() => {
    if (!premium) { setShown(value); return; }
    if (started.current) { setShown(value); return; }
    started.current = true;
    if (typeof window === "undefined" || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) { setShown(value); return; }
    const from = 0, to = value, t0 = performance.now(), dur = 650;
    let raf = 0;
    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / dur);
      const e = 1 - Math.pow(1 - p, 3);
      setShown(from + (to - from) * e);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, premium]);
  const text = format ? format(shown) : shown.toFixed(decimals);
  return <span className={className}>{text}</span>;
}
