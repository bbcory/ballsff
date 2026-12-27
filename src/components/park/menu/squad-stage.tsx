/**
 * Your squad standing there in their clothes: three of the game's own arcade players side by side, breathing, on one canvas you can see
 * through. A spot nobody has yet stands in the dark. Each man is a third of the width, so a screen can put names under them.
 */
import { useEffect, useRef, useState } from "react";
import type { Outfit } from "@/components/park/clothes/wear";
import type { LookPatch } from "@/lib/rebuild/nba/play/appearance";

export interface StageMan {
  /** Who he is: a made-up look comes from it when he has none of his own. */
  id: string;
  ht: number;
  wt: number;
  look?: LookPatch | undefined;
  outfit?: Outfit | undefined;
  num?: string;
  /** Not here yet. */
  dark?: boolean;
}

export function SquadStage({ men, label, className = "" }: { men: readonly StageMan[]; label: string; className?: string }) {
  const place = useRef<HTMLDivElement>(null);
  const stage = useRef<{ show(m: readonly StageMan[]): void; stop(): void; broke(on: () => void): void } | null>(null);
  const [failed, setFailed] = useState(false);
  const key = JSON.stringify(men);
  const now = useRef(men);
  now.current = men;
  useEffect(() => {
    const el = place.current;
    if (!el) return;
    let gone = false;
    void import("./squad-stage-view")
      .then(({ openStage }) => openStage())
      .then((s) => {
        if (gone) return s.stop();
        stage.current = s;
        s.canvas.className = `block h-full w-full ${className}`;
        s.canvas.setAttribute("role", "img");
        s.canvas.setAttribute("aria-label", label);
        el.replaceChildren(s.canvas);
        // (Men who can't be drawn: the screen stands without them.)
        s.broke(() => {
          if (gone) return;
          stage.current = null;
          s.stop();
          el.replaceChildren();
          setFailed(true);
        });
        s.show(now.current);
      })
      // (A phone that can't draw them still has the names.)
      .catch((e: unknown) => {
        console.error("squad stage", e);
        if (!gone) setFailed(true);
      });
    return () => {
      gone = true;
      stage.current?.stop();
      stage.current = null;
    };
  }, []);
  useEffect(() => stage.current?.show(now.current), [key]);
  return failed ? <div className={className} /> : <div ref={place} className="h-full w-full" />;
}
