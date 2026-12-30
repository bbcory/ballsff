/** Career, new look: the 3D draft hall laid over the flat stage once it is ready. Anything wrong, and the flat one stays. */
import { useEffect, useRef, useState } from "react";
import type { DraftHall } from "./draft-hall";

export function DraftHallView({ color, mine, close = false }: { color: string; mine: boolean; /** The camera goes up to the stage: behind the two who hug (draft-hug). */ close?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const [hall, setHall] = useState<DraftHall | null>(null);
  useEffect(() => {
    let made: DraftHall | null = null, gone = false, wait = 0;
    // A canvas of its own each time: one whose 3D was let go cannot be used again.
    const canvas = document.createElement("canvas");
    const lost = () => (canvas.style.display = "none");
    // After the flat stage has been painted, so the night opens as it always did.
    wait = window.setTimeout(() => {
      void import("./draft-hall")
        .then(async ({ makeHall }) => {
          if (gone || !box.current) return;
          box.current.appendChild(canvas);
          // The graphics are started in a turn of their own, asking for what the hall asks for.
          canvas.getContext("webgl2", { antialias: true, powerPreference: "low-power" });
          await new Promise((done) => window.setTimeout(done, 0));
          if (gone) return void canvas.getContext("webgl2")?.getExtension("WEBGL_lose_context")?.loseContext();
          made = makeHall(canvas, window.matchMedia("(prefers-reduced-motion: reduce)").matches);
          canvas.addEventListener("webglcontextlost", lost);
          await made.ready;
          if (!gone) setHall(made);
        })
        .catch(() => canvas.remove());
    }, 250);
    return () => {
      gone = true;
      window.clearTimeout(wait);
      canvas.removeEventListener("webglcontextlost", lost);
      made?.dispose();
      canvas.remove();
    };
  }, []);
  useEffect(() => hall?.light(color, mine), [hall, color, mine]);
  useEffect(() => {
    if (!hall || !close) return;
    const was = hall.camera.position.clone();
    hall.camera.position.set(0, hall.spot.y + 6, hall.spot.z + 16);
    // (Behind the two it is blurred: drawn coarser, it holds less than half the memory.)
    hall.soft(true);
    return () => {
      hall.camera.position.copy(was);
      hall.soft(false);
    };
  }, [hall, close]);
  return <div ref={box} className="cr-hall" data-on={hall ? "1" : undefined} aria-hidden />;
}
