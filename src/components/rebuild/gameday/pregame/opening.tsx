/**
 * The few seconds before a game starts, for any sport: when they may play, how long, and how they are skipped. What is shown is
 * the sport's own (football-show.ts gives shots). Rules, all of them here:
 *  - only with the arcade look on, only when a screen passes a key (a real game about to start: never online, a drill or practice),
 *    and once for that key: a game picked up again later does not show it again;
 *  - it never keeps anybody waiting: it only starts if everything it needs is there as the field appears and nobody has touched the
 *    screen, it is over in six seconds at most, and any tap ends it at once. That tap reaches nothing underneath;
 *  - not with reduced motion on, and not on a phone that has had to turn its picture down.
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { arcadeOn } from "@/lib/rebuild/arcade";
import type { PlaySim } from "@/lib/rebuild/play/sim";
import { athletesReady, loadAthletes } from "../../athlete/athlete";
import { heroReady, loadHero } from "../../athlete/hero";
import { has, type PackId, want } from "../../athlete/packs";
import type { Kit } from "../draw";
import { savedTier } from "../pace";
import type { CamWant, Stage } from "../stage3d";

/** A man starts a move `at` seconds into a shot. */
export interface Cue {
  id: string;
  move: string;
  at: number;
  flip: boolean;
  /** From the waist up, over his own run. */
  top: boolean;
  in: number;
}
/** One camera shot: a stand-in the stage draws, moved along by `step`. `cam` null = the game's own camera. */
export interface Shot {
  T: number;
  view: PlaySim;
  cues: Cue[];
  cam: (t: number) => CamWant | null;
  step: (t: number) => void;
}
export type Show = Shot[];

/** The most it may ever last (seconds), however its shots add up. */
export const LONGEST = 6;
/** How long after the field appears the men may still be on their way before it is left out. */
const PATIENCE = 2.5;
/** A finger that skipped it is kept off the game for this long after it lifts (the click a phone makes up comes late). */
const SWALLOW = 380;
/** The lowest picture level (pace.ts) it still plays on. */
const LEVEL = 1;
const KEY = "bb-opening";
const seen = (key: string) => {
  try {
    return localStorage.getItem(KEY) === key;
  } catch {
    return false;
  }
};
const remember = (key: string) => {
  try {
    localStorage.setItem(KEY, key);
  } catch {
    /* private mode: a reload could show it again */
  }
};
const still = () => typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
/** May it play at all, here and now? */
export const allowed = (key: string | undefined): key is string => !!key && arcadeOn() && !still() && savedTier() <= LEVEL && !seen(key);

/** Where it has got to. Plain state, so it can be tested without a screen. */
export class Opening {
  private shots: Show | null = null;
  private n = 0;
  private t = 0;
  private all = 0;
  private waited = 0;
  /** Up to when this shot's cues have been given. */
  private cued = 0;
  state: "waiting" | "on" | "over";
  /** It ran to its last picture, the line-up the game starts from (not skipped). */
  landed = false;
  constructor(go: boolean) {
    this.state = go ? "waiting" : "over";
  }
  /** Somebody touched the screen, or there is something else to look at. True if that ended it while it was on. */
  stop(): boolean {
    const was = this.state === "on";
    this.state = "over";
    return was;
  }
  /** `ready` = the men are there; `make` = null when something it needs is missing (then it is left out). */
  begin(dt: number, ready: boolean, make: () => Show | null): boolean {
    if (this.state !== "waiting") return false;
    this.waited += dt;
    if (!ready) {
      if (this.waited > PATIENCE) this.state = "over";
      return false;
    }
    this.shots = make();
    this.state = this.shots?.length ? "on" : "over";
    return this.state === "on";
  }
  /** One picture further. Null once it is over. `cut` = the first picture of a shot. */
  /** (`real` = how long it really took since the last picture: a phone that stutters still gets every shot, in the same time.) */
  next(dt: number, real = dt): { shot: Shot; t: number; cut: boolean; cues: Cue[] } | null {
    if (this.state !== "on" || !this.shots) return null;
    let cut = this.all === 0 && this.t === 0;
    if (!cut) {
      this.t += Math.max(dt, Math.min(real, 0.25));
      this.all += real;
    } else this.all = 1e-6;
    let shot = this.shots[this.n];
    if (shot && this.t >= shot.T) {
      this.t -= shot.T;
      this.n++;
      this.cued = 0;
      cut = true;
      shot = this.shots[this.n];
    }
    // (Over before the picture that would take it past its limit, however slow the phone.)
    if (!shot || this.all + real > LONGEST) {
      this.landed = !shot;
      this.state = "over";
      return null;
    }
    shot.step(this.t);
    // (Not on a cut: the men are only put in their places by that picture.)
    const from = this.cued;
    const cues = cut ? [] : shot.cues.filter((c) => c.at >= from && c.at < this.t);
    if (!cut) this.cued = this.t;
    return { shot, t: this.t, cut, cues };
  }
}

export interface OpeningHook {
  /** Draws it if it is on. True when it has drawn this picture. */
  frame: (stage: Stage, dt: number, busy: boolean, make: () => Show | null, draw: (shot: Shot, cam: CamWant | null, cut: boolean) => void) => boolean;
  /** Any touch on the game before it starts: he is busy, so it doesn't. */
  touched: () => void;
  /** It has just ended on the real line-up. */
  landed: () => boolean;
  on: boolean;
  layer: ReactNode;
}
/** `key` = the game about to start (undefined: never). `sport` = whose men and pack. `onStart` = its sound, if any. */
export function useOpening(key: string | undefined, sport: "nfl" | "nba", onStart?: () => void): OpeningHook {
  const [on, setOn] = useState(false);
  const [guard, setGuard] = useState(false);
  const run = useRef<Opening | null>(null);
  run.current ??= new Opening(allowed(key));
  /** The game it was asked for as the screen opened. */
  const mine = useRef(key).current;
  /** When the last picture of it was drawn. */
  const clock = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (run.current?.state === "waiting") {
      // Everything it needs, asked for as the screen opens (the field asks for the men too: they only come once).
      void want(`${sport}-pregame` as PackId);
      void loadAthletes(sport).catch(() => undefined);
      void loadHero(2, sport === "nfl").catch(() => undefined);
      void loadHero(1, sport === "nfl").catch(() => undefined);
    }
    return () => void (timer.current && clearTimeout(timer.current));
  }, [sport]);
  const skip = () => {
    if (!run.current?.stop()) return;
    setOn(false);
    setGuard(true);
  };
  const lift = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setGuard(false), SWALLOW);
  };
  return {
    on,
    touched: () => void (run.current?.state === "waiting" && run.current.stop()),
    landed: () => !!run.current?.landed,
    frame(stage, dt, busy, make, draw) {
      const o = run.current!;
      if (o.state === "over") return false;
      if (busy || savedTier() > LEVEL) {
        if (o.stop()) setOn(false);
        return false;
      }
      if (o.state === "waiting") {
        const ready = athletesReady(sport) && heroReady(2, sport === "nfl") && heroReady(1, sport === "nfl");
        if (!o.begin(dt, ready, make)) return false;
        remember(mine!);
        setOn(true);
        onStart?.();
      }
      const now = performance.now();
      // (A game that is paused holds it; so does an app put away.)
      const real = !dt || !clock.current ? 0 : Math.min(1, (now - clock.current) / 1000);
      clock.current = now;
      const p = o.next(dt, real);
      if (!p) {
        setOn(false);
        return false;
      }
      draw(p.shot, p.shot.cam(p.t), p.cut);
      for (const c of p.cues) if (has(c.move, sport)) stage.cue(c.id, c.move, c);
      return true;
    },
    layer:
      on || guard ? (
        <>
          {/* Nothing of the game's own is seen, read out or reached while it is on. */}
          {on && <style>{"[data-opening] > :not(canvas):not([data-opening-layer]) { visibility: hidden }"}</style>}
          <button
            type="button"
            data-opening-layer=""
            aria-label="Skip the introduction"
            className="absolute inset-0 z-[70] block h-full w-full cursor-default bg-transparent"
            style={{ touchAction: "none", WebkitTouchCallout: "none" }}
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              // (The finger stays this layer's until it lifts, wherever it goes.)
              e.currentTarget.setPointerCapture(e.pointerId);
              if (timer.current) clearTimeout(timer.current);
              skip();
            }}
            onPointerUp={lift}
            onPointerCancel={lift}
            onClick={(e) => {
              // (A keyboard or a screen reader only ever clicks.)
              e.preventDefault();
              e.stopPropagation();
              skip();
              lift();
            }}
          >
            {on && <span className="jp-chip pointer-events-none absolute bottom-4 right-4">Tap to skip</span>}
          </button>
        </>
      ) : null,
  };
}
