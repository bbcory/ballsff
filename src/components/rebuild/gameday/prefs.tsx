/**
 * Jump In — how you like to play, kept on this device (not in the save: it's
 * about your thumbs, not your franchise).
 */
import { useCallback, useState } from "react";

/** Tap a receiver to throw to him: never, only when he's at or behind the line (screens, swings, flats), or always. */
export type TapThrow = "off" | "screens" | "on";
export interface JumpPrefs {
  tap: TapThrow;
}
const KEY = "bb-jumpin-prefs";
const DEFAULTS: JumpPrefs = { tap: "screens" };

function read(): JumpPrefs {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<JumpPrefs>;
    return { tap: raw.tap === "off" || raw.tap === "on" || raw.tap === "screens" ? raw.tap : DEFAULTS.tap };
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
export function JumpSettings({ prefs, update, onClose }: { prefs: JumpPrefs; update: (next: Partial<JumpPrefs>) => void; onClose: () => void }) {
  const cur = TAP_OPTIONS.find((o) => o.v === prefs.tap) ?? TAP_OPTIONS[1];
  return (
    <div className="pointer-events-auto mx-2 mt-2 rounded-2xl border border-white/15 bg-background/92 p-3 backdrop-blur-md">
      <div className="flex items-center justify-between">
        <span className="text-sm font-semibold">Controls</span>
        <button type="button" onClick={onClose} className="rounded-lg bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground">
          Done
        </button>
      </div>
      <div className="mt-2 text-xs font-semibold text-muted-foreground">Tap to throw</div>
      <div className="mt-1 grid grid-cols-3 gap-0.5 rounded-xl border border-border bg-surface p-0.5">
        {TAP_OPTIONS.map((o) => (
          <button key={o.v} type="button" onClick={() => update({ tap: o.v })} className={`h-9 rounded-lg text-sm font-semibold ${prefs.tap === o.v ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>
            {o.label}
          </button>
        ))}
      </div>
      <p className="mt-1.5 text-[11px] leading-4 text-muted-foreground">{cur?.note}</p>
    </div>
  );
}
