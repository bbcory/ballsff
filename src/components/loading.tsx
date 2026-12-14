/**
 * Shared loading pieces. Premium gets the gold bezel mark, a metal shimmer
 * bar and a thin progress line at the top of the screen during navigation;
 * Classic keeps its original shield loader (see brand-splash.tsx).
 */
import { useEffect, useState, type ReactNode } from "react";
import { useRouterState } from "@tanstack/react-router";

import { BRAND_MARK } from "@/lib/brand";
import { useDesignMode } from "@/components/design-mode";
import { cn } from "@/lib/utils";

/** Gold bezel mark with a soft pulse; the centerpiece of every premium loader. */
export function LoadingMark({ size = 56, className }: { size?: number; className?: string }) {
  return (
    <span className={cn("bb-load-mark relative inline-flex shrink-0 items-center justify-center rounded-full", className)} style={{ width: size, height: size }}>
      <img decoding="async" src={BRAND_MARK} alt="" width={size} height={size} className="relative block rounded-full" draggable={false} />
    </span>
  );
}

/** A thin metal bar with a sheen sweeping across it. */
export function LoadingBar({ className }: { className?: string }) {
  return (
    <span className={cn("bb-load-bar block h-[3px] w-40 overflow-hidden rounded-full", className)} aria-hidden>
      <span className="bb-load-bar-fill block h-full w-1/2 rounded-full" />
    </span>
  );
}

/** Small gold ring spinner for inline use. */
export function Spinner({ className }: { className?: string }) {
  return <span className={cn("bb-spinner inline-block h-4 w-4 shrink-0 rounded-full", className)} aria-hidden />;
}

/**
 * "Loading your matchup…" as a line with a spinner. Fades in after a short
 * delay so quick loads never flash a loader. Drop-in for a <p> of text.
 */
export function LoadingLine({ children, className, delay = 150 }: { children: ReactNode; className?: string; delay?: number }) {
  const [shown, setShown] = useState(delay === 0);
  useEffect(() => {
    if (delay === 0) return;
    const t = setTimeout(() => setShown(true), delay);
    return () => clearTimeout(t);
  }, [delay]);
  return (
    <p role="status" aria-live="polite" className={cn("bb-loading-line flex items-center gap-2.5", className?.includes("text-center") && "justify-center", shown ? "bb-loading-line-in" : "opacity-0", className)}>
      <Spinner />
      <span className="min-w-0">{children}</span>
    </p>
  );
}

/**
 * Full-screen branded loader for the moments the app has nothing to show yet.
 * It is drawn exactly like the native app's splash (centered mark on black),
 * so a cold launch reads as one continuous screen: native splash → this → the
 * start screen, which this fades into. The wordmark and bar only appear if the
 * wait drags on past a second.
 */
const SPLASH_EVENT = "bb:splash-hidden";

export function PremiumSplash({ tagline = "Scores · Fantasy · The Lab" }: { tagline?: string }) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setSlow(true), 1100);
    return () => { clearTimeout(t); window.dispatchEvent(new Event(SPLASH_EVENT)); };
  }, []);
  return (
    <div className="bb-splash-premium relative flex min-h-screen flex-col items-center justify-center overflow-hidden" style={{ background: "#08080A" }}>
      <div aria-hidden className={cn("bb-splash-glow pointer-events-none absolute left-1/2 top-1/2 h-[520px] w-[520px] -translate-x-1/2 -translate-y-1/2 rounded-full transition-opacity duration-700", slow ? "opacity-100" : "opacity-0")} />
      <div className="relative flex flex-col items-center px-6">
        <LoadingMark size={112} className={slow ? "" : "[animation:none]"} />
        <div className={cn("flex flex-col items-center transition-opacity duration-500", slow ? "opacity-100" : "opacity-0")}>
          <h1 className="mt-6 font-display text-[40px] uppercase leading-none tracking-[0.08em]">
            BB <span className="bb-metal-text">Sports</span>
          </h1>
          <p className="mt-2 text-[10.5px] font-semibold uppercase tracking-[0.34em] text-muted-foreground">{tagline}</p>
          <LoadingBar className="mt-9 w-44" />
        </div>
      </div>
    </div>
  );
}

/**
 * Mounted once at the root: when a splash leaves, this paints a copy over the
 * new screen and fades it out, so the start screen appears underneath instead
 * of cutting in. Premium only.
 */
export function SplashHandoff() {
  const premium = useDesignMode() === "premium";
  const [fading, setFading] = useState(false);
  useEffect(() => {
    const on = () => { setFading(true); const t = setTimeout(() => setFading(false), 420); return () => clearTimeout(t); };
    window.addEventListener(SPLASH_EVENT, on);
    return () => window.removeEventListener(SPLASH_EVENT, on);
  }, []);
  if (!premium || !fading) return null;
  return (
    <div aria-hidden className="bb-splash-handoff pointer-events-none fixed inset-0 z-[300] flex items-center justify-center" style={{ background: "#08080A" }}>
      <img decoding="async" src={BRAND_MARK} alt="" width={112} height={112} className="rounded-full" />
    </div>
  );
}

/** In-place loader for route transitions (top bar and nav stay usable). */
export function PremiumRouteLoading() {
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-5 px-6">
      <LoadingMark size={52} />
      <LoadingBar className="w-32" />
    </div>
  );
}

/**
 * Thin gold line along the very top of the screen while a navigation is
 * loading, so the app never feels frozen between taps. Premium only.
 */
export function NavProgress() {
  const premium = useDesignMode() === "premium";
  const pending = useRouterState({ select: (s) => s.status === "pending" });
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    // Show only when a navigation takes a beat; vanish right away when done.
    if (!pending) { setVisible(false); return; }
    const t = setTimeout(() => setVisible(true), 120);
    return () => clearTimeout(t);
  }, [pending]);
  if (!premium || !visible) return null;
  return (
    <div className="bb-nav-progress pointer-events-none fixed inset-x-0 top-0 z-[200] h-[3px]" aria-hidden style={{ top: "var(--safe-top, 0px)" }}>
      <span className="bb-nav-progress-fill block h-full" />
    </div>
  );
}
