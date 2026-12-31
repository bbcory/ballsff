/**
 * Career — between choosing how to play and the game itself (arcade look): the ride there (ride.tsx) while his seat is got ready, then his seat
 * (seat3d.ts). A tap goes on at once, on either. A phone that isn't ready with it in the time the ride takes goes straight on to the game, as before.
 */
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { GameAsk } from "@/lib/career/contract";
import type { RideMessage } from "@/lib/career/tale/ride";
import { Ride } from "./ride";
import { afterFigure, seatLater } from "./figure-drawn";
import type { SeatScene } from "./seat3d";

/**
 * His seat, got ready before he rides there: its paints alone take a phone longer than the ride lasts. One at a time, on a canvas of its own that nobody
 * sees yet, tiny until it is shown. The ride takes it over; if nobody does, it is thrown away.
 */
interface Ahead {
  key: string;
  canvas: HTMLCanvasElement;
  scene: Promise<SeatScene | null>;
  /** Nobody wants it any more. */
  off: boolean;
  /** Somebody waits for it: no more breaks. */
  hurry: boolean;
  /** Everybody sits, only the paints are missing. */
  near: boolean;
}
let ahead: Ahead | null = null;
let drop = 0;
const calm = () => !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
/** What the seat shows of a game: how he plays it changes nothing. */
const keyOf = ({ sport, seed, us, player: p }: GameAsk) => JSON.stringify([sport, seed, us.ab, us.c, us.c2, p.id, p.num, p.last, p.body, p.look, p.gear["home"]]);
const away = (a: Ahead) => {
  a.off = true;
  void a.scene.then((s) => s?.dispose());
};
function getReady(ask: GameAsk, hurry: boolean): Ahead {
  window.clearTimeout(drop);
  const key = keyOf(ask);
  if (ahead?.key === key) {
    ahead.hurry ||= hurry;
    return ahead;
  }
  if (ahead) away(ahead);
  const canvas = document.createElement("canvas");
  canvas.className = "absolute inset-0 h-full w-full";
  const a: Ahead = { key, canvas, off: false, hurry, near: false, scene: Promise.resolve(null) };
  a.scene = import("./seat3d")
    .then((m) => m.SeatScene.make(canvas, ask, () => a.off, { rest: () => (a.hurry ? 0 : 120), near: () => void (a.near = true) }))
    .catch(() => null)
    .then((s) => {
      if (!s) a.near = false;
      return s;
    });
  return (ahead = a);
}

/** On his home page, as soon as the next thing is a game, and while he picks how to play it: his seat is got ready behind the page. */
export function SeatAhead({ ask, soon }: { ask: () => GameAsk; /** He is picking: it is next. */ soon: boolean }) {
  const now = useRef(ask);
  now.current = ask;
  useEffect(() => {
    if (calm()) return;
    const go = () => !document.hidden && getReady(now.current(), soon);
    // (On his home page his own figure is drawn first: both at once on a slow phone, and he waited for both.)
    if (!soon && seatLater()) {
      let t = 0;
      const off = afterFigure(() => (t = window.setTimeout(go, 300)));
      return () => (off(), window.clearTimeout(t));
    }
    // (The page itself first.)
    const t = window.setTimeout(go, soon ? 60 : 700);
    return () => window.clearTimeout(t);
  }, [soon]);
  useEffect(
    () => () => {
      // (The ride takes it over in the same breath; else he has gone somewhere else.)
      window.clearTimeout(drop);
      drop = window.setTimeout(() => {
        if (ahead) away(ahead);
        ahead = null;
      }, 1500);
    },
    [],
  );
  return null;
}

/** The ride is seen at least this long, so that it isn't a flash. */
const RIDE = 1300;

export function RideAndSeat({ ask, message, onDone }: { ask: GameAsk; /** On the way a message comes: the seat waits until he has put the phone away. */ message?: RideMessage | undefined; onDone: () => void }) {
  const stage = useRef<HTMLSpanElement>(null);
  const near = useRef<() => boolean>(() => false);
  const scene = useRef<SeatScene | null>(null);
  const [there, setThere] = useState(false);
  /** He has put the phone away, and his seat is all but there: the last bit of the way. */
  const [walk, setWalk] = useState(false);
  const read = useRef(!message);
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
    if (calm()) return;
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
    // (From here on it is the ride's own: it goes when the ride does.)
    const mine = getReady(ask, true);
    ahead = null;
    stage.current?.replaceChildren(mine.canvas);
    near.current = () => mine.near;
    void mine.scene
      .then(async (s) => {
        if (!s || mine.off || s.lost) return void (mine.near = false);
        s.for(ask);
        await new Promise((ok) => setTimeout(ok, Math.max(0, RIDE - (performance.now() - began))));
        if (gone || went.current) return;
        if (!read.current) held.current = s;
        else show.current(s);
      })
      .catch(() => undefined);
    const size = () => scene.current?.size();
    window.addEventListener("resize", size);
    return () => {
      gone = true;
      window.removeEventListener("resize", size);
      away(mine);
      scene.current = held.current = null;
    };
  }, [ask]);
  return (
    <>
      {createPortal(
        <button type="button" onClick={go} data-seat={there ? "on" : "off"} className="rebuild gmd cr-shell !block overflow-hidden !p-0" style={{ opacity: there ? 1 : 0, pointerEvents: there ? "auto" : "none" }} aria-hidden={!there} tabIndex={there ? 0 : -1} aria-label="Your seat before the game. Go to the game">
          <span ref={stage} className="absolute inset-0" />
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
          key={walk ? "walk" : "ride"}
          message={walk ? undefined : message}
          // With nothing to read it is no step of its own: it only covers until his seat is there.
          rest={walk || !message}
          nearly={() => near.current()}
          onDone={() => {
            const s = held.current;
            held.current = null;
            read.current = true;
            if (message && !walk && s) show.current(s);
            else if (message && !walk && near.current()) setWalk(true);
            else go();
          }}
        />
      )}
    </>
  );
}
