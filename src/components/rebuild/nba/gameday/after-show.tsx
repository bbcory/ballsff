/**
 * The winners' moment is seen to its end before the last card (NEVER-CUT-OFF.md): nothing lies over the floor for a few seconds, a tap skips, and then
 * the card slides in over the right third; the picture slides the men into the other two (court3d.ts `shift`). New look only; the old one is as it was.
 */
import { useEffect, useState, type ReactNode } from "react";
import { arcadeOn } from "@/lib/rebuild/arcade";
import "./after-show.css";

export function AfterShow({ ms = 3200, children }: { ms?: number; children: ReactNode }) {
  const [shows] = useState(arcadeOn);
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (!shows) return;
    const t = window.setTimeout(() => setDone(true), ms);
    return () => window.clearTimeout(t);
  }, [shows, ms]);
  if (!shows) return <>{children}</>;
  if (!done) return <button type="button" aria-label="Skip to the final score" onClick={() => setDone(true)} className="after-show absolute inset-0 z-30" />;
  return <div className="after-show after-side">{children}</div>;
}
