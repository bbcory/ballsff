/** Your player in 3D. Turn him with your thumb. Falls back to his number when the phone can't draw him. */
import { createContext, useContext, useEffect, useRef, useState } from "react";
import type { CareerPlayer } from "@/lib/career/contract";
import type { AfterGame } from "./after-game";
import { type Feeling, HIMSELF } from "./how-he-feels";
import type { PlayerView, Shot } from "./player3d-view";

/** True while a game or a drill is up: the menus' player is taken down so the game has the phone's graphics to itself. */
export const FiguresOff = createContext(false);
/** True while a full screen lies over the menus' player: he stays, nothing of him is drawn. */
export const FiguresStill = createContext(false);
/** The last picture of him, by who he is: the next screen shows it until its own is lit, so he never goes dark in between. */
const lastOf = new Map<string, { pic: string; key: string }>();
/**
 * One man handed on from screen to screen. Building him takes most of a second, on a phone more, and each screen used to build its own: he was
 * dark at the start of every one. When a screen goes, its man waits a moment for the next to take him; if none does, he is thrown away.
 */
let waiting: { view: PlayerView; canvas: HTMLCanvasElement; sport: string; timer: number } | null = null;
function drop() {
  if (!waiting) return;
  window.clearTimeout(waiting.timer);
  waiting.view.dispose();
  waiting = null;
}
function hand(view: PlayerView, canvas: HTMLCanvasElement, sport: string) {
  drop();
  view.rest();
  canvas.remove();
  // (He is there already: no fading in on the next screen.)
  canvas.style.animation = "none";
  waiting = { view, canvas, sport, timer: window.setTimeout(drop, 1500) };
}
/** The next man to leave a screen is handed on without a picture of him: the screen coming takes him at once (new look; the picture is a still pause on a slow phone). */
let passing = false;
export const passOn = () => void (passing = true);
function take(sport: string) {
  if (!waiting || waiting.sport !== sport) return null;
  const { view, canvas, timer } = waiting;
  window.clearTimeout(timer);
  waiting = null;
  return { view, canvas };
}
export function Figure(p: FigureProps) {
  const off = useContext(FiguresOff);
  // A game needs the phone's graphics now, not in a moment.
  useEffect(() => {
    if (off) drop();
  }, [off]);
  return off ? <div className={`cr-figure ${p.className ?? ""}`} aria-hidden /> : <LiveFigure {...p} />;
}
type FigureProps = Parameters<typeof LiveFigure>[0];
function LiveFigure({ player, colors, shot = "full", outfit = "home", helmet = false, turn, stage = 0, lives = null, feeling, after = null, className = "" }: { player: Pick<CareerPlayer, "id" | "last" | "num" | "body" | "look" | "gear" | "sport">; colors: { c: string; c2: string; word: string }; shot?: Shot; outfit?: string; /** Football, arcade look: he has his helmet on. */ helmet?: boolean; /** Goes up by one: he turns round once. */ turn?: number | undefined; /** Inches: the camera keeps room for somebody this tall, so his height shows. */ stage?: number; /** He lives there and does not only stand (arcade look; alive.ts). */ lives?: PlayerView["lives"]; /** With `lives`: how his career is going. */ feeling?: Feeling; /** The result screen: what the game was. */ after?: AfterGame | null | undefined; className?: string }) {
  /** The canvas is put in by hand, so that it can move to the next screen with him on it. */
  const box = useRef<HTMLDivElement>(null);
  const view = useRef<PlayerView | null>(null);
  const [state, setState] = useState<"wait" | "on" | "off">("wait");
  const slot = `${player.sport}|${player.id}|${shot}`;
  const slotNow = useRef(slot);
  slotNow.current = slot;
  const drag = useRef<number | null>(null);
  const still = useContext(FiguresStill);
  const down = useRef<{ x: number; y: number; t: number } | null>(null);
  const gear = player.gear[outfit] ?? {};
  // Everything his looks depend on, so he's only rebuilt when one of them changes.
  const key = JSON.stringify([player.id, player.sport, player.last, player.num, player.body, player.look, gear, colors, helmet]);
  const keyNow = useRef(key);
  keyNow.current = key;
  // (Only a picture of him as he is now: after new clothes in the City the old one would show the wrong man.)
  const [before, setBefore] = useState(() => (lastOf.get(slot)?.key === key ? lastOf.get(slot)!.pic : null));

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    let gone = false;
    let ro: ResizeObserver | undefined;
    let canvas: HTMLCanvasElement | null = null;
    const sport = player.sport;
    const on = (v: PlayerView, c: HTMLCanvasElement) => {
      canvas = c;
      view.current = v;
      ro = new ResizeObserver(() => v.size());
      ro.observe(c);
      setState("on");
    };
    const had = take(sport);
    if (had) {
      el.prepend(had.canvas);
      on(had.view, had.canvas);
      setBefore(null);
      had.view.look(shot);
      had.view.wake();
    } else
      void import("./player3d-view")
        .then(({ PlayerView }) => {
          if (gone) return;
          const v = new PlayerView();
          const c = v.canvas;
          el.prepend(c);
          // (Two frames after he is drawn, so the swap is never to an empty one.)
          v.onDrawn = () => requestAnimationFrame(() => requestAnimationFrame(() => !gone && setBefore(null)));
          on(v, c);
        })
        .catch(() => !gone && setState("off"));
    return () => {
      gone = true;
      ro?.disconnect();
      const v = view.current;
      view.current = null;
      if (!v || !canvas) return;
      const pic = passing ? null : v.keep();
      if (pic) {
        if (lastOf.size > 6) lastOf.clear();
        lastOf.set(slotNow.current, { pic, key: keyNow.current });
      }
      if (pic || passing) {
        passing = false;
        hand(v, canvas, sport);
      } else {
        v.dispose();
        canvas.remove();
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (view.current) view.current.stageHt = stage;
  }, [state, stage]);
  useEffect(() => {
    view.current?.live(lives);
  }, [state, lives]);
  useEffect(() => {
    if (view.current) view.current.feeling = feeling ?? HIMSELF;
  }, [state, feeling]);
  useEffect(() => {
    if (view.current) view.current.after = after;
  }, [state, after]);
  useEffect(() => {
    if (state !== "on") return;
    let gone = false;
    // The man handed on is this very one: nothing to build.
    if (view.current?.shown === key) return;
    void import("./player3d-view").then(({ lookPatch }) => {
      if (!gone && view.current) view.current.shown = key;
      if (!gone) void view.current?.show({ id: player.id, last: player.last || "", num: player.num || "", ht: player.body.ht, wt: player.body.wt, look: lookPatch(player, gear), colors, sport: player.sport, wear: gear, helmet }).catch(() => setState("off"));
    });
    return () => void (gone = true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, key]);
  useEffect(() => view.current?.look(shot), [shot, state]);
  useEffect(() => {
    if (still) view.current?.halt();
    else view.current?.goOn();
  }, [still, state]);
  // Something about him changed: he turns once, so the change is seen from all sides.
  const seen = useRef(turn);
  useEffect(() => {
    if (state !== "on" || turn === undefined || turn === seen.current) return;
    seen.current = turn;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const from = performance.now();
    let last = 0;
    let id = requestAnimationFrame(function go(now) {
      const u = Math.min(1, (now - from) / 900);
      const at = (1 - (1 - u) ** 3) * Math.PI * 2;
      view.current?.spin(at - last);
      last = at;
      if (u < 1) id = requestAnimationFrame(go);
    });
    // Stopped halfway, he still ends up facing the way he was.
    return () => (cancelAnimationFrame(id), view.current?.spin(Math.PI * 2 - last));
  }, [turn, state]);

  if (state === "off") return <div className={`cr-figure cr-figure-off ${className}`} aria-hidden>{player.num}</div>;
  return (
    <div
      ref={box}
      data-before={before ? "1" : undefined}
      className={`cr-figure ${className}`}
      data-no-swipe-back
      data-no-pull
      role="img"
      aria-label="Your player"
      onPointerDown={(e) => {
        drag.current = e.clientX;
        down.current = { x: e.clientX, y: e.clientY, t: e.timeStamp };
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (drag.current === null) return;
        view.current?.spin((e.clientX - drag.current) * 0.012);
        drag.current = e.clientX;
      }}
      onPointerUp={(e) => {
        drag.current = null;
        // A tap, not a turn: where he lives he answers it.
        const d = down.current;
        if (d && e.timeStamp - d.t < 350 && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 9) view.current?.tapped();
      }}
      onPointerCancel={() => (drag.current = null)}
    >
      {before && <img src={before} alt="" className="cr-figure-before" draggable={false} />}
    </div>
  );
}
