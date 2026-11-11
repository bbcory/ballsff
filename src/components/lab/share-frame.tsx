import { useEffect, useState, type ReactNode } from "react";
import { useRouterState } from "@tanstack/react-router";
import { Maximize2, X } from "lucide-react";

import { useLabMaybe } from "./lab-context";
import { SCORING_PRESETS } from "@/lib/lab";
import { shareStamp } from "@/lib/share-stamp";

/**
 * Screenshot mode for Lab pages. The same content (no remount, filters kept)
 * fills the screen with the app's bars hidden, a title, a BB Sports stamp
 * (week, scoring, date) and the page address at the bottom. Buttons, pickers
 * and toggles marked `share-hide` disappear; sticky filter rows stop sticking.
 */
export function ShareFrame({ title, sub, children, share = true }: { title: string; sub?: ReactNode; children: ReactNode; share?: boolean }) {
  const [full, setFull] = useState(false);
  const lab = useLabMaybe();
  const path = useRouterState({ select: (s) => s.location.pathname });
  useEffect(() => {
    if (!full) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setFull(false); };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", onKey); document.body.style.overflow = prev; };
  }, [full]);

  const stamp = shareStamp({
    week: lab?.pool?.week ?? null,
    scoring: lab?.league?.name ?? SCORING_PRESETS.find((p) => p.key === lab?.preset)?.label ?? null,
    date: new Date(),
  });

  return (
    <div
      role={full ? "dialog" : undefined}
      aria-modal={full ? true : undefined}
      aria-label={full ? `${title} full screen` : undefined}
      className={full ? "share-mode fixed inset-0 z-[100] overflow-y-auto overscroll-contain bg-background animate-in fade-in-0 duration-200" : undefined}
      style={full ? { paddingTop: "max(env(safe-area-inset-top), 12px)", paddingBottom: "max(env(safe-area-inset-bottom), 16px)" } : undefined}
    >
      <div className={full ? "mx-auto w-full max-w-3xl px-4" : undefined}>
        <div className="mb-3 flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <h1 className="font-display text-2xl uppercase leading-none">{title}</h1>
            {full ? <p className="mt-1 text-xs font-semibold text-lab">{stamp}</p> : sub ? <p className="mt-1 text-xs text-muted-foreground">{sub}</p> : null}
          </div>
          {share && (full ? (
            <button type="button" onClick={() => setFull(false)} aria-label="Close full screen" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-border bg-surface-1 opacity-60">
              <X className="h-5 w-5" />
            </button>
          ) : (
            <button type="button" onClick={() => setFull(true)} aria-label="Full screen for a screenshot" title="Full screen" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-border bg-surface-1 text-muted-foreground">
              <Maximize2 className="h-4 w-4" />
            </button>
          ))}
        </div>
        {children}
        {full && <p className="mt-4 border-t border-border pt-3 text-center text-[11px] font-semibold tracking-wide text-muted-foreground">BB SPORTS · bbsports.app{path}</p>}
      </div>
    </div>
  );
}
