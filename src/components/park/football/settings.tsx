/**
 * The settings of a Park football game: a gear at the top left, where basketball's Pause is. Sound, the two sliders, the camera
 * where the screen has a choice of it, how to play, Leave. Between downs it opens at once; during a down it waits for its end.
 * A game on this phone alone stands still while it is open; with a friend nothing is stopped.
 */
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Repeat, Settings2, Pause } from "lucide-react";
import { VolumeSliders } from "@/components/rebuild/gameday/audio/volume-sliders";
import { setGameSound } from "@/components/rebuild/gameday/sound";
import { holdGame } from "@/components/rebuild/gameday/sideways";
import { arcadeOn } from "@/lib/rebuild/arcade";

export type Gear = "shut" | "asked" | "open";
/** A tap on the gear, or a look at whether the down is over. Once open it stays open, whatever the field does. */
export function gearStep(at: Gear, what: "tap" | "look", between: boolean): Gear {
  if (what === "tap") return at !== "shut" ? "shut" : between ? "open" : "asked";
  return at === "asked" && between ? "open" : at;
}

export interface ParkSettingsProps {
  /** Nobody plays on another phone: the game stands still while the sheet is open. */
  solo: boolean;
  how: readonly string[];
  sound: boolean;
  onSound: (on: boolean) => void;
  /** Football's Vibration setting (new look). */
  buzz?: boolean | undefined;
  onBuzz?: ((on: boolean) => void) | undefined;
  /** The screen's choice of camera, where it has one. */
  camera?: { name: string; next: () => void } | undefined;
  onLeave: () => void;
}

const box = "h-11 rounded-xl border border-border bg-surface px-3 text-sm font-semibold text-foreground";

export function ParkSheet({ how, sound, onSound, buzz, onBuzz, camera, onLeave, onDone }: ParkSettingsProps & { onDone: () => void }) {
  return (
    <div role="dialog" aria-label="Settings" className="max-h-full w-[min(660px,100%)] overflow-y-auto overscroll-contain rounded-2xl border border-border bg-background p-3" style={{ touchAction: "pan-y" }}>
      <div className="flex items-center justify-between gap-2">
        <span className="font-display text-2xl leading-none text-foreground">Settings</span>
        <button type="button" onClick={onDone} className="h-11 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground">
          Done
        </button>
      </div>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-2">
        <div className="min-w-[240px] flex-1">
          <button type="button" aria-pressed={sound} onClick={() => onSound(!sound)} className={`${box} w-full`}>
            Sound: {sound ? "on" : "off"}
          </button>
          {sound && <VolumeSliders />}
          {arcadeOn() && onBuzz && (
            <button type="button" aria-pressed={!!buzz} onClick={() => onBuzz(!buzz)} className={`${box} mt-2 w-full`}>
              Vibration: {buzz ? "on" : "off"}
            </button>
          )}
          {camera && (
            <button type="button" onClick={camera.next} className={`${box} mt-2 flex w-full items-center justify-center gap-2`}>
              Camera: {camera.name}
              <Repeat className="h-4 w-4 text-primary" aria-hidden />
            </button>
          )}
        </div>
        <div className="flex min-w-[240px] flex-1 flex-col gap-2">
          <div>
            <div className="text-[13px] font-bold text-foreground">How to play</div>
            {how.map((line) => (
              <p key={line} className="mt-1 text-[13px] leading-snug text-muted-foreground">
                {line}
              </p>
            ))}
          </div>
          <button type="button" onClick={onLeave} className={`${box} mt-auto w-full`}>
            Leave game
          </button>
        </div>
      </div>
    </div>
  );
}

/** `between`: asked a few times a second, only while the gear waits for the down to end. */
/** `pauses`: a practice screen, new look, where this is the pause button (the same sign on every drill). */
export function ParkSettings({ between, pauses = false, ...sheet }: ParkSettingsProps & { between: () => boolean; pauses?: boolean }) {
  const [at, setAt] = useState<Gear>("shut");
  const { solo } = sheet;
  useEffect(() => {
    if (at === "shut" || (at === "open" && !solo)) return;
    const look = () => {
      // (Again and again: Resume on the pause menu, if a back swipe brought it up over the sheet, lets the game go.)
      if (at === "open") holdGame(true);
      else setAt((now) => gearStep(now, "look", between()));
    };
    look();
    const timer = setInterval(look, 150);
    return () => {
      clearInterval(timer);
      if (at === "open") holdGame(false);
    };
  }, [at, solo, between]);
  return (
    <>
      <button
        type="button"
        aria-label={pauses ? (at === "asked" ? "Pause opens after this down" : "Pause") : at === "asked" ? "Settings open after this down" : "Settings"}
        aria-pressed={at !== "shut"}
        onPointerDown={(e) => e.stopPropagation()}
        onClick={() => setAt(gearStep(at, "tap", between()))}
        className={`pointer-events-auto absolute left-[max(0.75rem,var(--side-l,0px))] top-[max(0.75rem,var(--safe-top,0px))] z-30 flex h-11 items-center gap-2 rounded-xl border-2 bg-background/85 px-3 text-[13px] font-bold text-foreground ${at === "asked" ? "border-primary" : "border-foreground/45"}`}
      >
        {pauses ? <Pause className="h-5 w-5" aria-hidden /> : <Settings2 className="h-5 w-5" aria-hidden />}
        {at === "asked" && "After this down"}
      </button>
      {at === "open" && (
        <Cover>
          <ParkSheet {...sheet} onSound={(on) => (setGameSound(on), sheet.onSound(on))} onDone={() => setAt("shut")} />
        </Cover>
      )}
    </>
  );
}

/** Over the whole game, turned with it: on the game's own full-screen box, whichever layer the gear itself sits in. */
function Cover({ children }: { children: React.ReactNode }) {
  const [on, setOn] = useState<HTMLElement | null>(null);
  return (
    <span ref={(el) => void (el && setOn(el.closest<HTMLElement>("[data-no-swipe-back]")))}>
      {on &&
        createPortal(
          <div className="absolute inset-0 z-[70] flex items-center justify-center bg-background/75 p-2" onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()}>
            {children}
          </div>,
          on,
        )}
    </span>
  );
}
