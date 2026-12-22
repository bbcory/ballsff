/**
 * Jump In — how you like to play, kept on this device (not in the save: it's
 * about your thumbs, not your franchise).
 */
import { useCallback, useState } from "react";
import type { PlaySim } from "@/lib/rebuild/play/sim";
import { ABILITY, type Ability } from "@/lib/rebuild/play/stars";

/** Tap a receiver to throw to him: never, only when he's at or behind the line (screens, swings, flats), or always. */
/** Camera angle, like the camera menu in a console football game. */
export type CamAngle = "standard" | "zoom" | "wide" | "sky";
export const CAM_OPTIONS: { v: CamAngle; label: string; note: string }[] = [
  { v: "standard", label: "Standard", note: "Behind your team with the whole width of the field in view." },
  { v: "zoom", label: "Zoom", note: "Closer and lower. Bigger players; the widest receivers can slip off the edge." },
  { v: "wide", label: "Wide", note: "Farther back. See more of the field, smaller players." },
  { v: "sky", label: "Sky", note: "Almost straight down, like coach's film." },
];
/** Read straight from storage, so the field knows the angle without waiting on React. */
export function camPref(): CamAngle {
  try {
    const v = JSON.parse(localStorage.getItem("bb-jumpin-prefs") ?? "{}") as { cam?: unknown };
    return CAM_OPTIONS.some((o) => o.v === v.cam) ? (v.cam as CamAngle) : "standard";
  } catch {
    return "standard";
  }
}

export type TapThrow = "off" | "screens" | "on";
export interface JumpPrefs {
  tap: TapThrow;
  /** Game sounds (they still follow the phone's silent switch). */
  sound: boolean;
  /** Buzz on hits, catches and scores (phones that support it). */
  buzz: boolean;
  /** On defense, move you to the defender nearest the ball when it's thrown, caught or handed off. Off by default (Cory: "i don't like the auto switch"). */
  autoSwitch: boolean;
  /** Your team for online and quick games (index into the pack's teams), or null until you pick one. */
  team: number | null;
  /** Who you start as on defense (a role: S1, DL3, LB1, CB1). You can still change it every down. */
  defRole: string;
  /** Has seen (or skipped) the how-to-play cards. */
  guide: boolean;
  /** Which side you play in a franchise game: both (offense and the key defensive downs), offense only, or defense only. The computer runs the rest. */
  sides: Sides;
  /** Camera angle on the 3D field. */
  cam?: CamAngle | undefined;
}
export type Sides = "both" | "offense" | "defense";
export const SIDES: { v: Sides; label: string; note: string }[] = [
  { v: "both", label: "Both", note: "You play every offensive snap and the key defensive downs (third downs, red zone, late and close)." },
  { v: "offense", label: "Offense", note: "You play offense only. Your coordinator runs the defense." },
  { v: "defense", label: "Defense", note: "You play every defensive snap. Your coordinator runs the offense and the fourth-down calls." },
];
/** The Jump In game mode a franchise game starts in for a sides choice. */
export const sidesMode = (s: Sides) => (s === "offense" ? ("jumpoff" as const) : s === "defense" ? ("jumpdef" as const) : ("jump" as const));

/** Three-way switch: which side you play in franchise games. */
export function SidesPicker({ value, onChange }: { value: Sides; onChange: (s: Sides) => void }) {
  const cur = SIDES.find((o) => o.v === value) ?? SIDES[0];
  return (
    <div>
      <div className="grid grid-cols-3 gap-0.5 rounded-xl border border-border bg-surface p-0.5">
        {SIDES.map((o) => (
          <button key={o.v} type="button" onClick={() => onChange(o.v)} className={`h-9 rounded-lg text-sm font-semibold ${value === o.v ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>
            {o.label}
          </button>
        ))}
      </div>
      <p className="mt-1.5 text-[11px] leading-4 text-muted-foreground">{cur?.note}</p>
    </div>
  );
}
const KEY = "bb-jumpin-prefs";
const DEFAULTS: JumpPrefs = { tap: "screens", sound: true, buzz: true, autoSwitch: false, team: null, defRole: "S1", guide: false, sides: "both" };

function read(): JumpPrefs {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<JumpPrefs>;
    return { tap: raw.tap === "off" || raw.tap === "on" || raw.tap === "screens" ? raw.tap : DEFAULTS.tap, sound: raw.sound !== false, buzz: raw.buzz !== false, autoSwitch: raw.autoSwitch === true, team: typeof raw.team === "number" && raw.team >= 0 && raw.team < 32 ? Math.floor(raw.team) : null, defRole: typeof raw.defRole === "string" && /^(S1|DL3|LB1|CB1)$/.test(raw.defRole) ? raw.defRole : "S1", guide: raw.guide === true, sides: raw.sides === "offense" || raw.sides === "defense" ? raw.sides : "both" };
  } catch {
    return DEFAULTS;
  }
}

export function useJumpPrefs(): [JumpPrefs, (next: Partial<JumpPrefs>) => void] {
  const [prefs, setPrefs] = useState<JumpPrefs>(read);
  const update = useCallback((next: Partial<JumpPrefs>) => {
    setPrefs((p) => {
      const merged = { ...p, ...next };
      try {
        localStorage.setItem(KEY, JSON.stringify(merged));
      } catch {
        // Private mode or storage full: the choice still holds until the screen closes.
      }
      return merged;
    });
  }, []);
  return [prefs, update];
}

const TAP_OPTIONS: { v: TapThrow; label: string; note: string }[] = [
  { v: "off", label: "Off", note: "Every throw is a pull." },
  { v: "screens", label: "Screens", note: "Tap a receiver at or behind the line to throw to him. Everything else is a pull." },
  { v: "on", label: "Always", note: "Tap any receiver to throw to him. Pulls still work." },
];

/** The settings card that floats over the field. */
/** A star on the field: last name, whose side, and his ability. */
export interface StarLine {
  id: string;
  name: string;
  mine: boolean;
  ab: Ability;
}

export function JumpSettings({ prefs, update, onClose, stars = [] }: { prefs: JumpPrefs; update: (next: Partial<JumpPrefs>) => void; onClose: () => void; stars?: StarLine[] }) {
  const cur = TAP_OPTIONS.find((o) => o.v === prefs.tap) ?? TAP_OPTIONS[1];
  const [star, setStar] = useState<string | null>(null);
  const shown = stars.find((x) => x.id === star) ?? stars[0];
  const toggle = (label: string, value: boolean, set: (v: boolean) => void) => (
    <button type="button" onClick={() => set(!value)} className="flex h-10 items-center justify-between rounded-xl border border-border bg-surface px-3 text-sm font-semibold">
      {label}
      <span className={`rounded-full px-2 py-0.5 text-[11px] ${value ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground"}`}>{value ? "On" : "Off"}</span>
    </button>
  );
  return (
    <div className="pointer-events-auto mx-2 mt-2 rounded-2xl border border-white/15 bg-background/92 p-3 backdrop-blur-md">
      <div className="flex items-center justify-between">
        <span className="text-sm font-semibold">Controls</span>
        <button type="button" onClick={onClose} className="rounded-lg bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground">
          Done
        </button>
      </div>
      <div className="mt-2 text-xs font-semibold text-muted-foreground">Camera</div>
      <div className="mt-1 grid grid-cols-4 gap-0.5 rounded-xl border border-border bg-surface p-0.5">
        {CAM_OPTIONS.map((o) => (
          <button key={o.v} type="button" onClick={() => update({ cam: o.v })} className={`h-9 rounded-lg text-sm font-semibold ${(prefs.cam ?? "standard") === o.v ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>
            {o.label}
          </button>
        ))}
      </div>
      <p className="mt-1.5 text-[11px] leading-4 text-muted-foreground">{CAM_OPTIONS.find((o) => o.v === (prefs.cam ?? "standard"))?.note}</p>
      <div className="mt-2 text-xs font-semibold text-muted-foreground">Tap to throw</div>
      <div className="mt-1 grid grid-cols-3 gap-0.5 rounded-xl border border-border bg-surface p-0.5">
        {TAP_OPTIONS.map((o) => (
          <button key={o.v} type="button" onClick={() => update({ tap: o.v })} className={`h-9 rounded-lg text-sm font-semibold ${prefs.tap === o.v ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>
            {o.label}
          </button>
        ))}
      </div>
      <p className="mt-1.5 text-[11px] leading-4 text-muted-foreground">{cur?.note}</p>
      <div className="mt-2 text-xs font-semibold text-muted-foreground">Franchise games: you play (from your next game)</div>
      <div className="mt-1">
        <SidesPicker value={prefs.sides} onChange={(v) => update({ sides: v })} />
      </div>
      <div className="mt-2 grid grid-cols-2 gap-1.5">
        {toggle("Sound", prefs.sound, (v) => update({ sound: v }))}
        {toggle("Vibration", prefs.buzz, (v) => update({ buzz: v }))}
        <div className="col-span-2 grid">{toggle("Defense: auto-switch to the ball", prefs.autoSwitch, (v) => update({ autoSwitch: v }))}</div>
      </div>
      {shown && (
        <>
          <div className="mt-2 text-xs font-semibold text-muted-foreground">Stars on the field (90+)</div>
          <div className="mt-1 flex flex-wrap gap-1">
            {stars.slice(0, 12).map((x) => (
              <button key={x.id} type="button" onClick={() => setStar(x.id)} className={`rounded-full px-2 py-1 text-[11px] font-semibold ${x.id === shown.id ? "bg-primary text-primary-foreground" : x.mine ? "bg-secondary" : "border border-border text-muted-foreground"}`}>
                {x.name}
              </button>
            ))}
          </div>
          <p className="mt-1.5 text-[11px] leading-4 text-muted-foreground">
            <span className="font-semibold text-foreground">
              {shown.name} · {ABILITY[shown.ab].name}.
            </span>{" "}
            {ABILITY[shown.ab].note}
          </p>
        </>
      )}
    </div>
  );
}

const lastOf = (n: string) => {
  const parts = n.split(" ");
  const tail = parts[parts.length - 1] ?? n;
  return /^(jr\.?|sr\.?|ii|iii|iv|v)$/i.test(tail) && parts.length > 2 ? (parts[parts.length - 2] as string) : tail;
};

/** The stars in this down, yours first. `mySide` is the side you're playing. */
export function starsIn(sim: PlaySim | null | undefined, mySide: "o" | "d"): StarLine[] {
  if (!sim) return [];
  return sim.ents
    .filter((e) => e.ab)
    .map((e) => ({ id: e.id, name: lastOf(e.p.n), mine: e.side === mySide, ab: e.ab as Ability }))
    .sort((a, b) => Number(b.mine) - Number(a.mine));
}
