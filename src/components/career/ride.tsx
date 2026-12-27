/**
 * Career — the ride to the game and his seat (arcade look): between choosing how to play and the game itself, a couple of seconds that say where he is
 * going and where he sits when he gets there. A tap goes on at once. Pictures only: it changes nothing about the game.
 */
import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import type { GameAsk } from "@/lib/career/contract";

/** How long it takes if he doesn't tap. */
const LONG = 2800;

export function Ride({ ask, onDone }: { ask: GameAsk; onDone: () => void }) {
  const done = useRef(onDone);
  done.current = onDone;
  const went = useRef(false);
  const go = () => {
    if (went.current) return;
    went.current = true;
    done.current();
  };
  useEffect(() => {
    const t = window.setTimeout(go, LONG);
    return () => window.clearTimeout(t);
  }, []);
  const { starter, share } = ask.role;
  // The bench, from the coach's end: a starter sits beside him, a deep man down at the far end.
  const SEATS = 7;
  const seat = starter ? 0 : Math.min(SEATS - 1, 1 + Math.round((1 - Math.max(0, Math.min(1, share))) * (SEATS - 2)));
  const where = ask.home ? "Home game" : `At the ${ask.them.name}`;
  return createPortal(
    <button type="button" onClick={go} className="rebuild gmd cr-shell !justify-center gap-6 overflow-hidden" aria-label={`${where}. ${starter ? "You're starting." : "You're on the bench."} Go to the game`} style={{ "--cr-c": ask.us.c } as React.CSSProperties}>
      <style>{`
        @keyframes cr-ride-in { from { transform: translateX(-70vw) } 45% { transform: translateX(0) } to { transform: translateX(8px) } }
        @keyframes cr-ride-road { to { background-position-x: -96px } }
        @keyframes cr-ride-seat { from { transform: scale(1.6); opacity: 0 } to { transform: scale(1); opacity: 1 } }
        @media (prefers-reduced-motion: reduce) { .cr-ride * { animation: none !important } }
      `}</style>
      <span className="cr-ride flex w-full max-w-sm flex-col items-center gap-6">
        <span className="font-display text-[2rem] leading-none">{where}</span>
        <span className="block w-full" aria-hidden>
          <span className="relative mx-auto block h-20 w-44" style={{ animation: "cr-ride-in 2.4s ease-out both" }}>
            <span className="absolute inset-x-0 bottom-3 top-0 rounded-2xl" style={{ background: ask.us.c }} />
            <span className="absolute left-3 right-10 top-3 flex justify-between">
              {[0, 1, 2, 3].map((i) => (
                <span key={i} className="h-6 w-6 rounded-md bg-background/85" />
              ))}
            </span>
            <span className="absolute right-2 top-3 h-9 w-6 rounded-md bg-background/85" />
            <span className="absolute bottom-0 left-6 h-7 w-7 rounded-full border-4 border-muted-foreground bg-background" />
            <span className="absolute bottom-0 right-6 h-7 w-7 rounded-full border-4 border-muted-foreground bg-background" />
          </span>
          <span className="mt-1 block h-1.5 w-full" style={{ background: "repeating-linear-gradient(90deg, var(--muted-foreground) 0 48px, transparent 48px 96px)", animation: "cr-ride-road 0.45s linear infinite" }} />
        </span>
        <span className="flex w-full items-end justify-center gap-1.5 border-b-4 border-muted-foreground pb-1" aria-hidden>
          {Array.from({ length: SEATS }, (_, i) => (
            <span
              key={i}
              className={`grid h-11 flex-1 place-items-center rounded-t-lg text-[15px] font-black ${i === seat ? "" : "bg-muted"}`}
              style={i === seat ? { background: ask.us.c, color: ask.us.c2, animation: "cr-ride-seat 0.4s 1.1s ease-out both" } : undefined}
            >
              {i === seat ? ask.player.num : ""}
            </span>
          ))}
        </span>
        <span className="text-[18px] font-semibold">{starter ? "Your spot: next to coach. You're starting." : share > 0.3 ? "Your spot: on the bench. You're first in." : "Your spot: the end of the bench. Be ready."}</span>
        <span className="text-[13px] text-muted-foreground">Tap to go</span>
      </span>
    </button>,
    document.body,
  );
}
