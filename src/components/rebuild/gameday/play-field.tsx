/**
 * Jump In — the field you play a down on: canvas, the 60-a-second loop, and
 * the controls. Used by the practice field and by real games.
 *
 * Throwing is a slingshot: put a finger down anywhere on the field, pull back
 * and let go. The throw goes opposite the pull; the farther the pull, the
 * farther the throw; hold the aim a moment and it's more accurate. It's a lob
 * unless Bullet is on (the button, or a second finger on the field while
 * aiming). Dragging clearly up the field instead makes the quarterback run
 * that way. A throw only ever leaves on a real release of a real pull: a tap,
 * a cancelled touch or a dead-zone drag does nothing.
 *
 * The stick (bottom left) moves the quarterback and steers whoever has the
 * ball; with the ball, dragging on the field steers too, a sideways flick is a
 * juke, up lowers the shoulder, down dives.
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { Slot } from "@/lib/rebuild/play/design";
import { haptic } from "@/lib/haptics";
import { crowdBed, setGameSound, sfx, unlockGameSound } from "./sound";
import { botStep, DT, isRunDrag, slingshot, type PlayResult, type PlaySim } from "@/lib/rebuild/play/sim";
import { drawFrame, fitView, Fx, toWorld, type Kit, type View } from "./draw";
import type { TapThrow } from "./prefs";

/** The parts of a pointer event the field uses. */
type PEvent = { clientX: number; clientY: number; pointerId: number; currentTarget: Element };

export type FieldPhase = "pre" | "live" | "run" | "done";

type Touch =
  | { kind: "aim"; id: number; at: number; x: number; y: number; cx: number; cy: number; dragAt: number; running?: boolean }
  | { kind: "steer"; id: number; at: number; x: number; y: number };

/** Pixels of pull for a full-power throw. */
const FULL_PULL = 150;

/** One line under your thumb saying what the big button is for right now. */
const D_HINT = { shed: "Blocked: tap the right side to get free", swat: "Right side: tap = SWAT, swipe up = PICK", hit: "Tap the right side to tackle", cover: "Your job: the blue line or ring", ret: "You picked it! Run it back" } as const;

/** Sound and vibration for one moment of a down. Good and bad depend on which side you're on. */
function react(e: string, s: PlaySim, onD: boolean, buzz: boolean) {
  const b = (k: Parameters<typeof haptic>[0]) => buzz && haptic(k);
  const r = s.result;
  const offGood = e === "td" || ((e === "pass" || e === "run") && (r?.yards ?? 0) >= 15);
  const offBad = e === "int" || e === "sack" || e === "fum";
  if (e === "snap") (sfx.snap(), crowdBed(true), b("light"));
  else if (e.startsWith("throw:")) (sfx.throw(e !== "throw:bullet"), b("light"));
  else if (e === "catch") (sfx.catch(), b("medium"));
  else if (e === "juke" || e === "dive" || e === "lunge" || e === "swat" || e === "shed") (sfx.juke(), b("light"));
  else if (e === "switch") sfx.tick();
  else if (e === "perfect") (sfx.star(), b("success"));
  else if (e === "ankles" || e === "handoff") sfx.tick();
  else if (e === "truck" || e === "broken") (sfx.bigHit(), b("medium"));
  else if (e.startsWith("star:")) (sfx.star(), b("success"));
  if (e === "pass" || e === "run" || e === "sack") (e === "sack" ? sfx.bigHit() : sfx.hit(), b(e === "sack" ? "warning" : "medium"));
  if (e === "pick" || e === "fumble") (sfx.bigHit(), onD ? sfx.cheer(false) : sfx.groan(), b(onD ? "success" : "warning"));
  if (e === "td" || e === "int" || e === "fum" || e === "pass" || e === "run" || e === "sack" || e === "inc" || e === "away") {
    sfx.whistle();
    if (onD ? offBad : offGood) (sfx.cheer(e === "td" || e === "int" || e === "fum"), b("success"));
    else if (onD ? offGood : offBad) (sfx.groan(), b("warning"));
    crowdBed(false);
  }
}

/** How many times each first-snaps reminder shows on this device. */
const COACH_TIMES = 3;
const COACH_KEY = "bb-jumpin-coach";
function coachCount(kind: "pass" | "run"): number {
  try {
    const v = JSON.parse(localStorage.getItem(COACH_KEY) ?? "{}") as Record<string, unknown>;
    return typeof v[kind] === "number" ? (v[kind] as number) : 0;
  } catch {
    return COACH_TIMES;
  }
}
function bumpCoach(kind: "pass" | "run") {
  try {
    const v = JSON.parse(localStorage.getItem(COACH_KEY) ?? "{}") as Record<string, number>;
    localStorage.setItem(COACH_KEY, JSON.stringify({ ...v, [kind]: (v[kind] ?? 0) + 1 }));
  } catch {
    /* private mode: no reminders */
  }
}

export function PlayField({
  sim,
  kit,
  toGo,
  onPhase,
  onResult,
  onPick,
  tap = "screens",
  side = "o",
  ready = false,
  sound = true,
  buzz = true,
  autoSwitch = false,
  human = false,
  onFrame,
  locked = false,
  bug,
  top,
  panel,
}: {
  /** The down being played. A new object = a new down. */
  sim: PlaySim | null;
  kit: Kit;
  /** Yards to the first-down line (0 hides it). */
  toGo: number;
  onPhase?: (p: FieldPhase) => void;
  onResult: (r: PlayResult, sim: PlaySim) => void;
  /** Before the snap, a tap on one of your backs or receivers (to give him a hot route) instead of snapping. */
  onPick?: ((slot: Slot, name: string) => void) | undefined;
  /** Drawn over the top of the field (snap hint, result banner). */
  top?: ReactNode;
  /** Which side the person is on. On defense the computer runs the offense and snaps once `ready` is true. */
  side?: "o" | "d" | undefined;
  ready?: boolean | undefined;
  /** Sound and vibration (from the Controls card). */
  sound?: boolean | undefined;
  buzz?: boolean | undefined;
  /** On defense: switch to the defender nearest the ball by itself. Off unless the setting is on. */
  autoSwitch?: boolean | undefined;
  /** The other side is a person on another phone: no computer offense, no auto-snap. */
  human?: boolean | undefined;
  /** Called every frame after the down has been stepped (online: the host sends the field from here). */
  onFrame?: ((sim: PlaySim, events: string[]) => void) | undefined;
  /** Look, don't touch: the field is a picture (online, while both players are still choosing). */
  locked?: boolean | undefined;
  /** Tap a receiver to throw: never, only at or behind the line, or always. */
  tap?: TapThrow | undefined;
  /** The score bug: floats over the top of the field. */
  bug?: ReactNode;
  /** Floats over the bottom of the field before the snap and after the play (call sheet, next-play button). */
  panel: ReactNode;
}) {
  const wrap = useRef<HTMLDivElement | null>(null);
  const deck = useRef<HTMLDivElement | null>(null);
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const view = useRef<View>({ w: 390, h: 600, s: 9, camY: 0, anchor: 0.7 });
  const simRef = useRef<PlaySim | null>(sim);
  const touch = useRef<Touch | null>(null);
  /** Defense: a second thumb on the right half of the field is the action thumb (tap = the main move, swipe up = go for the pick). */
  const act = useRef<{ id: number; at: number; x: number; y: number; fired: boolean } | null>(null);
  const bullet = useRef(false);
  /** Camera feel: shake, a beat of slow motion, a held frame on a big hit, a zoom punch, and a color wash on a score or a turnover. */
  const fx = useRef({ shake: 0, clock: 0, slow: 0, freeze: 0, punch: 0, wash: 0, washColor: "#ffffff" });
  const bits = useRef(new Fx());
  const calm = useRef(false);
  useEffect(() => {
    const q = typeof window !== "undefined" ? window.matchMedia?.("(prefers-reduced-motion: reduce)") : undefined;
    if (!q) return;
    const set = () => void (calm.current = q.matches);
    set();
    q.addEventListener?.("change", set);
    return () => q.removeEventListener?.("change", set);
  }, []);
  /** Downs already reported (kept across re-renders so a result is never sent twice). */
  const seen = useRef<{ reported: PlaySim | null; run: PlaySim | null }>({ reported: null, run: null });
  const cb = useRef({ onPhase, onResult, onPick, tap, side, ready, buzz, autoSwitch, human, onFrame, locked });
  cb.current = { onPhase, onResult, onPick, tap, side, ready, buzz, autoSwitch, human, onFrame, locked };
  useEffect(() => setGameSound(sound), [sound]);
  // Leaving the field stops the crowd.
  useEffect(() => () => crowdBed(false), []);
  const readyFor = useRef(0);
  /** On defense: what the one action button does right now, and who you are (for the label). */
  const [dAct, setDAct] = useState<"shed" | "swat" | "hit" | "cover" | "ret">("cover");
  const dActRef = useRef(dAct);

  const [phase, setPhaseState] = useState<FieldPhase>("pre");
  /** First few snaps on offense: a one-line reminder of how to throw or run, then it stays out of the way. */
  const [coach, setCoach] = useState<"pass" | "run" | null>(null);
  const coached = useRef<PlaySim | null>(null);
  useEffect(() => {
    if (side !== "o" || (phase !== "live" && phase !== "run") || !sim) return;
    const kind = phase === "live" ? "pass" : "run";
    if (coached.current === sim && (kind === "pass" || coach === "run")) return;
    coached.current = sim;
    const n = coachCount(kind);
    if (n >= COACH_TIMES) return setCoach(null);
    bumpCoach(kind);
    setCoach(kind);
    const t = setTimeout(() => setCoach((c) => (c === kind ? null : c)), kind === "pass" ? 3200 : 2600);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, sim, side]);
  const [isBullet, setIsBullet] = useState(false);
  const [stick, setStick] = useState<[number, number]>([0, 0]);

  const phaseNow = useRef<FieldPhase>("pre");
  const setPhase = (p: FieldPhase) => {
    phaseNow.current = p;
    setPhaseState(p);
    cb.current.onPhase?.(p);
  };
  const setBullet = (b: boolean) => {
    bullet.current = b;
    setIsBullet(b);
  };

  // A new down.
  useEffect(() => {
    simRef.current = sim;
    touch.current = null;
    view.current.camY = 0;
    setBullet(false);
    setStick([0, 0]);
    bits.current = new Fx();
    setPhase("pre");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sim]);

  // Size the canvas to its box.
  useEffect(() => {
    const box = wrap.current;
    const cv = canvas.current;
    if (!box || !cv) return;
    const fit = () => {
      const r = box.getBoundingClientRect();
      const dpr = Math.min(3, window.devicePixelRatio || 1);
      const w = Math.max(200, Math.round(r.width));
      const h = Math.max(200, Math.round(r.height));
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
      cv.style.width = `${w}px`;
      cv.style.height = `${h}px`;
      fitView(view.current, w, h);
      cv.getContext("2d")?.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(box);
    // iPhones: keep the long-press menu and text selection from taking a held finger off the field.
    const stop = (ev: Event) => ev.preventDefault();
    cv.addEventListener("touchstart", stop, { passive: false });
    cv.addEventListener("contextmenu", stop);
    return () => {
      ro.disconnect();
      cv.removeEventListener("touchstart", stop);
      cv.removeEventListener("contextmenu", stop);
    };
  }, []);

  /** Where the slingshot is pointing right now, in yards. */
  const aimOf = (s: PlaySim, t: Extract<Touch, { kind: "aim" }>) => {
    // The throw goes opposite to the pull, in any direction except clearly backwards (see slingshot).
    const sl = slingshot(t.cx - t.x, t.cy - t.y, FULL_PULL);
    if (!sl) return null;
    const d = Math.max(3, sl.power * s.armRange);
    const [rawX, rawY] = [s.qb.x + sl.dx * d, s.qb.y + sl.dy * d];
    // The line shows exactly where you're aiming (the quarterback's small nudge toward his man happens on release).
    return { x: rawX, y: rawY, rawX, rawY };
  };

  // The loop: fixed 60 steps a second for the play, one drawing per frame.
  useEffect(() => {
    let raf = 0;
    let prev = performance.now();
    let acc = 0;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.1, (now - prev) / 1000);
      prev = now;
      const s = simRef.current;
      const c = canvas.current?.getContext("2d");
      if (!s || !c) return;
      const v = view.current;
      fx.current.clock += dt;
      // A beat of slow motion on the big moments (the play itself still takes the same steps).
      fx.current.slow = Math.max(0, fx.current.slow - dt);
      // A held frame on the big hits: the play stops dead for a few hundredths of a second, then carries on.
      fx.current.freeze = Math.max(0, fx.current.freeze - dt);
      acc += fx.current.freeze > 0 ? 0 : dt * (fx.current.slow > 0 ? 0.35 : 1);
      const onD = cb.current.side === "d";
      if (onD && !cb.current.human && s.phase === "pre") {
        // The offense breaks the huddle and snaps it a beat after you say you're ready.
        readyFor.current = cb.current.ready ? readyFor.current + dt : 0;
        // The offense is the one who snaps it in a real game, so there's no wait: Ready means go.
        if (readyFor.current > 0.1) {
          s.snap();
          readyFor.current = 0;
          setPhase("live");
        }
      }
      while (acc >= DT) {
        acc -= DT;
        if (onD && !cb.current.human) botStep(s);
        s.step(DT);
      }
      const frameEvents = s.events.splice(0);
      for (const e of frameEvents) {
        // On defense the screen moves you to the play: the ball's in the air, or somebody just got it.
        if (onD && cb.current.autoSwitch && (e.startsWith("throw:") || e === "catch" || e === "handoff" || e === "scramble")) {
          if (s.switchDef(1)) touch.current = null;
        }
        // A beat of slow motion when the ball goes up, so there's time to find it (not online: both phones share one clock).
        if (onD && !cb.current.human && e.startsWith("throw:")) fx.current.slow = Math.max(fx.current.slow, 0.45);
        if (e === "perfect") bits.current.ring(s.ball.x, s.ball.y, "#5ad1ff", 0.6);
        if (e === "sack" || e === "pick" || e === "fumble" || e === "broken") fx.current.shake = 7;
        if (e === "pick") touch.current = null;
        if (e === "catch" || e === "ankles") fx.current.shake = 2.5;
        if (e === "td") fx.current.shake = 5;
        if (e === "td" || e === "pick" || (e === "catch" && (s.ball.y > 18 || s.o.los + s.ball.y >= 100))) fx.current.slow = 0.45;
        // The hit lands: hold the frame (never online, where both phones share one clock) and punch the camera in.
        const solo = !cb.current.human;
        if (e === "sack" || e === "pick" || e === "fumble" || e === "truck" || e === "broken") {
          if (solo) fx.current.freeze = 0.09;
          fx.current.punch = 1;
        } else if (e === "pass" || e === "run") {
          if (solo) fx.current.freeze = 0.045;
          fx.current.punch = Math.max(fx.current.punch, 0.45);
        } else if (e === "td") {
          fx.current.punch = 1;
          fx.current.wash = 1;
          fx.current.washColor = s.phase === "ret" || s.result?.kind === "int" || s.result?.kind === "fum" ? "#ffffff" : kit.oc;
        }
        if (e === "pick" || e === "fumble") {
          fx.current.wash = 0.7;
          fx.current.washColor = onD ? "#3ddc84" : "#f04a4a";
        }
        bits.current.on(e, s, kit);
        react(e, s, onD, cb.current.buzz);
      }
      bits.current.step(dt, s);
      cb.current.onFrame?.(s, frameEvents);
      if (onD) {
        const act = s.phase === "ret" ? "ret" : s.defAction === "hit" && s.phase !== "run" ? "cover" : s.defAction;
        if (act !== dActRef.current) setDAct((dActRef.current = act));
      }
      fx.current.shake *= 0.86;
      fx.current.punch *= Math.pow(0.0025, dt);
      fx.current.wash = Math.max(0, fx.current.wash - dt * 1.1);
      // The ball was snapped somewhere other than this screen's own tap (the other phone, online): show the controls.
      if (!s.result && phaseNow.current === "pre" && s.phase !== "pre" && s.phase !== "motion") setPhase(!onD && s.runner ? "run" : "live");
      if (s.result && seen.current.reported !== s) {
        seen.current.reported = s;
        touch.current = null;
        setPhase("done");
        cb.current.onResult(s.result, s);
      } else if (!onD && !s.result && s.phase === "run" && seen.current.run !== s) {
        seen.current.run = s;
        touch.current = null;
        setPhase("run");
      }
      // Camera: the line before the throw, then the ball.
      // A pick being run back goes the other way, so the camera looks ahead of him that way.
      const back = s.phase === "ret" || s.result?.kind === "int";
      const focus = back ? s.ball.y - 12 : s.phase === "air" ? s.ball.y - 6 : s.phase === "run" || s.phase === "done" ? s.ball.y - 5 : Math.min(0, s.qb.y + 7);
      // The field fills the screen and the HUD floats on it, so the line of scrimmage is kept clear of whatever is
      // open at the bottom (the call sheet before the snap, the controls during the play).
      const cover = deck.current?.offsetHeight ?? 0;
      const wantAnchor = onD ? 0.64 : s.phase === "pre" || s.phase === "motion" ? Math.max(0.4, Math.min(0.76, (v.h - cover - 8.5 * v.s) / v.h)) : 0.76;
      v.anchor += (wantAnchor - v.anchor) * Math.min(1, dt * 7);
      // Follow the ball the whole way: the camera only stops when the back of the end zone is just under the scoreboard
      // (or, going the other way, when the other end zone is at the bottom), so a long touchdown ends in the paint.
      const maxCam = 110 - s.o.los - (v.h * (v.anchor - 0.12)) / v.s;
      const minCam = back ? -s.o.los - 10 + (v.h * (1 - v.anchor - 0.1)) / v.s : -6;
      const want = Math.max(Math.min(minCam, 0), Math.min(maxCam, focus));
      // Ease toward it, quicker when the ball is getting away from the camera.
      const gap = want - v.camY;
      v.camY += gap * Math.min(1, dt * (3.5 + Math.min(4, Math.abs(gap) * 0.25)));
      const t = touch.current;
      const aim = t?.kind === "aim" && s.phase === "live" ? aimOf(s, t) : null;
      drawFrame(c, v, s, kit, {
        clock: fx.current.clock,
        // Phones set to reduce motion get a still camera: no shake, no punch-in, no flash of color.
        shake: calm.current ? 0 : fx.current.shake,
        punch: calm.current ? 0 : fx.current.punch,
        wash: !calm.current && fx.current.wash > 0.01 ? { color: fx.current.washColor, a: fx.current.wash } : undefined,
        toGo,
        fx: bits.current,
        side: cb.current.side,
        flip: onD,
        aim: aim && t?.kind === "aim" ? { x: aim.x, y: aim.y, kind: bullet.current ? "bullet" : "lob", settle: Math.min(1, (now - t.dragAt) / 450), pull: [t.x, t.y, t.cx, t.cy] } : undefined,
      });
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [kit, toGo]);

  // ---- the field
  const at = (e: PEvent): [number, number] => {
    const r = e.currentTarget.getBoundingClientRect();
    // On defense the field is drawn turned around, so a touch is turned around too.
    return cb.current.side === "d" ? [r.width - (e.clientX - r.left), r.height - (e.clientY - r.top)] : [e.clientX - r.left, e.clientY - r.top];
  };
  const onDown = (e: PEvent) => {
    if (cb.current.locked) return;
    const s = simRef.current;
    if (!s) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const [px, py] = at(e);
    if (cb.current.side === "d" && s.phase !== "pre" && !s.result) {
      // During the play the whole right half of the field is the action button, and a quick tap on the left half switches.
      const r = e.currentTarget.getBoundingClientRect();
      if (e.clientX - r.left > r.width * 0.5) {
        const a = { id: e.pointerId, at: performance.now(), x: e.clientX, y: e.clientY, fired: false };
        act.current = a;
        // Getting off a block or making the tackle can't wait for the finger to lift. With the ball in the air the
        // lift decides it: a tap swats, a swipe up goes for the interception.
        if (s.phase !== "ret" && s.defAction !== "swat") {
          if (s.defAction === "shed") s.shed();
          else s.lunge();
          a.fired = true;
        }
        return;
      }
    }
    if (cb.current.side === "d") {
      // On defense: before the snap a tap picks the defender you'll control; during the play a drag is his stick.
      // Before the snap: a tap on a defender takes him, a drag walks your man to where you want him.
      if (!s.result) touch.current = { kind: "steer", id: e.pointerId, at: performance.now(), x: px, y: py };
      return;
    }
    if (s.phase === "pre") {
      // A tap on one of your backs or receivers picks him for a hot route; anywhere else snaps it.
      if (cb.current.onPick) {
        const [wx, wy] = toWorld(view.current, px, py);
        const near = s.skill.find((r) => Math.hypot(r.x - wx, r.y - wy) < 2.4);
        if (near) return cb.current.onPick(near.role as Slot, near.p.n);
      }
      s.snap();
      setPhase(s.runner ? "run" : "live");
      return;
    }
    // A second finger while aiming flips lob / bullet.
    if (touch.current && touch.current.id !== e.pointerId) {
      if (touch.current.kind === "aim") setBullet(!bullet.current);
      return;
    }
    const now = performance.now();
    if (s.phase === "live") touch.current = { kind: "aim", id: e.pointerId, at: now, x: px, y: py, cx: px, cy: py, dragAt: now };
    else if (s.phase === "run") touch.current = { kind: "steer", id: e.pointerId, at: now, x: px, y: py };
  };
  const onMove = (e: PEvent) => {
    const s = simRef.current;
    const t = touch.current;
    if (!s || !t || t.id !== e.pointerId) return;
    const [px, py] = at(e);
    if (t.kind === "aim") {
      const was = Math.hypot(t.x - t.cx, t.y - t.cy) < 14;
      t.cx = px;
      t.cy = py;
      if (was) t.dragAt = performance.now();
      // Dragging up the field instead of pulling back: the quarterback runs the way the finger is going.
      const dx = px - t.x;
      const dy = py - t.y;
      const len = Math.hypot(dx, dy);
      // (Once he's running, he keeps running until the finger is clearly pulling back again.)
      if (s.phase === "live" && (isRunDrag(dx, dy) || (t.running && len >= 14 && dy < -len * 0.25))) {
        const k = Math.min(1, len / 60) / len;
        s.moveQb(dx * k, -dy * k);
        t.running = true;
      } else if (t.running) {
        s.moveQb(0, 0);
        t.running = false;
      }
    } else if (cb.current.side === "d") {
      // Before the snap a small wobble is a tap, not a move.
      if (s.phase !== "pre" || Math.hypot(px - t.x, py - t.y) > 12) s.moveDef((px - t.x) / 45, -(py - t.y) / 45);
    }
    else if (performance.now() - t.at > 120) s.steerDir((px - t.x) / 45, -(py - t.y) / 45);
  };
  const onUp = (e: PEvent) => {
    const s = simRef.current;
    const a = act.current;
    if (s && a && a.id === e.pointerId) {
      act.current = null;
      if (!a.fired && !s.result && s.phase !== "pre" && s.phase !== "ret") {
        const up = a.y - e.clientY;
        if (s.defAction === "swat") s.playBall(up > 34 && up > Math.abs(e.clientX - a.x) ? 1 : 0);
        else if (s.defAction === "shed") s.shed();
        else s.lunge();
      }
      return;
    }
    const t = touch.current;
    if (!s || !t || t.id !== e.pointerId) return;
    touch.current = null;
    const [px, py] = at(e);
    const now = performance.now();
    if (t.kind === "aim") {
      if (t.running) s.moveQb(0, 0);
      if (s.phase !== "live") return;
      const aim = aimOf(s, { ...t, cx: px, cy: py });
      // Only a real pull throws. Never a tap, never a drag that ended in the dead zone or while he was running.
      if (aim && !t.running) s.throwAt(aim.rawX, aim.rawY, bullet.current ? "bullet" : "lob", (now - t.dragAt) / 1000);
      else if (!t.running && cb.current.tap !== "off" && now - t.at < 300 && Math.hypot(px - t.x, py - t.y) < 10) {
        // Tap to throw (a setting): a clean, quick tap right on a receiver. With "screens" only a man at or behind
        // the line counts, which is where a pull is clumsiest.
        const [wx, wy] = toWorld(view.current, t.x, t.y);
        let best: string | null = null;
        let bd = 2.8;
        let depth = 0;
        for (const r of s.targets) {
          if (cb.current.tap === "screens" && r.y > 1.5) continue;
          const d = Math.hypot(r.x - wx, r.y - wy);
          if (d < bd) [best, bd, depth] = [r.id, d, Math.hypot(r.x - s.qb.x, r.y - s.qb.y)];
        }
        if (best) s.throwTo(best, 0, [0, 0], bullet.current ? "bullet" : depth > 18 ? "lob" : "touch");
      }
    } else if (cb.current.side === "d") {
      s.moveDef(0, 0);
      // A quick tap on the left half during the play: take the defender nearest the ball.
      if (s.phase !== "pre" && !s.result && now - t.at < 220 && Math.hypot(px - t.x, py - t.y) <= 12) s.switchDef();
      if (s.phase === "pre" && Math.hypot(px - t.x, py - t.y) <= 12) {
        const [wx, wy] = toWorld(view.current, px, py);
        const near = s.ents.filter((x) => x.side === "d").sort((a, b) => Math.hypot(a.x - wx, a.y - wy) - Math.hypot(b.x - wx, b.y - wy))[0];
        if (near && Math.hypot(near.x - wx, near.y - wy) <= 2.6) s.control(near.id);
      }
    } else {
      s.steerDir(0, 0);
      // Quick flicks: sideways = juke, up = lower the shoulder.
      if (now - t.at < 260) {
        if (Math.abs(px - t.x) > 30 && Math.abs(px - t.x) > Math.abs(py - t.y)) s.juke(px - t.x);
        else if (t.y - py > 38) s.truck();
        else if (py - t.y > 38) s.dive();
      }
    }
  };

  /** The system took the touch away (a call, a gesture, a second finger on some phones): drop it, throw nothing. */
  const onCancel = (e: PEvent) => {
    if (act.current?.id === e.pointerId) act.current = null;
    const t = touch.current;
    if (!t || t.id !== e.pointerId) return;
    touch.current = null;
    simRef.current?.moveQb(0, 0);
    simRef.current?.steerDir(0, 0);
  };

  // ---- the stick
  const padMove = (e: PEvent) => {
    const s = simRef.current;
    const r = e.currentTarget.getBoundingClientRect();
    let dx = (e.clientX - (r.left + r.width / 2)) / (r.width * 0.36);
    let dy = (e.clientY - (r.top + r.height / 2)) / (r.height * 0.36);
    const m = Math.hypot(dx, dy);
    if (m > 1) [dx, dy] = [dx / m, dy / m];
    setStick([dx, dy]);
    if (cb.current.side === "d") s?.moveDef(-dx, dy);
    else if (s?.phase === "live") s.moveQb(dx, -dy);
    else if (s?.phase === "run") s.steerDir(dx, -dy);
  };
  const padUp = () => {
    setStick([0, 0]);
    if (cb.current.side === "d") simRef.current?.moveDef(0, 0);
    else {
      simRef.current?.moveQb(0, 0);
      simRef.current?.steerDir(0, 0);
    }
  };
  // Leaving the pocket: carry the stick's direction over to the run.
  useEffect(() => {
    if (phase === "run" && (stick[0] || stick[1])) simRef.current?.steerDir(stick[0], -stick[1]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  const glass = "border border-white/15 bg-background/55 backdrop-blur-md";
  const pad = (
    <div
      className={`pointer-events-auto relative h-[118px] w-[118px] shrink-0 rounded-full ${glass}`}
      style={{ touchAction: "none" }}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        padMove(e);
      }}
      onPointerMove={(e) => (e.buttons || e.pointerType === "touch") && padMove(e)}
      onPointerUp={padUp}
      onPointerCancel={padUp}
      aria-label={phase === "run" ? "Run" : "Move"}
    >
      <div className="pointer-events-none absolute inset-3 rounded-full border border-white/10" />
      <div className="pointer-events-none absolute left-1/2 top-1/2 h-[52px] w-[52px] rounded-full bg-primary/90 shadow-lg" style={{ transform: `translate(calc(-50% + ${stick[0] * 30}px), calc(-50% + ${stick[1] * 30}px))` }} />
    </div>
  );
  const round = "pointer-events-auto flex items-center justify-center rounded-full font-display leading-none active:scale-95";

  return (
    <div ref={wrap} className="relative min-h-0 flex-1 overflow-hidden" onPointerDownCapture={unlockGameSound}>
      <canvas ref={canvas} className="block" style={{ touchAction: "none", WebkitTouchCallout: "none", WebkitUserSelect: "none" }} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onCancel} />
      {/* Heads-up display: everything below floats on the field and lets touches through wherever there's no button. */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex flex-col">
        {bug}
        {top}
      </div>
      {coach && !locked && (phase === "live" || phase === "run") && (
        <div className="pointer-events-none absolute inset-x-0 top-[44%] z-10 flex justify-center px-6">
          <span className="animate-in fade-in zoom-in-95 rounded-2xl bg-background/85 px-4 py-2 text-center text-sm font-semibold leading-snug shadow-lg duration-200">
            {coach === "pass" ? (
              <>
                Put a thumb down anywhere, <b>pull back</b> and let go to throw.
                <span className="mt-0.5 block text-[11px] font-normal text-muted-foreground">The stick moves your quarterback.</span>
              </>
            ) : (
              <>
                Steer with the stick.
                <span className="mt-0.5 block text-[11px] font-normal text-muted-foreground">Juke, truck and dive with the buttons, or swipe on the field.</span>
              </>
            )}
          </span>
        </div>
      )}
      {side === "d" && phase === "live" && <div className="pointer-events-none absolute inset-y-0 right-0 z-[5] w-1/2 border-l border-dashed border-foreground/15" />}
      <div ref={deck} className="pointer-events-none absolute inset-x-0 bottom-0 z-10 select-none px-2.5 pb-[calc(0.6rem+var(--safe-bottom,0px))]" style={{ touchAction: "none" }}>
        {side === "d" && phase === "live" ? (
          <div className="flex items-end justify-between">
            {pad}
            <div className="flex flex-col items-end gap-2">
              <span className="pointer-events-none rounded-full bg-background/85 px-2.5 py-1 text-[11px] font-semibold">{D_HINT[dAct]}</span>
              <div className="flex items-end gap-1.5 pr-1">
                <button type="button" onPointerDown={() => simRef.current?.switchDef()} className={`${round} ${glass} h-[46px] w-[46px] text-[9px]`}>
                  SWITCH
                </button>
                {dAct === "swat" && (
                  <button type="button" onPointerDown={() => simRef.current?.playBall(1)} className={`${round} h-[60px] w-[60px] border-2 border-primary bg-background/80 text-sm text-primary`}>
                    PICK
                  </button>
                )}
                <button
                  type="button"
                  onPointerDown={() => {
                    const x = simRef.current;
                    if (!x) return;
                    if (x.defAction === "shed") x.shed();
                    else if (x.defAction === "swat") x.playBall(0);
                    else x.lunge();
                  }}
                  className={`${round} h-[76px] w-[76px] text-lg ${dAct === "swat" ? "bg-foreground text-background" : "bg-primary/95 text-primary-foreground"}`}
                >
                  {dAct === "shed" ? "SHED" : dAct === "swat" ? "SWAT" : dAct === "ret" ? "GO" : "HIT"}
                </button>
              </div>
            </div>
          </div>
        ) : phase === "live" ? (
          <div className="flex items-end justify-between">
            {pad}
            <div className="flex items-end gap-2.5">
              <button type="button" onClick={() => simRef.current?.throwAway()} className={`${round} ${glass} h-14 w-14 text-[10px] text-foreground/80`}>
                THROW
                <br />
                AWAY
              </button>
              <button type="button" onClick={() => setBullet(!isBullet)} className={`${round} h-[84px] w-[84px] flex-col ${isBullet ? "bg-primary text-primary-foreground" : `${glass} border-2 border-primary/80`}`}>
                <span className="text-lg">{isBullet ? "BULLET" : "LOB"}</span>
                <span className="mt-1 font-sans text-[8px] font-bold uppercase tracking-wider opacity-70">tap to switch</span>
              </button>
            </div>
          </div>
        ) : phase === "run" ? (
          <div className="flex items-end justify-between">
            {pad}
            <div className="grid grid-cols-3 grid-rows-3 place-items-center" style={{ width: 178, height: 156 }}>
              <button type="button" onClick={() => simRef.current?.truck()} className={`${round} ${glass} col-start-2 row-start-1 h-[50px] w-[50px] text-[10px]`}>
                TRUCK
              </button>
              <button type="button" onClick={() => simRef.current?.juke(-1)} className={`${round} col-start-1 row-start-2 h-[58px] w-[58px] bg-primary/90 text-primary-foreground`} aria-label="Juke left">
                <ChevronLeft className="h-4 w-4" />
                <span className="text-xs">JUKE</span>
              </button>
              <button type="button" onClick={() => simRef.current?.juke(1)} className={`${round} col-start-3 row-start-2 h-[58px] w-[58px] bg-primary/90 text-primary-foreground`} aria-label="Juke right">
                <span className="text-xs">JUKE</span>
                <ChevronRight className="h-4 w-4" />
              </button>
              <button type="button" onClick={() => simRef.current?.dive()} className={`${round} ${glass} col-start-2 row-start-3 h-[50px] w-[50px] text-[10px]`}>
                {simRef.current?.scramble ? "SLIDE" : "DIVE"}
              </button>
            </div>
          </div>
        ) : (
          <div className="pointer-events-auto">{panel}</div>
        )}
      </div>
    </div>
  );
}
