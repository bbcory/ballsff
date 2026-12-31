/**
 * The few seconds before a game starts, for any sport: when they may play, how long, and how they are skipped. What is shown is
 * the sport's own (football-show.ts gives shots). Rules, all of them here:
 *  - only with the arcade look on, only when a screen passes a key (a real game about to start: never online, a drill or practice),
 *    and once for that key: a game picked up again later does not show it again;
 *  - while it waits for the men, a plain dark screen is up: the game's own menus and field are not seen first, then hidden again;
 *  - it never keeps anybody waiting: it only starts if everything it needs is there as the field appears and nobody has touched the
 *    screen, it is over in six seconds at most, and any tap ends it at once. That tap reaches nothing underneath;
 *  - not with reduced motion on, and not on a phone that has had to turn its picture down.
 */
import { LoadingTip, type TipKind } from "../loading-tip";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { arcadeOn } from "@/lib/rebuild/arcade";
import type { PlaySim } from "@/lib/rebuild/play/sim";
import { athletesReady, loadAthletes } from "../../athlete/athlete";
import { heroReady, loadHero } from "../../athlete/hero";
import { has, type PackId, want } from "../../athlete/packs";
import type { Kit } from "../draw";
import { savedTier } from "../pace";
import type { CamWant } from "../stage3d";

/** A man starts a move `at` seconds into a shot. */
export interface Cue {
  id: string;
  move: string;
  at: number;
  flip: boolean;
  /** From the waist up, over his own run. */
  top: boolean;
  in: number;
  /** Begins this far into the move (0…1). */
  from?: number;
}
/** One camera shot: a stand-in the stage draws, moved along by `step`. `cam` null = the game's own camera. */
/** (Football's own kinds of stand-in and camera unless a sport says otherwise.) */
export interface Shot<V = PlaySim, C = CamWant> {
  T: number;
  view: V;
  cues: Cue[];
  cam: (t: number) => C | null;
  step: (t: number) => void;
  /** Words over it (a career night: what there is to say before the tip, so no card has to say it after). `call`: his name, as it is called. */
  say?: Said;
}
export interface Said {
  text: string;
  call?: string;
}
export type Show<V = PlaySim, C = CamWant> = Shot<V, C>[];

/** The most it may ever last (seconds), however its shots add up. */
export const LONGEST = 6.8;
/** How long after the field appears the men may still be on their way before it is left out. */
const PATIENCE = 2.5;
/** How long a scene that has begun waits for its first picture, in seconds. */
const HOLD = 12;
/** Whatever happens (no field at all, say), the dark screen before it is gone by then (ms). Basketball loads its court under it. */
const CURTAIN = { nfl: 6000, nba: 11000 } as const;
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
/** (`level` = how far this phone has had to turn that sport's picture down.) */
export const allowed = (key: string | undefined, level = savedTier()): key is string => !!key && arcadeOn() && !still() && level <= LEVEL && !seen(key);

/** Where it has got to. Plain state, so it can be tested without a screen. */
export class Opening<V = PlaySim, C = CamWant> {
  private shots: Show<V, C> | null = null;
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
  begin(dt: number, ready: boolean, make: () => Show<V, C> | null): boolean {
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
  /** Its first picture could not be drawn yet: back to its start, so that none of it runs unseen. */
  hold() {
    if (this.state !== "on" || this.n) return;
    this.t = 0;
    this.all = 0;
    this.cued = 0;
  }
  /** One picture further. Null once it is over. `cut` = the first picture of a shot. */
  /** (`real` = how long it really took since the last picture: a phone that stutters still gets every shot, in the same time.) */
  next(dt: number, real = dt): { shot: Shot<V, C>; t: number; cut: boolean; cues: Cue[] } | null {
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

/** The game's own things, out of sight. */
const HIDE = "[data-opening] > :not(canvas):not([data-opening-layer]) { visibility: hidden }";

export interface OpeningHook<V = PlaySim, C = CamWant> {
  /** Draws it if it is on. True when it has drawn this picture. */
  /** (`stage.blank` = the picture just asked for was not drawn, its paint is still being built: the scene waits at its start behind the words.) */
  frame: (stage: { cue: (id: string, move: string, c: Cue) => void; readonly blank?: boolean }, dt: number, busy: boolean, make: () => Show<V, C> | null, draw: (shot: Shot<V, C>, cam: C | null, cut: boolean) => void) => boolean;
  /** Any touch on the game before it starts: he is busy, so it doesn't. */
  touched: () => void;
  /** It has just ended on the real line-up. */
  landed: () => boolean;
  /** Everything it needs, on its way since the screen opened; null when it isn't going to play. (A screen that is loading anyway can ask for it with the rest.) */
  needs: () => Promise<void> | null;
  /** Its last picture is still on the screen (a tap may have ended it since). */
  showing: () => boolean;
  /** It isn't going to happen after all (nothing to draw it with): away with the dark screen. */
  drop: () => void;
  /** It is on, or about to be: the game's own things are out of sight. */
  on: boolean;
  layer: ReactNode;
}
/** `key` = the game about to start (undefined: never). `sport` = whose men and pack. `onStart` = its sound, if any. `tips` = what a line of help is about while he waits. */
export function useOpening<V = PlaySim, C = CamWant>(key: string | undefined, sport: "nfl" | "nba", onStart?: () => void, tips?: readonly TipKind[]): OpeningHook<V, C> {
  const [on, setOn] = useState(false);
  const [guard, setGuard] = useState(false);
  /** It has begun, and nothing of it could be drawn yet (seconds, on a first visit): the words stay, and no "Tap to skip". */
  const [dark, setDark] = useState(false);
  const [said, setSaid] = useState<Said | null>(null);
  const saying = useRef<Said | null>(null);
  const held = useRef({ on: false, for: 0, said: false });
  const run = useRef<Opening<V, C> | null>(null);
  // (Basketball's court keeps its own picture level, and says so itself.)
  const level = () => (sport === "nfl" ? savedTier() : 0);
  run.current ??= new Opening<V, C>(allowed(key, level()));
  const [due, setDue] = useState(() => run.current?.state === "waiting");
  const dueRef = useRef(due);
  /** The dark screen goes as soon as it is no longer waiting. */
  const settle = () => {
    if (!dueRef.current || run.current?.state === "waiting") return;
    dueRef.current = false;
    setDue(false);
  };
  const drop = () => {
    if (run.current?.state !== "waiting") return;
    run.current.stop();
    settle();
  };
  /** The game it was asked for as the screen opened. */
  const mine = useRef(key).current;
  /** When the last picture of it was drawn. */
  const clock = useRef(0);
  const shown = useRef(false);
  const needs = useRef<Promise<void> | null>(null);
  /** All of it has come (or failed to: then what is missing decides). */
  const came = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (run.current?.state === "waiting") {
      // Everything it needs, asked for as the screen opens (the field asks for the men too: they only come once).
      const all = [want(`${sport}-pregame` as PackId), loadAthletes(sport), loadHero(2, sport === "nfl"), loadHero(1, sport === "nfl")];
      needs.current = Promise.all(all.map((p) => Promise.resolve(p).catch(() => undefined))).then(() => void (came.current = true));
    }
    const late = setTimeout(() => {
      if (run.current?.state === "waiting") run.current.stop();
      if (dueRef.current && run.current?.state !== "waiting") {
        dueRef.current = false;
        setDue(false);
      }
    }, CURTAIN[sport]);
    return () => {
      clearTimeout(late);
      if (timer.current) clearTimeout(timer.current);
    };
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
    on: on || due,
    // (Behind the dark screen there is nothing to be busy with: a finger there doesn't cost him the scene.)
    touched: () => void (!dueRef.current && run.current?.state === "waiting" && run.current.stop()),
    drop,
    landed: () => !!run.current?.landed,
    showing: () => shown.current,
    needs: () => needs.current,
    frame(stage, dt, busy, make, draw) {
      const o = run.current!;
      shown.current = false;
      if (o.state === "over") {
        settle();
        return false;
      }
      if (busy || level() > LEVEL) {
        if (o.stop()) setOn(false);
        settle();
        return false;
      }
      if (o.state === "waiting") {
        // (Its own moves too: the men alone used to be enough, and then it was left out for want of a moment more.)
        const ready = came.current && athletesReady(sport) && heroReady(2, sport === "nfl") && heroReady(1, sport === "nfl");
        if (!o.begin(dt, ready, make)) {
          settle();
          // (Basketball's game runs from its first picture, and one step of it is too late for this: hold it behind the dark screen.)
          return sport === "nba" && dueRef.current;
        }
        remember(mine!);
        setOn(true);
        settle();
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
      const words = p.shot.say ?? null;
      if (words !== saying.current) ((saying.current = words), setSaid(words));
      const h = held.current;
      if (stage.blank && !h.said) {
        // (Not for ever: then the game opens without it.)
        if ((h.for += real || dt) > HOLD) {
          o.stop();
          setOn(false);
          setDark(false);
          return false;
        }
        o.hold();
        if (!h.on) ((h.on = true), setDark(true));
        return true;
      }
      if (h.on) ((h.on = false), setDark(false));
      if (!h.said) ((h.said = true), onStart?.());
      shown.current = true;
      for (const c of p.cues) if (has(c.move, sport)) stage.cue(c.id, c.move, c);
      return true;
    },
    layer:
      (due && !on) || (on && dark) ? (
        <>
          <style>{HIDE}</style>
          <div data-opening-layer="" role="status" className="absolute inset-0 z-[70] flex flex-col items-center justify-center gap-3 bg-background px-6" style={{ touchAction: "none" }} onPointerDown={(e) => e.stopPropagation()}>
            <span className="animate-pulse text-sm font-semibold text-muted-foreground">Taking the {sport === "nfl" ? "field" : "floor"}…</span>
            {tips && <LoadingTip kinds={tips} />}
          </div>
        </>
      ) : on || guard ? (
        <>
          {/* Nothing of the game's own is seen, read out or reached while it is on. */}
          {on && <style>{HIDE}</style>}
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
            {on && said && (
              <span className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col items-center bg-gradient-to-t from-background/90 via-background/55 to-transparent px-5 pb-14 pt-12 text-center" role="status">
                {said.call && <span className="font-display text-6xl leading-none animate-in fade-in zoom-in-95 duration-200">{said.call}</span>}
                <span className="mt-2 block max-w-[46ch] text-[15px] font-semibold leading-snug">{said.text}</span>
              </span>
            )}
            {on && <span className="jp-chip pointer-events-none absolute bottom-4 right-4">Tap to skip</span>}
          </button>
        </>
      ) : null,
  };
}
