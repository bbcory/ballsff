import { useState } from "react";
import { setSlider, slider, type Which } from "./volumes";
import { small } from "@/components/rebuild/gameday/small";

const ROWS: { w: Which; label: string }[] = [
  { w: "game", label: "Game" },
  { w: "bed", label: "Background" },
];

/** Arcade: how loud the game is, and the place behind it. */
export function VolumeSliders() {
  const [at, setAt] = useState(() => ({ game: slider("game"), bed: slider("bed") }));
  return (
    <div className="mt-2">
      {ROWS.map(({ w, label }) => (
        <label key={w} className="flex h-9 items-center gap-2">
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
            onChange={(e) => {
              const v = Number(e.target.value);
              setSlider(w, v);
              setAt((a) => ({ ...a, [w]: v }));
            }}
            className="min-w-0 flex-1 accent-[var(--primary)]"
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
