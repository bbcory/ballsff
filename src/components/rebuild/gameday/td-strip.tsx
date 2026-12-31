/**
 * A touchdown, said out of the way of the men who dance for it: the word in a slim strip under the score, gone after a second, and everything there is to read
 * (who, the extra point, the drive so far, his grade) small at the bottom left, beside the button that goes on. The big banner lay right over their faces.
 */
import { useEffect, useState, type ReactNode } from "react";
import { arcadeFootball } from "@/components/rebuild/athlete/football-set";
import type { PlayResult } from "@/lib/rebuild/play/sim";
import { bannerTone, headlineOf } from "./practice";

/** Said that way: a touchdown, in the new look. */
export const saidLow = (r: PlayResult | null | undefined): boolean => !!r?.td && arcadeFootball();
/** How long the word stays (ms). */
export const STRIP = 1000;

export function TouchdownStrip({ r, def, word, children }: { r: PlayResult; def?: boolean | undefined; /** Something else than what the down is called (a try for two). */ word?: string | undefined; children?: ReactNode }) {
  const [on, setOn] = useState(true);
  useEffect(() => {
    const t = setTimeout(() => setOn(false), STRIP);
    return () => clearTimeout(t);
  }, [r]);
  return (
    <>
      <div className="mt-1 flex justify-center" role="status">
        <span className={`jp-result font-display text-[1.25rem] uppercase leading-none transition-opacity duration-200 ${on ? "opacity-100" : "opacity-0"} ${bannerTone(r, def)}`}>{word ?? headlineOf(r)}</span>
      </div>
      {/* (The picture lies sideways however the phone is held, sideways.tsx; the button has the right half of it, play-field.tsx.) */}
      <div
        className="absolute flex flex-col items-start gap-1 text-left"
        style={{ left: "calc(0.625rem + var(--side-l, 0px))", bottom: "calc(0.6rem + var(--safe-bottom, 0px))", maxWidth: "calc(100% - min(440px, 54%) - 1.75rem - var(--side-l, 0px) - var(--side-r, 0px))" }}
      >
        {children}
      </div>
    </>
  );
}
