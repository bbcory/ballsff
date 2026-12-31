/**
 * Career · Basketball — the few seconds while the ball is dead: a timeout, the end of a quarter, him and his man changing places.
 * The arcade court shows it (bench-show.ts `cutShow`); this is the horn, one line of why, and the tap that skips it. Without the
 * 3D scene it is the same line over the floor, for a shorter time.
 */
import { useEffect, useRef } from "react";
import { gameBuzz } from "@/lib/buzz";
import { hoopSfx, setGameSound, sfx } from "@/components/rebuild/gameday/sound";
import { soundKept } from "@/lib/buzz";
import { isPaused } from "@/components/rebuild/gameday/sideways";
import { CUT } from "@/components/rebuild/nba/gameday/bench-show";
import { readFor } from "@/components/rebuild/gameday/read-time";
import { arcadeOn } from "@/lib/rebuild/arcade";

export interface CutWords {
  k: "out" | "in" | "timeout" | "break";
  title: string;
  text: string;
  small?: string | undefined;
}

export function CutOver({ cut, live, tick, onDone }: { cut: CutWords; live: boolean | null; tick: (t: number) => void; onDone: () => void }) {
  const done = useRef(false);
  const end = useRef(onDone);
  end.current = onDone;
  const say = useRef(tick);
  say.current = tick;
  const seen = useRef(live);
  seen.current = live;
  const over = () => {
    if (done.current) return;
    done.current = true;
    end.current();
  };
  // (Basketball's own Sound switch: no court may have been up yet to say it.)
  useEffect(() => void (arcadeOn() && setGameSound(soundKept("hoops"))), []);
  useEffect(() => {
    // The table's horn for a change or a timeout, the whistle for him going in.
    if (cut.k === "in") sfx.whistle();
    else hoopSfx.horn();
    let id = 0;
    let was = performance.now();
    let t = 0;
    const go = (now: number) => {
      if (!isPaused() && seen.current !== null) t += Math.min(0.1, Math.max(0, (now - was) / 1000));
      was = now;
      say.current(t);
      // (Never gone before it can be read; a tap still skips it.)
      const stands = seen.current ? CUT[cut.k] : Math.min(2, CUT[cut.k]);
      if (t >= (arcadeOn() ? Math.max(stands, readFor(`${cut.title} ${cut.text}`)) : stands)) return over();
      id = requestAnimationFrame(go);
    };
    id = requestAnimationFrame(go);
    return () => cancelAnimationFrame(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <button
      type="button"
      aria-label={`${cut.title}. ${cut.text} Tap to go on.`}
      className="absolute inset-0 z-20 flex select-none flex-col items-center justify-end pb-6 text-center"
      onPointerDown={() => {
        gameBuzz("hoops", "light");
        over();
      }}
    >
      <span className="max-w-[80%] rounded-lg border border-border bg-background/90 px-5 py-3">
        <span className="block font-display text-[1.9rem] leading-none">{cut.title}</span>
        <span className="mt-1.5 block text-[14px] font-semibold leading-snug">{cut.text}</span>
        {cut.small && <span className="mt-1 block text-[12px] leading-snug text-muted-foreground">{cut.small}</span>}
      </span>
    </button>
  );
}
