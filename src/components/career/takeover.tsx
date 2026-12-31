/**
 * Career — how an ability looks: its emblem (menus, the meter in a game, the ground under the player), the meter that
 * fills, and the call when it switches on. One drawing for all of them, so what he picks is what he sees.
 *
 * The badge shape and the color say the category (his pie's slice), the icon says which one it is. A takeover is a
 * solid badge, an always-on ability an outlined one.
 */
import type { CSSProperties } from "react";
import type { Slice } from "@/lib/career/contract";
import { gameBuzz, type BuzzSport } from "@/lib/buzz";
import { GLYPHS } from "./glyphs";
import "@/components/rebuild/gameday/small";

/** Badge shapes on a 48 by 48 grid, one for each slice in order; the last is for body edges. */
const FRAMES = [
  "M24 2a22 22 0 1 1 0 44a22 22 0 1 1 0-44z",
  "M27.5 2.9l17.6 17.6a5 5 0 0 1 0 7L27.5 45.1a5 5 0 0 1-7 0L2.9 27.5a5 5 0 0 1 0-7L20.5 2.9a5 5 0 0 1 7 0z",
  "M26.5 2.2l15.3 8.8a5 5 0 0 1 2.5 4.3v17.4a5 5 0 0 1-2.5 4.3l-15.3 8.8a5 5 0 0 1-5 0L6.2 37a5 5 0 0 1-2.5-4.3V15.3a5 5 0 0 1 2.5-4.3l15.3-8.8a5 5 0 0 1 5 0z",
  "M25.6 2.3c5 3 10.4 4.6 16 4.9a3 3 0 0 1 2.8 3V24c0 10.5-6.8 18-19 22a4 4 0 0 1-2.8 0C10.4 42 3.6 34.5 3.6 24V10.2a3 3 0 0 1 2.8-3c5.6-.3 11-1.9 16-4.9a3 3 0 0 1 3.2 0z",
  "M16.5 3h15a5 5 0 0 1 3.5 1.5L43.5 13a5 5 0 0 1 1.5 3.5v15a5 5 0 0 1-1.5 3.5L35 43.5a5 5 0 0 1-3.5 1.5h-15a5 5 0 0 1-3.5-1.5L4.5 35A5 5 0 0 1 3 31.5v-15A5 5 0 0 1 4.5 13L13 4.5A5 5 0 0 1 16.5 3z",
  "M12 4h24a8 8 0 0 1 8 8v24a8 8 0 0 1-8 8H12a8 8 0 0 1-8-8V12a8 8 0 0 1 8-8z",
];
export type SliceKind = "skill" | "body";
const frameOf = (i: number, kind: SliceKind) => (kind === "body" ? FRAMES[5]! : (FRAMES[i] ?? FRAMES[0]!));
/** How big the icon sits in each shape (a diamond has less room). */
const FIT = [1.12, 0.94, 1.12, 1.08, 1.14, 1.2];
const fitOf = (i: number, kind: SliceKind) => (kind === "body" ? FIT[5]! : (FIT[i] ?? 1.1));
export const sliceTint = (i: number) => `var(--pie-${i + 1})`;

export function Emblem({ icon, i, kind = "skill", solid, className = "" }: { icon: string; /** Which slice of its pie it comes from. */ i: number; kind?: SliceKind; /** A takeover: filled in. */ solid?: boolean; className?: string }) {
  const f = fitOf(i, kind);
  return (
    <svg viewBox="0 0 48 48" aria-hidden className={`cr-emblem ${className}`} data-solid={solid ? "1" : undefined} style={{ "--c": sliceTint(i) } as CSSProperties}>
      <path className="cr-emblem-frame" d={frameOf(i, kind)} />
      <path className="cr-emblem-icon" d={GLYPHS[icon] ?? ""} transform={`translate(${24 - 12 * f} ${24 - 12 * f}) scale(${f})`} />
    </svg>
  );
}

// The same colors as --pie-1 … --pie-5, for a canvas (a phone's canvas doesn't read the app's color names).
const PAINT = ["#53a4f7", "#55cf88", "#f7c845", "#f86a66", "#c08de8"];
export const takeoverPaint = (i: number) => PAINT[i] ?? PAINT[0]!;
export interface GroundArt {
  key: string;
  canvas: HTMLCanvasElement;
  color: string;
}
const arts = new Map<string, GroundArt>();
/** The emblem painted for the ground under him: the badge, its icon, and a soft light around it. */
export function groundArt(icon: string, i: number): GroundArt | undefined {
  const key = `${icon}|${i}`;
  const had = arts.get(key);
  if (had) return had;
  if (typeof document === "undefined" || typeof Path2D === "undefined") return undefined;
  const S = 512;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = S;
  const c = canvas.getContext("2d");
  if (!c) return undefined;
  const color = takeoverPaint(i);
  const glow = c.createRadialGradient(S / 2, S / 2, S * 0.2, S / 2, S / 2, S / 2);
  glow.addColorStop(0, `${color}cc`);
  glow.addColorStop(0.62, `${color}66`);
  glow.addColorStop(1, `${color}00`);
  c.fillStyle = glow;
  c.fillRect(0, 0, S, S);
  // The badge takes the middle three quarters.
  const k = (S * 0.74) / 48;
  c.translate(S / 2 - 24 * k, S / 2 - 24 * k);
  c.scale(k, k);
  const frame = new Path2D(frameOf(i, "skill"));
  c.fillStyle = "rgba(8, 10, 16, 0.78)";
  c.fill(frame);
  c.lineJoin = c.lineCap = "round";
  c.strokeStyle = color;
  c.lineWidth = 3;
  c.stroke(frame);
  const f = fitOf(i, "skill") * 1.16;
  c.translate(24 - 12 * f, 24 - 12 * f);
  c.scale(f, f);
  c.strokeStyle = "#ffffff";
  c.lineWidth = 2.3;
  c.stroke(new Path2D(GLYPHS[icon] ?? ""));
  const art = { key, canvas, color };
  if (arts.size > 12) arts.clear();
  arts.set(key, art);
  return art;
}

export const sliceIndex = (slices: Pick<Slice, "k">[], k: string | undefined) => Math.max(0, slices.findIndex((s) => s.k === k));

/** In a game: his takeover filling up around its emblem, then burning down while it's on. */
export function TakeoverMeter({ name, icon, i, fill, on, left, ready, onTap, mine, sport = "football" }: { /** Whose Vibration setting the button goes by. */ sport?: BuzzSport; /** Says it is his own, where the team's FIRE is on the same screen. */ mine?: boolean; name: string; icon: string; i: number; /** 0…1 */ fill: number; on: boolean; /** While it's on: "3 snaps", "18s". */ left?: string; /** Full and waiting for him: it pulses and says so. */ ready?: boolean; /** With this it is a button while it is ready. */ onTap?: () => void }) {
  const R = 22;
  const C = 2 * Math.PI * R;
  const body = (
    <>
      <span className="cr-meter-ring">
        <svg viewBox="0 0 50 50" aria-hidden>
          <circle cx="25" cy="25" r={R} />
          <circle cx="25" cy="25" r={R} strokeDasharray={`${C * Math.min(1, Math.max(0, fill))} ${C}`} />
        </svg>
        <Emblem icon={icon} i={i} solid={on || !!ready} />
      </span>
      <span className="cr-meter-text">
        {mine && <small>Your takeover</small>}
        <b>{name}</b>
        <small>{on ? (left ? `On, ${left} left` : "On") : ready ? (onTap ? "Ready. Tap it" : "Ready") : `${Math.round(fill * 100)}%`}</small>
      </span>
    </>
  );
  const look = { "--c": sliceTint(i) } as CSSProperties;
  if (ready && !on && onTap)
    return (
      // (On the press, not the release: it is used in the middle of a game. The click is for a keyboard or a screen reader.)
      <button type="button" className="cr-meter" data-ready="1" style={look} aria-label={`Turn on ${name}`} onPointerDown={(e) => (e.stopPropagation(), gameBuzz(sport, "medium"), onTap())} onClick={(e) => e.detail === 0 && onTap()}>
        {body}
      </button>
    );
  return (
    <div className="cr-meter" data-on={on ? "1" : undefined} data-ready={ready && !on ? "1" : undefined} style={look} role="img" aria-label={on ? `${name} is on. ${left ?? ""}` : ready ? `${name} is ready` : `${name}: ${Math.round(fill * 100)} percent full`}>
      {body}
    </div>
  );
}

/** The moment it switches on. */
export function TakeoverCall({ name, icon, i, note, brief, mine }: { mine?: boolean; name: string; icon: string; i: number; note: string; /** Over live play: it goes away by itself. */ brief?: boolean }) {
  return (
    <div className="cr-call" data-brief={brief ? "1" : undefined} style={{ "--c": sliceTint(i) } as CSSProperties} role="status">
      <Emblem icon={icon} i={i} solid />
      <span>
        <small>{mine ? "Your takeover is on" : "Takeover on"}</small>
        <b>{name}</b>
        <em>{note}</em>
      </span>
    </div>
  );
}
