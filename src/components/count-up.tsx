/**
 * Counts a big figure up from zero the first time it appears (about 650 ms,
 * eased), then tracks the real value. Keeps the decimals the caller wants.
 * Premium only; Classic shows the plain number.
 */
import { useEffect, useRef } from "react";

import { useDesignMode } from "@/components/design-mode";

export function CountUp({ value, decimals = 0, className, format }: { value: number; decimals?: number; className?: string; format?: (n: number) => string }) {
  const premium = useDesignMode() === "premium";
  // The count is written straight into the element. It used to be React state set on every frame: a screen with
  // twenty of these re-rendered twenty components sixty times a second for its first 650 ms (Dec 30, 2026).
  const el = useRef<HTMLSpanElement>(null);
  const text = (n: number) => (format ? format(n) : n.toFixed(decimals));
  const write = useRef(text);
  write.current = text;
  const started = useRef(false);
  useEffect(() => {
    const setShown = (n: number) => { if (el.current) el.current.textContent = write.current(n); };
    if (!premium) { setShown(value); return; }
    if (started.current) { setShown(value); return; }
    started.current = true;
    if (typeof window === "undefined" || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) { setShown(value); return; }
    setShown(0);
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
  // The real value is what is rendered (and what a screen reader, a search or a screenshot before the effect gets).
  return <span ref={el} className={className}>{text(value)}</span>;
}
