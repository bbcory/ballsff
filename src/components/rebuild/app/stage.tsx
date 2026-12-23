/**
 * What Franchise and Gameday share: the lit stage at the top of a screen, the name in metal letters
 * and the pictures that stand on it (public/gameday, made by scripts/gameday/portraits.py).
 * Franchise is lit from above, like a trophy case. Gameday is lit from the sides, like a stadium.
 */
import type { ComponentType, CSSProperties, ReactNode } from "react";
import type { SportKey } from "@/lib/rebuild/app";

/** A team's helmet, ball or puck. With no team it's the black and gold one. Football helmets face right unless told otherwise. */
export function objectSrc(sport: SportKey, ab?: string | undefined, left = false, small = false): string {
  return `/gameday/${sport}-${(ab ?? "x").toLowerCase()}${sport === "nfl" ? (left ? "-l" : "-r") : ""}${small ? "-s" : ""}.webp`;
}
export function TeamObject({ sport, ab, left = false, small = false, size, className = "", style }: { sport: SportKey; ab?: string | undefined; left?: boolean; /** The light version for lists. */ small?: boolean; size?: number; className?: string; style?: CSSProperties }) {
  const blank = objectSrc(sport, undefined, left, small);
  return (
    <img
      src={objectSrc(sport, ab, left, small)}
      alt=""
      draggable={false}
      decoding="async"
      loading={small ? "lazy" : undefined}
      width={size}
      height={size}
      className={`rx-obj ${className}`}
      style={size ? { width: size, height: size, ...style } : style}
      // A franchise can carry letters we have no picture for.
      onError={(e) => {
        if (!e.currentTarget.src.endsWith(blank)) e.currentTarget.src = blank;
      }}
    />
  );
}

/** A team next to its name: the object where there's room for it, a chip in its colors where there isn't. */
export function TeamBadge({ sport, team, on, size, className = "" }: { sport: SportKey; team: { ab: string; c: string; c2: string }; /** Black or white, whichever reads on the color. */ on: string; size: number; className?: string }) {
  if (size >= 34) {
    const s = Math.round(size * 1.22);
    return <TeamObject sport={sport} ab={team.ab} small={s <= 70} size={s} className={`shrink-0 ${className}`} style={{ margin: -Math.round((s - size) / 2) }} />;
  }
  return (
    <span className={`inline-flex shrink-0 items-center justify-center rounded-[28%] font-display leading-none ${className}`} style={{ width: size * 1.08, height: size, paddingTop: "0.08em", color: on, fontSize: size * (team.ab.length > 3 ? 0.3 : team.ab.length > 2 ? 0.38 : 0.44), background: `linear-gradient(160deg, color-mix(in oklab, ${team.c} 82%, white), ${team.c} 58%)`, boxShadow: `inset 0 0 0 1.5px color-mix(in oklab, ${team.c2} 70%, transparent), inset 0 1px 0 rgb(255 255 255 / .25)` }}>
      {team.ab}
    </span>
  );
}

/** Seven letters each, cut across the middle: Rebuild has its top half in gold, Gameday its bottom half. */
export function Word({ text, build = false, className = "" }: { text: "Rebuild" | "Gameday"; /** Set the top halves down one at a time. */ build?: boolean; className?: string }) {
  return (
    <span role="img" aria-label={text} data-word={text} className={`rx-word ${build ? "rx-word-build" : ""} ${className}`}>
      {[...text.toUpperCase()].map((l, i) => (
        <span key={i} aria-hidden className="rx-letter" style={{ "--i": i } as CSSProperties}>
          <span className="rx-low">{l}</span>
          <span className="rx-top">{l}</span>
        </span>
      ))}
    </span>
  );
}

/** The lit area. `a` and `b` are the light on each side; leave them out for the section's own gold. */
export function Stage({ kind, a, b, children, className = "" }: { kind: "franchise" | "gameday"; a?: string | undefined; b?: string | undefined; children: ReactNode; className?: string }) {
  return (
    <div className={`rx-stage ${className}`} data-kind={kind} style={{ ...(a ? { "--rx-a": a } : {}), ...(b ? { "--rx-b": b } : {}) } as CSSProperties}>
      {children}
    </div>
  );
}

/** A row of choices where one is on. */
export function Pills<T extends string | number>({ label, value, options, onPick, disabled, big = false }: { label: string; value: T; options: readonly { v: T; label: string }[]; onPick: (v: T) => void; disabled?: boolean; big?: boolean }) {
  return (
    <div role="group" aria-label={label} className="rx-pills" data-big={big ? "1" : undefined}>
      {options.map((o) => (
        <button key={String(o.v)} type="button" disabled={disabled} aria-pressed={o.v === value} onClick={() => onPick(o.v)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** The bottom tabs, the same bar the rest of the app has. */
export function SectionNav<T extends string>({ label, value, items, onPick }: { label: string; value: T; items: readonly (readonly [T, string, ComponentType<{ className?: string }>])[]; onPick: (k: T) => void }) {
  return (
    <nav data-app-nav aria-label={label} className="rx-nav">
      <div className="mx-auto flex max-w-xl desk:max-w-4xl">
        {items.map(([k, name, Icon]) => (
          <button key={k} type="button" aria-current={value === k ? "page" : undefined} onClick={() => (value === k ? window.scrollTo({ top: 0, behavior: "smooth" }) : onPick(k))}>
            <span className="relative">
              <Icon className="h-[1.35rem] w-[1.35rem]" />
            </span>
            {name}
          </button>
        ))}
      </div>
    </nav>
  );
}
