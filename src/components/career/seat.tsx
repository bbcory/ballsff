/**
 * Career — between choosing how to play and the game itself (arcade look): the ride there (ride.tsx) while his seat is got ready, then his seat
 * (seat3d.ts). A tap goes on at once, on either. A phone that isn't ready with it in the time the ride takes goes straight on to the game, as before.
 */
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { GameAsk } from "@/lib/career/contract";
import type { RideMessage } from "@/lib/career/tale/ride";
import { Ride } from "./ride";
import type { SeatScene } from "./seat3d";

/** The ride is seen at least this long, so that it isn't a flash. */
const RIDE = 1300;

export function RideAndSeat({ ask, message, onDone }: { ask: GameAsk; /** On the way a message comes: the seat waits until he has put the phone away. */ message?: RideMessage | undefined; onDone: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<SeatScene | null>(null);
  const [there, setThere] = useState(false);
  const [says, setSays] = useState<{ line: string; x: number; y: number } | null>(null);
  const light = useRef<HTMLSpanElement>(null);
  const done = useRef(onDone);
  done.current = onDone;
  const went = useRef(false);
  /** The seat, built and held while he still reads. */
  const held = useRef<SeatScene | null>(null);
  const show = useRef<(s: SeatScene) => void>(() => undefined);
  const go = () => {
    if (went.current) return;
    went.current = true;
    scene.current?.dispose();
    scene.current = null;
    done.current();
  };
  useEffect(() => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    let gone = false;
    show.current = (s) => {
      scene.current = s;
      s.onSay = (line, x, y) => setSays(line ? { line, x, y } : null);
      s.onLight = (k) => light.current && (light.current.style.opacity = String(k));
      s.onEnd = go;
      setThere(true);
      s.size();
      s.start();
    };
    const began = performance.now();
    void import("./seat3d")
      .then((m) => (gone || !canvas.current ? null : m.SeatScene.make(canvas.current, ask, () => gone || went.current)))
      .then(async (s) => {
        if (!s) return;
        await new Promise((ok) => setTimeout(ok, Math.max(0, RIDE - (performance.now() - began))));
        if (gone || went.current) return s.dispose();
        if (message) held.current = s;
        else show.current(s);
      })
      .catch(() => undefined);
    const size = () => scene.current?.size();
    window.addEventListener("resize", size);
    return () => {
      gone = true;
      window.removeEventListener("resize", size);
      scene.current?.dispose();
      held.current?.dispose();
      scene.current = held.current = null;
    };
  }, [ask]);
  return (
    <>
      {createPortal(
        <button type="button" onClick={go} data-seat={there ? "on" : "off"} className="rebuild gmd cr-shell !block overflow-hidden !p-0" style={{ opacity: there ? 1 : 0, pointerEvents: there ? "auto" : "none" }} aria-hidden={!there} tabIndex={there ? 0 : -1} aria-label="Your seat before the game. Go to the game">
          <canvas ref={canvas} className="absolute inset-0 h-full w-full" />
          {says && (
            <span className="absolute max-w-[15rem] -translate-x-1/2 -translate-y-full rounded-2xl bg-foreground px-4 py-2.5 text-left text-[17px] font-bold leading-tight text-background" style={{ left: `clamp(8.5rem, ${says.x * 100}%, calc(100% - 8.5rem))`, top: `max(5.5rem, ${says.y * 100}%)` }}>
              {says.line}
            </span>
          )}
          <span className="absolute inset-x-0 text-center text-[13px] text-muted-foreground" style={{ bottom: "max(14px, env(safe-area-inset-bottom))" }}>
            Tap to go
          </span>
          <span ref={light} className="pointer-events-none absolute inset-0 bg-background opacity-0" />
        </button>,
        document.body,
      )}
      {!there && (
        <Ride
          ask={ask}
          message={message}
          onDone={() => {
            const s = held.current;
            held.current = null;
            if (message && s) show.current(s);
            else go();
          }}
        />
      )}
    </>
  );
}
