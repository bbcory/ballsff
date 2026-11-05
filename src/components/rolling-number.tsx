/**
 * A number that rolls like a scoreboard when it changes: the old value slides
 * up and out, the new one rises in. Digits are tabular so the layout never
 * jiggles. Premium only; Classic renders the plain value.
 */
import { useEffect, useRef, useState } from "react";

import { useDesignMode } from "@/components/design-mode";
import { cn } from "@/lib/utils";

export function RollingNumber({ value, className }: { value: string | number; className?: string }) {
  const premium = useDesignMode() === "premium";
  const text = String(value);
  const [prev, setPrev] = useState<string | null>(null);
  const last = useRef(text);
  useEffect(() => {
    if (last.current !== text) {
      setPrev(last.current);
      last.current = text;
      const t = setTimeout(() => setPrev(null), 420);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [text]);
  if (!premium || prev === null) return <span className={cn("tabular-nums", className)}>{text}</span>;
  return (
    <span className={cn("bb-roll relative inline-block overflow-hidden tabular-nums align-baseline", className)}>
      <span className="bb-roll-out absolute inset-0" aria-hidden>{prev}</span>
      <span className="bb-roll-in block">{text}</span>
    </span>
  );
}
