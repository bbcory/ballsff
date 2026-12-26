/** Your player in 3D. Turn him with your thumb. Falls back to his number when the phone can't draw him. */
import { createContext, useContext, useEffect, useRef, useState } from "react";
import type { CareerPlayer } from "@/lib/career/contract";
import type { PlayerView, Shot } from "./player3d-view";

/** True while a game or a drill is up: the menus' player is taken down so the game has the phone's graphics to itself. */
export const FiguresOff = createContext(false);
/** The last picture of him, by who he is: the next screen shows it until its own is lit, so he never goes dark in between. */
const lastOf = new Map<string, string>();
export function Figure(p: FigureProps) {
  return useContext(FiguresOff) ? <div className={`cr-figure ${p.className ?? ""}`} aria-hidden /> : <LiveFigure {...p} />;
}
type FigureProps = Parameters<typeof LiveFigure>[0];
function LiveFigure({ player, colors, shot = "full", outfit = "home", helmet = false, turn, stage = 0, className = "" }: { player: Pick<CareerPlayer, "id" | "last" | "num" | "body" | "look" | "gear" | "sport">; colors: { c: string; c2: string; word: string }; shot?: Shot; outfit?: string; /** Football, arcade look: he has his helmet on. */ helmet?: boolean; /** Goes up by one: he turns round once. */ turn?: number | undefined; /** Inches: the camera keeps room for somebody this tall, so his height shows. */ stage?: number; className?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const view = useRef<PlayerView | null>(null);
  const [state, setState] = useState<"wait" | "on" | "off">("wait");
  const slot = `${player.sport}|${player.id}|${shot}`;
  const slotNow = useRef(slot);
  slotNow.current = slot;
  const [before, setBefore] = useState(() => lastOf.get(slot) ?? null);
  const drag = useRef<number | null>(null);
  const gear = player.gear[outfit] ?? {};
  // Everything his looks depend on, so he's only rebuilt when one of them changes.
  const key = JSON.stringify([player.id, player.sport, player.last, player.num, player.body, player.look, gear, colors, helmet]);

  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    let gone = false;
    let ro: ResizeObserver | undefined;
    void import("./player3d-view")
      .then(({ PlayerView }) => {
        if (gone) return;
        view.current = new PlayerView(el);
        // (Two frames after he is drawn, so the swap is never to an empty one.)
        view.current.onDrawn = () => requestAnimationFrame(() => requestAnimationFrame(() => !gone && setBefore(null)));
        ro = new ResizeObserver(() => view.current?.size());
        ro.observe(el);
        setState("on");
      })
      .catch(() => !gone && setState("off"));
    return () => {
      gone = true;
      ro?.disconnect();
      const pic = view.current?.keep();
      if (pic) {
        if (lastOf.size > 6) lastOf.clear();
        lastOf.set(slotNow.current, pic);
      }
      view.current?.dispose();
      view.current = null;
    };
  }, []);
  useEffect(() => {
    if (view.current) view.current.stageHt = stage;
  }, [state, stage]);
  useEffect(() => {
    if (state !== "on") return;
    let gone = false;
    void import("./player3d-view").then(({ lookPatch }) => {
      if (!gone) void view.current?.show({ id: player.id, last: player.last || "", num: player.num || "", ht: player.body.ht, wt: player.body.wt, look: lookPatch(player, gear), colors, sport: player.sport, wear: gear, helmet }).catch(() => setState("off"));
    });
    return () => void (gone = true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, key]);
  useEffect(() => view.current?.look(shot), [shot, state]);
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
      className={`cr-figure ${className}`}
      data-no-swipe-back
      data-no-pull
      role="img"
      aria-label="Your player"
      onPointerDown={(e) => {
        drag.current = e.clientX;
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (drag.current === null) return;
        view.current?.spin((e.clientX - drag.current) * 0.012);
        drag.current = e.clientX;
      }}
      onPointerUp={() => (drag.current = null)}
      onPointerCancel={() => (drag.current = null)}
    >
      <canvas ref={canvas} style={before ? { opacity: 0, animation: "none" } : undefined} />
      {before && <img src={before} alt="" className="cr-figure-before" draggable={false} />}
    </div>
  );
}
