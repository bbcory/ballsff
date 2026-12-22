/**
 * Rebuild's own marks: the wordmark (every letter is two courses, and the top one is set down on
 * the bottom one, in your team's color) and one line drawing per sport: its playing surface.
 */
import type { SportKey } from "@/lib/rebuild/app";

export function Wordmark({ build = false, className = "" }: { /** Set the letters down one at a time. */ build?: boolean; className?: string }) {
  return (
    <span role="img" aria-label="Rebuild" className={`ra-word ${build ? "ra-word-build" : ""} ${className}`}>
      {[..."REBUILD"].map((l, i) => (
        <span key={i} aria-hidden className="ra-letter" style={{ "--i": i } as React.CSSProperties}>
          <span className="ra-low">{l}</span>
          <span className="ra-top">{l}</span>
        </span>
      ))}
    </span>
  );
}

/** A sport's playing surface in lines. Inherits its color. */
export function Surface({ sport, className = "" }: { sport: SportKey; className?: string }) {
  return (
    <svg viewBox="0 0 160 100" fill="none" stroke="currentColor" strokeWidth="1.6" preserveAspectRatio="xMaxYMid slice" aria-hidden className={className}>
      {sport === "nfl" && (
        <>
          {[20, 50, 80, 110, 140].map((x) => (
            <path key={x} d={`M${x + 14} 0 L${x - 14} 100`} />
          ))}
          {[35, 65, 95, 125].flatMap((x) => [38, 62].map((y) => <path key={`${x}-${y}`} d={`M${x + 1} ${y - 3} L${x - 1} ${y + 3}`} strokeWidth="2.4" />))}
        </>
      )}
      {sport === "nba" && (
        <>
          <path d="M160 6 H128 A 47 47 0 0 0 128 94 H160" />
          <path d="M160 32 H112 V68 H160" />
          <circle cx="112" cy="50" r="18" />
          <circle cx="148" cy="50" r="3.4" strokeWidth="2.4" />
        </>
      )}
      {sport === "mlb" && (
        <>
          <path d="M112 92 L70 50 L112 8 L154 50 Z" />
          <path d="M112 92 L40 20 M112 92 L184 20" />
          <path d="M58 38 A 76 76 0 0 1 166 38" />
          <circle cx="112" cy="52" r="6" />
          {[
            [70, 50],
            [112, 8],
            [154, 50],
          ].map(([x, y]) => (
            <rect key={`${x}`} x={x! - 3.5} y={y! - 3.5} width="7" height="7" transform={`rotate(45 ${x} ${y})`} fill="currentColor" stroke="none" />
          ))}
        </>
      )}
      {sport === "nhl" && (
        <>
          <path d="M60 0 V100" strokeWidth="4" />
          <path d="M138 0 V100" />
          <circle cx="102" cy="26" r="17" />
          <circle cx="102" cy="74" r="17" />
          <circle cx="102" cy="26" r="2.4" fill="currentColor" />
          <circle cx="102" cy="74" r="2.4" fill="currentColor" />
          <path d="M138 40 A 12 12 0 0 0 138 60" />
        </>
      )}
    </svg>
  );
}
