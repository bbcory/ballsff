import { cn } from "@/lib/utils";

export type OrbMood = "idle" | "thinking" | "talking" | "resting";

/**
 * The Big Baller orb: dark gold core, white-hot glint, halo, ring and slow
 * light rays. No face — the light acts: breathing when idle, churning with
 * orbiting sparks while thinking, pulsing with rings while talking, dimmed
 * when resting. Styles live in styles.css (.bbo*); every layer is clipped to
 * a circle so nothing square shows behind it. Decorative: hidden from screen readers.
 */
export function BallerOrb({ size = 40, mood = "idle", rays = size >= 56, className }: { size?: number; mood?: OrbMood; rays?: boolean; className?: string }) {
  return (
    <span
      className={cn("bbo", className)}
      data-mood={mood}
      aria-hidden="true"
      style={{ width: size, height: size, ["--bbo-size" as string]: `${size}px` }}
    >
      {rays ? <span className="bbo-rays" /> : null}
      <span className="bbo-halo" />
      {size >= 48 ? <span className="bbo-ring" /> : null}
      <span className="bbo-ripple" />
      <span className="bbo-ripple r2" />
      <span className="bbo-orbit">
        <span className="bbo-dot" />
        <span className="bbo-dot d2" />
        <span className="bbo-dot d3" />
      </span>
      <span className="bbo-glow" />
      <span className="bbo-core">
        <span className="bbo-swirl" />
        <span className="bbo-glint" />
      </span>
    </span>
  );
}
