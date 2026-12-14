/**
 * An empty state with a purpose: the faded gold mark, a plain title, one line
 * of context and the next useful action. Premium only; callers keep their
 * classic markup in the fallback.
 */
import type { ReactNode } from "react";

import { BRAND_MARK } from "@/lib/brand";
import { useDesignMode } from "@/components/design-mode";
import { cn } from "@/lib/utils";

export function EmptyState({ title, detail, action, fallback, className }: { title: string; detail?: ReactNode; action?: ReactNode; fallback?: ReactNode; className?: string }) {
  const premium = useDesignMode() === "premium";
  if (!premium) return <>{fallback ?? null}</>;
  return (
    <div className={cn("panel relative overflow-hidden px-5 py-7 text-center", className)}>
      <div aria-hidden className="pointer-events-none absolute left-1/2 top-0 h-56 w-56 -translate-x-1/2 -translate-y-1/3 rounded-full" style={{ background: "radial-gradient(circle, color-mix(in oklab, var(--primary) 16%, transparent), transparent 70%)" }} />
      <img loading="lazy" decoding="async" src={BRAND_MARK} alt="" width={56} height={56} className="relative mx-auto block rounded-full opacity-70" />
      <p className="relative mt-4 font-display text-[24px] uppercase leading-none">{title}</p>
      {detail ? <div className="relative mt-2 text-[13px] text-muted-foreground">{detail}</div> : null}
      {action ? <div className="relative mt-4 flex justify-center gap-2">{action}</div> : null}
    </div>
  );
}

/** "3 days away" / "tomorrow" / "today" for a YYYY-MM-DD key. */
export function daysAway(dateKey: string, today: string) {
  const [y, m, d] = dateKey.split("-").map(Number), [ty, tm, td] = today.split("-").map(Number);
  const a = Date.UTC(y ?? 0, (m ?? 1) - 1, d ?? 1), b = Date.UTC(ty ?? 0, (tm ?? 1) - 1, td ?? 1);
  const n = Math.round((a - b) / 86_400_000);
  if (n <= 0) return "today";
  if (n === 1) return "tomorrow";
  return `${n} days away`;
}
