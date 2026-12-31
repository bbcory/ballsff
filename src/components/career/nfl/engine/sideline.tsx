/**
 * Career · Football, arcade look: the few seconds he is off the field. First why (the coach tells him as he comes off), then the
 * plays as they went by, how the man in for him did, and he is back on. Everything is the engine's own play list (session.ts `Sat`).
 * Short: a couple of seconds for a snap or two, eight at most, and one tap puts him back in. Basketball's bench (bench-over.tsx) is
 * the same idea for longer sits.
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { gameBuzz } from "@/lib/buzz";
import type { Sat } from "@/lib/career/nfl/engine/session";
import { WALK } from "@/lib/career/nfl/engine/walkoff";
import { isPaused } from "@/components/rebuild/gameday/sideways";
import { small } from "@/components/rebuild/gameday/small";

/** Seconds: a moment to read why, then the plays, then a breath. */
export const sidelineSeconds = (sat: Sat) => Math.min(8, 1.9 + sat.lines.length * 0.75 + 0.9);
/** How many of the plays have gone by. */
export const sidelineLines = (sat: Sat, t: number) => Math.max(0, Math.min(sat.lines.length, Math.floor((t - 1.9) / ((sidelineSeconds(sat) - 2.8) / Math.max(1, sat.lines.length))) + 1));

const clock = (s: number) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s)) % 60).padStart(2, "0")}`;

export function Sideline({ sat, first, empty, bug, onBack }: {
  sat: Sat;
  /** He hasn't been on yet today. */
  first: boolean;
  /** Nothing to see behind this (no play of his yet): a plain dark screen, not the next formation with him already in it. */
  empty: boolean;
  /** The scoreboard as it stood at a play that has gone by (null = when he came off). */
  bug: (at: Sat["lines"][number] | null) => ReactNode;
  onBack: () => void;
}) {
  // (He comes off first, and only then is he on the sideline. A tap goes straight back in from either.)
  const wait = sat.walk ? WALK : 0;
  const [t, setT] = useState(-wait);
  const at = useRef(-wait);
  const back = useRef(onBack);
  back.current = onBack;
  const T = sidelineSeconds(sat);
  useEffect(() => {
    let id = 0;
    let was = performance.now();
    let gone = false;
    const go = (now: number) => {
      if (!isPaused()) at.current += Math.min(0.1, Math.max(0, (now - was) / 1000));
      was = now;
      setT(at.current);
      if (at.current >= T) {
        if (!gone) back.current();
        gone = true;
        return;
      }
      id = requestAnimationFrame(go);
    };
    id = requestAnimationFrame(go);
    return () => cancelAnimationFrame(id);
  }, [T]);
  const n = sidelineLines(sat, t);
  const shown = sat.lines.slice(Math.max(0, n - 4), n);
  const last = sat.lines[n - 1];
  return (
    <div
      className={`absolute inset-0 z-30 flex select-none items-end justify-between gap-3 p-3 transition-colors duration-300 ${empty ? "bg-background" : t < 0 ? "" : "bg-background/45"}`}
      role="group"
      aria-label="On the sideline"
      onPointerDown={() => {
        gameBuzz("football", "light");
        at.current = T;
      }}
    >
      <div className="absolute inset-x-0 top-0">{bug(last ?? null)}</div>
      <ul className="grid w-[min(54%,460px)] gap-1" aria-live="off">
        {shown.map((l, k) => (
          <li key={Math.max(0, n - 4) + k} className={`flex items-baseline gap-2 rounded-md bg-background/85 px-2.5 py-1 text-[13px] leading-snug ${k === shown.length - 1 ? "font-bold" : "text-foreground/75"}`}>
            <span className={`shrink-0 ${small("text-[11px]")} font-semibold tabular-nums text-muted-foreground`}>
              Q{l.q} {clock(l.left)}
            </span>
            <span className={`min-w-0 flex-1 truncate ${l.good > 0 ? "text-success" : l.good < 0 ? "text-destructive" : ""}`}>{l.text}</span>
          </li>
        ))}
      </ul>
      <div className="w-[min(42%,330px)] rounded-xl border border-border bg-background/90 p-3">
        <div className={`${small("text-[11px]")} font-bold uppercase tracking-widest text-muted-foreground`}>
          {t < 0 ? "Coming off" : `${first ? "You start on the sideline" : "On the sideline"} · ${sat.snaps} ${sat.snaps === 1 ? "snap" : "snaps"}`}
        </div>
        <div className="mt-1 text-[15px] font-bold leading-snug">{sat.why}</div>
        {t < 0 && sat.relief && (
          <div className="mt-1.5 text-[13px] leading-snug text-muted-foreground">
            <b className="text-foreground">{sat.relief.name}</b> is in for you.
          </div>
        )}
        {n >= sat.lines.length && sat.relief?.line && (
          <div className="mt-1.5 text-[13px] leading-snug text-muted-foreground">
            <b className="text-foreground">{sat.relief.name}</b> in for you: {sat.relief.line}.
          </div>
        )}
        <div className="mt-2 text-[12px] font-semibold text-foreground/80">Tap to go back in</div>
      </div>
    </div>
  );
}
