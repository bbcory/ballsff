/**
 * The kickoff by hand (Gameday, new look, its own switch: KICKOFF_HAND): Deep, Squib or Onside, then the same pull as every kick.
 * What it comes to is kick-hand.ts and kick.ts, no dice; from the foot on it is seen as a watched one is (kick-watch.tsx): the flight,
 * the man under it, the run back to where the word says, and the tackle.
 */
import { useEffect, useRef, useState } from "react";

import { backFor, paceFor } from "@/components/career/nfl/engine/kick-watch";
import { want } from "@/components/rebuild/athlete/packs";
import { haptic } from "@/lib/haptics";
import type { Kick } from "@/lib/career/nfl/engine/kicks";
import { kickoffWord, onsideWord } from "@/lib/career/nfl/engine/my-kick";
import type { Lineup } from "@/lib/rebuild/depth";
import type { KickInput } from "@/lib/rebuild/play/kick";
import { handOnside, kickoff, RING, strike, type Pull } from "@/lib/rebuild/play/kick-hand";
import { hushKick, kickSounds } from "./audio/kicks";
import type { Kit } from "./draw";
import { FIELD_WAIT, FieldComing, KickByHand } from "./kick-by-hand";
import { kickCam } from "./kick-cam";
import { breaksDown } from "./kick-cover";
import { cue, planReturn, returnStep, SET, type Man, type ReturnKick, type Told } from "./kick-return";
import { kickSet, type KickSet } from "./kick-set";
import { FOOT_AT, kickerSpot } from "./kick-team";
import { kickUnit } from "./kick-unit";
import { pullClock } from "./pull-clock";
import { startUp } from "@/lib/rebuild/start-load";
import { standsStill } from "./sideways";
import type { Stage } from "./stage3d";

export type KickoffWay = "deep" | "squib" | "onside";
const WAYS = [["deep", "Deep"], ["squib", "Squib"], ["onside", "Onside"]] as const;
/** Seconds in the air, and how high (yards). */
const AIR = { deep: 2.3, squib: 1.6, onside: 1.1 } as const, PEAK = { deep: 20, squib: 6, onside: 2.2 } as const;

/** What a pull comes to: the word the game books, what is said, and the same as something to see. */
export function kickedOff(way: KickoffWay, kpw: number, k: KickInput): { word: string; line: string; kick: Kick; x: number } {
  const base: Kick = { kind: "ko", ours: true, good: false, togo: 0, yl: 35, far: 0, back: null, touchback: false, forWhat: null, q: 1, left: 0, text: "" };
  const x = 20 + k.aim * 13;
  if (way === "onside") {
    const got = handOnside(k);
    return { word: onsideWord(got), line: got ? "WE GET THE BALL" : "THEY GET THE BALL", kick: { ...base, onside: got ? "got" : "lost", far: 12 }, /* (To the camera's side, unless he has pulled it well off.) */ x: k.aim < -0.14 ? 14 : 26 };
  }
  const r = kickoff(way, kpw, k), word = kickoffWord(r), to = r.theirs;
  if (r.end === "touchback") return { word, line: `TOUCHBACK, BALL ON THE ${to}`, kick: { ...base, touchback: true, far: to === 35 ? 68 : 62, to }, x };
  // (Nobody touches it: it rolls dead short, or over the sideline.)
  if (r.end === "short") {
    const wide = Math.abs(k.aim) > 0.7;
    return { word, line: `${wide ? "OUT OF BOUNDS" : "TOO SHORT"}, BALL ON THE ${to}`, kick: { ...base, touchback: true, far: Math.min(60, r.carry), to }, x: wide ? (k.aim > 0 ? 43 : -3) : x };
  }
  const far = Math.min(64, r.carry), back = Math.max(1, to - (65 - far));
  return { word, line: `OUT TO THE ${to}`, kick: { ...base, far, back, to }, x };
}

/** A short one: the nearest three of each side go for it, and the one who gets it has it. `t`: seconds since the foot. Gives his id once he is there. */
export function scramble(men: Man[], at: { x: number; y: number }, got: boolean, t: number, dt: number): string | null {
  const far = (m: Man) => Math.hypot(m.x - at.x, m.y - at.y), side = got ? "o" : "d";
  let has: string | null = null;
  for (const team of ["o", "d"]) {
    const near = men.filter((m) => m.side === team && m.id !== "K" && m.id !== "R").sort((a, b) => far(a) - far(b) || (a.id < b.id ? -1 : 1)).slice(0, 3), his = team === side ? near[0] : undefined;
    // (He goes to the ball, the rest to places of their own on their side of it, left to right as they come.)
    const rest = near.filter((m) => m !== his).sort((a, b) => a.x - b.x), back = team === "o" ? -1.5 : 1.5;
    for (const m of near) {
      const n = rest.indexOf(m), tx = at.x + (n < 0 ? 0 : (n - (rest.length - 1) / 2) * 1.7) - m.x, ty = at.y + (n < 0 ? back * 0.2 : back) - m.y, d = Math.hypot(tx, ty) || 1, go = Math.min(d, 7.5 * dt);
      (m.x += (tx / d) * go), (m.y += (ty / d) * go);
      (m.vx = dt > 0 ? ((tx / d) * go) / dt : 0), (m.vy = dt > 0 ? ((ty / d) * go) / dt : 0), (m.dir = Math.atan2(at.x - m.x, at.y - m.y)), (m.pose = go > 0.01 ? "run" : "set");
    }
    if (his && t >= AIR.onside && far(his) < 0.6) has = his.id;
  }
  return has;
}

interface Props {
  kit: Kit;
  who: { off: Lineup; def: Lineup };
  kpw: number;
  /** null = "Sim it": the coach's kicker, as ever. */
  onDone: (word: string | null) => void;
  /** "Kicker does the rest today": this one and all that come in this game. */
  onRest?: (() => void) | undefined;
}
export function KickoffByHand(p: Props) {
  const [way, setWay] = useState<KickoffWay>("deep"), [again, setAgain] = useState(0);
  // (For an onside kick both teams line up another way.)
  return <Kickoff key={`${way === "onside" ? "near" : "far"}${again}`} {...p} way={way} onWay={setWay} onLost={() => setAgain((n) => n + 1)} />;
}

function Kickoff({ kit, who, kpw, onDone, onRest, way, onWay, onLost }: Props & { way: KickoffWay; onWay: (w: KickoffWay) => void; /** A pull that was taken away (a call): it starts over. */ onLost: () => void }) {
  const gl = useRef<HTMLCanvasElement | null>(null), wound = useRef(false), made = useRef<ReturnType<typeof kickedOff> | null>(null), field = useRef(false), sent = useRef(false);
  const ways = useRef(way), done = useRef(onDone);
  (ways.current = way), (done.current = onDone);
  const [step, setStep] = useState<"pull" | "air">("pull"), [call, setCall] = useState<string | null>(null);
  // (Nobody pulls before he sees what he kicks at: see kick-meter.tsx.)
  const [there, setThere] = useState(false), [slow, setSlow] = useState(false);
  useEffect(() => void (there && startUp()), [there]);
  const go = (word: string | null) => {
    if (sent.current) return;
    sent.current = true;
    done.current(word);
  };
  useEffect(() => {
    if (there) return;
    const t = setTimeout(() => setThere(true), FIELD_WAIT * 1000), w = setTimeout(() => setSlow(true), 500);
    return () => (clearTimeout(t), clearTimeout(w));
  }, [there]);
  useEffect(() => {
    const at = gl.current;
    if (!at) return;
    let cv: HTMLCanvasElement = at, dead = false, raf = 0, st: Stage | null = null, back: (() => void) | undefined, set: KickSet | null = null;
    const near = ways.current === "onside", kk = near ? "onside" : "kickoff";
    const { fake, ball, sim } = kickUnit("ko", 35, who, near), men = (fake as unknown as { ents: Man[] }).ents, K = sim.byId.get("K"), man = sim.byId.get("R") as Man | undefined;
    const plan = man ? planReturn(men) : null, toldHim: Told = {}, low = new Set<string>();
    const straight = () => kickedOff(ways.current, 80, near ? { power: 0.55, aim: 0 } : { power: 0.8, aim: 0 });
    /** On its way before the thumb has let go: straight ahead, then softly over to its own way. */
    let guess = straight(), known = false, off: [number, number, number] | null = null, since = 0;
    void want("nfl-kicks");
    // (Seconds from the foot: before it below nothing, and it stands still until the pull.)
    let t = -FOOT_AT, clock = 0, prev = performance.now(), team = false, begun = false, down = false, seen = false, cut = -1, told = 0, sung = false;
    // (The run-up keeps to the ring's clock: pull-clock.ts.)
    const pulls = pullClock();
    const shot = { kind: near ? ("onside" as const) : ("kickoff" as const), from: 0, hang: AIR[ways.current], posts: 75, seed: Math.round(kpw) };
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const real = Math.max(0, Math.min(0.1, (now - prev) / 1000)), slow = pulls(real), dt = wound.current && t < RING.over ? slow : real;
      prev = now;
      if (standsStill(!!st?.up)) return hushKick();
      if (!st) return;
      clock += dt;
      if (!seen && st.up) (seen = true), setThere(true);
      if (!wound.current) {
        if (K) [K.x, K.y] = kickerSpot(kk, [20, 0], st.tallOf("K") || 3);
      } else {
        if (!begun) {
          begun = true;
          guess = straight();
          shot.hang = AIR[ways.current];
          team = st.kickTeam(kk, ways.current === "squib" ? "squib" : undefined, 0);
          if (!team) st.play("K", "kick", 0.5);
        }
        t += dt;
        (fake as { t: number }).t = t + FOOT_AT;
      }
      const it = made.current ?? guess, kick = it.kick, dur = AIR[ways.current], k = Math.max(0, Math.min(1, t / dur)), end = { x: it.x, y: kick.far }, runs = backFor(kick);
      const how: ReturnKick = { kind: "ko", fair: false, touchback: kick.touchback, td: false }, shown = near ? 0.9 : !kick.touchback && runs ? SET + runs + 0.4 : 0, mine = !!made.current;
      if (t > 0) {
        if (!sung) (sung = true), kickSounds({ hang: dur, home: true });
        fake.phase = "air";
        const [wx, wy, wz] = [ball.x, ball.y, ball.z];
        ball.x = 20 + (end.x - 20) * k;
        ball.y = end.y * k;
        ball.z = 4 * PEAK[ways.current] * k * (1 - k) + (!near && !kick.touchback ? 2.1 * k : 0);
        if (mine && !known) {
          known = true;
          // (From where it was over to its own way, in a quarter of a second.)
          if (t > dt) (off = [wx - ball.x, wy - ball.y, wz - ball.z]), (since = t);
        }
        if (off) {
          const soft = Math.exp(-(t - since) * 14);
          (ball.x += off[0] * soft), (ball.y += off[1] * soft), (ball.z += off[2] * soft);
        }
        ball.air = k < 1 ? { x0: 20, y0: 0, x1: end.x, y1: end.y, t: k * dur, dur, peak: PEAK[ways.current], to: "", kind: "lob" } : null;
      }
      if (plan && !near && t > -1 && begun) {
        const late = Math.max(0, t - dur);
        if (!down) returnStep(men, plan, how, end, { k, late, gone: t, air: dur, dt, runs, pace: paceFor(kick) });
        for (const id of breaksDown(men, low, late > 0 && !how.touchback)) st.returnMove(id, "tkReady", 0.7);
        if (!down && plan.last.length && late >= runs + SET) {
          down = true;
          st.kickTackle(plan.last[0]!, plan.last[1]);
          for (const m of men) (m.vx = 0), (m.vy = 0), m.pose === "run" && (m.pose = "set");
        }
        const now2 = man && !down ? cue(toldHim, how, plan, { left: (1 - k) * dur, k, late, gone: t, fast: Math.hypot(man.vx, man.vy) }) : null;
        if (now2) st.returnMove("R", now2.move, now2.secs);
        if (kick.touchback) {
          const on = Math.min(1, late / 0.8);
          if (late > 0) (ball.y = end.y + 4 * on * (2 - on)), (ball.z = 1.2 * Math.abs(Math.sin(on * Math.PI * 2)) * (1 - on) + 0.2);
        } else if (late > 0 && man) (ball.held = "R"), (ball.x = man.x), (ball.y = man.y), (ball.z = 1.1);
      }
      if (near && t > 0) {
        // (Whose it is is only known once the thumb has let go: a hair before that they all just start.)
        const who = scramble(men, end, kick.onside === "got", t, dt);
        if (k >= 1) who ? (ball.held = who) : (ball.z = 0.25);
      }
      // (A run back is called once he is down.)
      if (mine && !told && t > dur + shown) (told = 1), setCall(it.line), near && st.gladFor(kick.onside === "got" ? "o" : "d");
      set?.tick(dt);
      const dpr = Math.min(2, devicePixelRatio || 1);
      if (cv.width !== Math.round(cv.clientWidth * dpr)) st.resize(cv.clientWidth, cv.clientHeight, dpr);
      const c = kickCam(shot, t <= 0 ? -1 : t, ball, man && !near && !kick.touchback ? man : undefined, { w: cv.clientWidth, h: cv.clientHeight });
      // (A short one is over in ten yards: from the sideline the men on the ball were specks.)
      st.aim(near && t > 0 && c.want.round ? { ...c.want, back: 17, height: 5.5 } : c.want, dt, t <= 0 || c.cut !== cut);
      cut = c.cut;
      st.frame(sim, kit, { clock, shake: 0, toGo: 0, side: "o", noRing: true, kickBall: ball.air ? Math.min(1, ball.air.t * 3) : 0 }, dt);
      if (mine && t > dur + shown + 1.3) go(made.current!.word);
    };
    raf = requestAnimationFrame(loop);
    void import("./stage3d").then((m) => m.stageReady().then(() => m)).then((m) => {
      if (dead) return;
      if (!m.canStage()) return setThere(true);
      const lent = m.borrowStage(cv);
      [st, cv, back] = [lent.stage, lent.canvas, lent.back];
      field.current = true;
      // (The last touchdown may still be on the signs.)
      st.quiet();
      set = kickSet({ kind: "tee", y: 0, x: 20 });
      st.put3d(set.group, 20, 0);
    });
    return () => {
      dead = true;
      cancelAnimationFrame(raf);
      hushKick();
      if (set) st?.take3d(set.group), set.dispose();
      st = null;
      field.current = false;
      back?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const release = (p: Pull) => {
    const k = strike(p);
    made.current = kickedOff(ways.current, kpw, { power: Math.round(k.power * 1000) / 1000, aim: Math.round(k.aim * 1000) / 1000 });
    setStep("air");
    // (No field on this phone: the word alone.)
    if (!field.current) go(made.current.word);
  };
  return (
    <div className="fixed inset-0 z-[60] bg-background" style={{ touchAction: "none" }}>
      <canvas ref={gl} className="absolute inset-0 block h-full w-full" />
      {!there && slow && <FieldComing onSim={() => go(null)} />}
      {there && step === "pull" && (
        <KickByHand kind="kickoff" title="Kickoff" note={way === "onside" ? "Half a pull, dead straight" : way === "squib" ? "Low and bouncing, a short run back" : "All the way: touchback, the 35. A bit less: he has to run it out"} choices={WAYS} choice={way} onChoose={(w) => onWay(w as KickoffWay)} onWindup={() => (wound.current = true)} onKick={release} onLost={onLost} onSim={() => go(null)} />
      )}
      {there && step === "pull" && onRest && (
        <button type="button" onPointerDown={(e) => e.stopPropagation()} onClick={() => !sent.current && !wound.current && ((sent.current = true), onRest())} className="absolute bottom-[calc(1rem+var(--safe-bottom,0px))] right-4 h-12 max-w-[34%] rounded-xl bg-background/85 px-4 text-[13px] font-semibold leading-tight">
          Kicker does the rest today
        </button>
      )}
      {step === "air" && (
        <button type="button" aria-label="Tap to skip" className="absolute inset-0 block h-full w-full select-none" onPointerDown={() => (haptic("light"), made.current && go(made.current.word))}>
          <span className="absolute bottom-[calc(.75rem+var(--safe-bottom,0px))] right-4 rounded-md bg-background/80 px-2 py-1 text-[13px] text-muted-foreground">Tap to skip</span>
        </button>
      )}
      {call && (
        <div className="pointer-events-none absolute inset-x-0 bottom-[calc(1rem+var(--safe-bottom,0px))] flex justify-center">
          <span className="animate-in zoom-in-75 fade-in rounded-2xl bg-background/85 px-5 py-2 font-display text-4xl duration-200">{call}</span>
        </div>
      )}
    </div>
  );
}
