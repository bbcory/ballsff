import { useState, type PointerEvent } from "react";
import { setSlider, slider, sliderAt, type Which } from "./volumes";
import { small } from "@/components/rebuild/gameday/small";
import { localXY } from "@/components/rebuild/gameday/sideways";

const ROWS: { w: Which; label: string }[] = [
  { w: "game", label: "Game" },
  { w: "bed", label: "Background" },
];

/**
 * Arcade: how loud the game is, and the place behind it. With the game drawn sideways a slider runs down the glass, and a
 * phone's own slider takes no drag that way: the finger is read here, in the game's directions.
 */
export function VolumeSliders() {
  const [at, setAt] = useState(() => ({ game: slider("game"), bed: slider("bed") }));
  const put = (w: Which, v: number) => {
    setSlider(w, v);
    setAt((a) => ({ ...a, [w]: v }));
  };
  const finger = (w: Which) => (e: PointerEvent<HTMLInputElement>) => {
    const el = e.currentTarget;
    if (e.type === "pointerdown") el.setPointerCapture(e.pointerId);
    else if (!el.hasPointerCapture(e.pointerId)) return;
    const [x, , width] = localXY(e.clientX, e.clientY, el.getBoundingClientRect());
    put(w, sliderAt(x, width));
  };
  return (
    <div className="mt-2">
      {ROWS.map(({ w, label }) => (
        <label key={w} className="flex h-11 items-center gap-2">
          <span
            className={`w-20 shrink-0 ${small("text-[11px]")} font-semibold text-muted-foreground`}
          >
            {label}
          </span>
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={at[w]}
            aria-valuetext={at[w] ? `${at[w] * 2}%` : "Off"}
            onChange={(e) => put(w, Number(e.target.value))}
            onPointerDown={finger(w)}
            onPointerMove={finger(w)}
            className="h-11 min-w-0 flex-1 touch-none accent-[var(--primary)]"
          />
          <span
            className={`w-9 shrink-0 text-right tabular-nums ${small("text-[11px]")} text-muted-foreground`}
          >
            {at[w] ? `${at[w] * 2}%` : "Off"}
          </span>
        </label>
      ))}
    </div>
  );
}
