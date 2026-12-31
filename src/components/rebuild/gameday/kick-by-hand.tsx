/**
 * The kick by hand on the screen: the right half of the screen pulls, like the throw. Once the pull is real a ring closes on
 * the ball; let go as it gets there. The line shows where it goes, its length how hard. "Sim it" hands it to the coach's kicker.
 */
import { useEffect, useRef, useState } from "react";

import { haptic } from "@/lib/haptics";
import { pullOf, RING, type Pull } from "@/lib/rebuild/play/kick-hand";
import { kicksTaken, ringTime, tookKick, type KickKind } from "@/lib/rebuild/play/kick-prefs";
import { KickCard } from "./kick-words";
import { pullClock } from "./pull-clock";
import { isPaused, localDelta, localXY } from "./sideways";

/** How long the pull waits for the field (seconds). Slowed four times, a game opened right at a kick took up to eleven here. After this there won't be one: the pull all the same. */
export const FIELD_WAIT = 30;
/** Till the field is there. Nobody has to wait for it: the kicker can take this one. */
export function FieldComing({ onSim }: { onSim: () => void }) {
  return (
    <>
      <div role="status" className="pointer-events-none absolute inset-0 flex items-center justify-center">
        <span className="rounded-2xl bg-background/85 px-4 py-2 text-base font-semibold">Loading the field…</span>
      </div>
      <button type="button" onClick={onSim} className="absolute bottom-[calc(1rem+var(--safe-bottom,0px))] left-4 h-12 rounded-xl bg-background/85 px-5 text-sm font-semibold">
        Sim it
      </button>
    </>
  );
}

export function KickByHand({
  kind,
  title,
  note,
  room,
  onWindup,
  onKick,
  onLost,
  onSim,
  choices,
  choice,
  onChoose,
}: {
  /** A punt's (later a kickoff's) kinds: picked before the pull, along the bottom. */
  choices?: readonly (readonly [string, string])[] | undefined;
  choice?: string | undefined;
  onChoose?: ((c: string) => void) | undefined;
  kind: KickKind;
  /** "47-yard field goal", "Extra point". */
  title: string;
  /** Under it, before the pull: whether he can get there from here. */
  note?: string | undefined;
  /** How far off the middle it may go (kick-hand.ts handWindow): the less, the smaller the ring on the ball. */
  room?: number | undefined;
  /** The pull is real: the foot meets the ball in RING.time seconds. */
  onWindup?: (() => void) | undefined;
  onKick: (pull: Pull) => void;
  /** The phone took the pull away (a call, the app to the back) or the pause menu came up in the middle of it: it starts over. */
  onLost: () => void;
  onSim: () => void;
}) {
  const down = useRef<{
    id: number;
    x: number;
    y: number;
    dx: number;
    dy: number;
    /** The pull is real, and how long for (seconds, pull-clock.ts). */
    since: number;
    held: number;
    full: number;
  } | null>(null);
  const small = room === undefined ? 14 : Math.max(5, Math.min(14, 4 + room * 26));
  const ring = useRef<SVGCircleElement | null>(null);
  const line = useRef<SVGLineElement | null>(null);
  const [wound, setWound] = useState(false);
  const done = useRef(false);
  // (The first few kicks the ring is slower; the run-up still takes RING.time, so it starts that much after the pull.)
  const [time] = useState(() => ringTime(kicksTaken()));
  const [first] = useState(() => kicksTaken() === 0);
  const running = useRef(false);
  /** When the ring was last drawn. */
  const drawn = useRef(0);
  const run = () => {
    if (running.current) return;
    running.current = true;
    onWindup?.();
  };

  const sim = () => {
    if (done.current) return;
    done.current = true;
    down.current = null;
    onSim();
  };
  const let_go = () => {
    const d = down.current;
    down.current = null;
    if (!d || done.current) return;
    // (Not pulled far enough to be a kick: nothing has happened.)
    if (!d.since) return;
    done.current = true;
    haptic("medium");
    run();
    tookKick();
    // (By the ring as he saw it: where it was drawn last, and the moment since.)
    onKick(pullOf(d.dx, d.dy, d.full, d.held + Math.min(1 / 30, Math.max(0, (performance.now() - drawn.current) / 1000)), time));
  };
  const lose = () => {
    const d = down.current;
    down.current = null;
    if (!d?.since || done.current) return;
    done.current = true;
    onLost();
  };
  const losing = useRef(lose);
  losing.current = lose;
  useEffect(() => {
    const gone = () => document.hidden && losing.current(), away = () => losing.current();
    document.addEventListener("visibilitychange", gone);
    window.addEventListener("pagehide", away);
    return () => (document.removeEventListener("visibilitychange", gone), window.removeEventListener("pagehide", away));
  }, []);

  useEffect(() => {
    let raf = 0, last = performance.now();
    const clock = pullClock();
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const step = clock((now - last) / 1000);
      last = drawn.current = now;
      if (isPaused()) return losing.current();
      const d = down.current;
      if (!d?.since || !ring.current) return;
      // (The first step only from when the pull was real.)
      d.held += d.held ? step : Math.min(step, Math.max(0.001, (now - d.since) / 1000));
      const held = d.held;
      ring.current.setAttribute("r", String(Math.max(small, small + (1 - held / time) * (70 - small))));
      if (held >= time - RING.time) run();
      // (Held past the ball: the foot is through it anyway.)
      if (held > time + RING.over) let_go();
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div
      className="absolute inset-0 select-none"
      style={{ touchAction: "none" }}
      onPointerDown={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        // (A phone held upright has the game lying on its side: the thumb is read the way the picture is.)
        const [px, , pw, ph] = localXY(e.clientX, e.clientY, r);
        if (down.current || done.current || px < pw / 2) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        down.current = {
          id: e.pointerId,
          x: e.clientX,
          y: e.clientY,
          dx: 0,
          dy: 0,
          since: 0,
          held: 0,
          full: Math.max(80, Math.min(150, ph * 0.28)),
        };
      }}
      onPointerMove={(e) => {
        const d = down.current;
        if (!d || d.id !== e.pointerId) return;
        [d.dx, d.dy] = localDelta(e.clientX - d.x, e.clientY - d.y);
        if (!d.since && d.dy > d.full * RING.start) {
          d.since = performance.now();
          setWound(true);
          haptic("light");
        }
        // The slingshot: the ball goes opposite to the thumb.
        line.current?.setAttribute("x2", `${50 - (d.dx / d.full) * 14}%`);
        line.current?.setAttribute(
          "y2",
          `${66 - (Math.max(0, Math.min(d.dy, d.full)) / d.full) * 34}%`,
        );
      }}
      // (Only the thumb that pulls: another finger lifting, on "Sim it" too, kicked the ball away early.)
      onPointerUp={(e) => e.pointerId === down.current?.id && let_go()}
      onPointerCancel={(e) => e.pointerId === down.current?.id && lose()}
    >
      <svg
        className="pointer-events-none absolute inset-0 h-full w-full text-foreground"
        aria-hidden
      >
        <line
          ref={line}
          x1="50%"
          y1="66%"
          x2="50%"
          y2="66%"
          stroke="currentColor"
          strokeWidth={3}
          strokeDasharray="4 8"
          opacity={wound ? 0.9 : 0}
        />
        <circle
          cx="50%"
          cy="66%"
          r={small}
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          opacity={0.6}
        />
        <circle
          ref={ring}
          cx="50%"
          cy="66%"
          r={70}
          fill="none"
          className="text-primary"
          stroke="currentColor"
          strokeWidth={5}
          opacity={wound ? 1 : 0}
        />
      </svg>
      <div className="pointer-events-none absolute inset-x-0 top-3 flex flex-col items-center gap-2 px-3">
        <span className="rounded-2xl bg-background/85 px-4 py-2 text-center">
          <span className="block font-display text-xl">{title}</span>
          {note && !wound && <span className="block text-base font-semibold">{note}</span>}
        </span>
        {/* (Gone the moment the pull counts: it hid the uprights being aimed at.) */}
        {!wound && <KickCard kind={kind} />}
      </div>
      {first && !wound && (
        <div className={`pointer-events-none absolute right-0 flex w-1/2 justify-center ${choices ? "bottom-[calc(5.5rem+var(--safe-bottom,0px))]" : "bottom-[calc(1.5rem+var(--safe-bottom,0px))]"}`}>
          <span className="rounded-2xl bg-background/90 px-5 py-3 text-center font-display text-3xl leading-tight">
            <span className="block">Pull back here.</span>
            <span className="block">Let go on the ball.</span>
          </span>
        </div>
      )}
      {choices && !wound && (
        <div className="absolute bottom-[calc(1rem+var(--safe-bottom,0px))] left-1/2 flex -translate-x-1/2 gap-2">
          {choices.map(([id, name]) => (
            <button
              key={id}
              type="button"
              aria-pressed={id === choice}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => onChoose?.(id)}
              className={`h-12 rounded-xl px-4 text-sm font-semibold ${id === choice ? "bg-primary text-primary-foreground" : "bg-background/85"}`}
            >
              {name}
            </button>
          ))}
        </div>
      )}
      <button
        type="button"
        onPointerDown={(e) => e.stopPropagation()}
        // (With the other thumb in the middle of a pull: a second finger never makes a click.)
        onPointerUp={(e) => {
          e.stopPropagation();
          if (down.current) sim();
        }}
        onClick={sim}
        className="absolute bottom-[calc(1rem+var(--safe-bottom,0px))] left-4 h-12 rounded-xl bg-background/85 px-5 text-sm font-semibold"
      >
        Sim it
      </button>
    </div>
  );
}
