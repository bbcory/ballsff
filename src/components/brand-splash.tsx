import { Shield } from "lucide-react";

import { APP_NAME } from "@/lib/app-config";
import { SportGlyph } from "@/components/live/sport-glyph";
import { useDesignMode } from "@/components/design-mode";
import { PremiumRouteLoading, PremiumSplash } from "@/components/loading";

const SPORTS = ["nfl", "nba", "mlb", "nhl", "soccer"] as const;

/**
 * Branded loading scene — shown wherever the app has nothing to show yet
 * (before the start chooser resolves, before sign-in redirect, etc.).
 * Rich enough to feel like the product, light enough to load instantly.
 */
export function BrandSplash() {
  const premium = useDesignMode() === "premium";
  if (premium) return <PremiumSplash />;
  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-background">
      {/* Field backdrop: faint yard lines with hash marks */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2"
        style={{
          height: "58vh",
          backgroundImage:
            "repeating-linear-gradient(to bottom, transparent 0px, transparent 47px, var(--border) 47px, var(--border) 48px)",
          maskImage: "radial-gradient(ellipse 70% 60% at 50% 50%, black 0%, transparent 75%)",
          WebkitMaskImage: "radial-gradient(ellipse 70% 60% at 50% 50%, black 0%, transparent 75%)",
          opacity: 0.55,
        }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-1/2 h-px -translate-y-1/2"
        style={{
          backgroundImage:
            "repeating-linear-gradient(to right, transparent 0px, transparent 46px, var(--border) 46px, var(--border) 47px)",
          maskImage: "radial-gradient(ellipse 75% 100% at 50% 50%, black 0%, transparent 70%)",
          WebkitMaskImage: "radial-gradient(ellipse 75% 100% at 50% 50%, black 0%, transparent 70%)",
          opacity: 0.7,
        }}
      />
      {/* Center glow behind the mark */}
      <div
        aria-hidden
        className="pointer-events-none absolute h-64 w-64 rounded-full"
        style={{ background: "radial-gradient(circle, var(--primary) 0%, transparent 65%)", opacity: 0.1 }}
      />

      <div className="relative flex flex-col items-center px-6">
        <span className="bb-splash-mark flex h-16 w-16 items-center justify-center rounded-2xl border border-border bg-surface-2 shadow-[var(--shadow-glow)]">
          <Shield className="h-8 w-8 text-primary" />
        </span>

        <h1 className="mt-4 font-display text-4xl uppercase leading-none tracking-wide">
          {APP_NAME}
        </h1>
        <p className="mt-1.5 text-[10px] font-semibold uppercase tracking-[0.3em] text-muted-foreground">
          Fantasy · Live Scores · More
        </p>

        <div className="mt-6 flex items-center gap-4">
          {SPORTS.map((sport, i) => (
            <span key={sport} className="bb-splash-glyph" style={{ animationDelay: `${i * 0.42}s` }}>
              <SportGlyph sport={sport} className="h-6 w-6 text-primary" />
            </span>
          ))}
        </div>

        <div className="bb-splash-bar mt-8 h-1 w-44 overflow-hidden rounded-full bg-surface-2">
          <div className="bb-splash-bar-fill h-full w-1/3 rounded-full bg-primary" />
        </div>
      </div>
    </div>
  );
}

/**
 * Compact in-place loader for route transitions. Sits inside the page's
 * content area so the top bar, tabs and bottom nav stay visible and tappable
 * while the new screen's data loads — no full-screen takeover.
 */
export function RouteLoading() {
  const premium = useDesignMode() === "premium";
  if (premium) return <PremiumRouteLoading />;
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-4 px-6">
      <span className="bb-splash-mark flex h-11 w-11 items-center justify-center rounded-xl border border-border bg-surface-2">
        <Shield className="h-5 w-5 text-primary" />
      </span>
      <div className="bb-splash-bar h-1 w-32 overflow-hidden rounded-full bg-surface-2">
        <div className="bb-splash-bar-fill h-full w-1/3 rounded-full bg-primary" />
      </div>
    </div>
  );
}
