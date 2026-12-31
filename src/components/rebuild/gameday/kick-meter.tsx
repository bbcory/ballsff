/**
 * Jump In — the kick meter. Two taps: the first stops the needle (aim), the
 * second stops the bar (power). What the two numbers do is decided by
 * lib/rebuild/play/kick.ts; this only collects them.
 */
import { type RefObject, useEffect, useRef, useState } from "react";
import { arcadeOn } from "@/lib/rebuild/arcade";
import { StripWord } from "./td-strip";

import { gameBuzz } from "@/lib/buzz";
import { fgNeed, fgWindow, ONSIDE, puntNet, type KickInput } from "@/lib/rebuild/play/kick";
import { fieldGoal, handWindow, punt, rangeWord, RING, strike, type Pull, type Punt, type PuntKind } from "@/lib/rebuild/play/kick-hand";

import type { Kit } from "./draw";
import { FIELD_WAIT, FieldComing, KickByHand } from "./kick-by-hand";
import { BLOCK_CUT, blockedCam, kickCam, type KickShot } from "./kick-cam";
import { hushKick, kickHeard, kickSounds } from "./audio/kicks";
import { kickSet, type KickSet } from "./kick-set";
import { HAS_IT, HOLDER_FACES, PICKED_AT, holderSpot, kickerSpot } from "./kick-team";
import { kickUnit } from "./kick-unit";
import { want } from "@/components/rebuild/athlete/packs";
import { pullClock } from "./pull-clock";
import { startUp } from "@/lib/rebuild/start-load";
import { isPaused, isSideways, standsStill } from "./sideways";
import type { Lineup } from "@/lib/rebuild/depth";
import type { Stage } from "./stage3d";
import { sfx, unlockGameSound } from "./sound";
import { small } from "@/components/rebuild/gameday/small";

/** Who is kicking it. */
const KickerName = ({ p }: { p: { n: string; j?: string | undefined } | undefined }) =>
  p ? (
    <div className="text-sm font-semibold leading-tight">
      {p.j ? `#${p.j} ` : ""}
      {p.n}
    </div>
  ) : null;

const PUNTS = [["far", "Far"], ["high", "High"], ["pin", "Pin it"]] as const;

interface MeterProps {
  /** An extra point: quick, and called one. */
  xp?: boolean | undefined;
  /** Over the picture, by hand: instead of "47-yard field goal". */
  title?: string | undefined;
  /** A field goal or extra point by pull and release instead of the two taps (kick-hand.ts). Never between two phones. */
  hand?: boolean | undefined;
  /** By hand: they get to this one, whatever the thumb does: who (a place in their line, kick-block.ts). */
  blocked?: string | undefined;
  /** Show the kick on the 3D field: uniforms and where the ball is (yards from your own goal line). Without it, only the meter shows. */
  scene?: { kit: Kit; yl: number; /** Arcade look: the real men (kick-unit.ts). */ who?: { off: Lineup; def: Lineup } | undefined } | undefined;
  kind: "fg" | "punt" | "onside";
  /** Field goal distance in yards (ignored for a punt). */
  dist: number;
  kpw: number;
  kac: number;
  /** Alone against the computer (new look): the pause menu, a call and the app in the back stop the needle and the clock. Never between two phones. */
  alone?: boolean | undefined;
  /** Time to finish before it's kicked for you. */
  seconds?: number;
  /** null = time ran out (the game kicks it). */
  onDone: (k: KickInput | null, punt?: PuntKind | undefined) => void;
  onCancel?: (() => void) | undefined;
}
/** A pull that was taken away (a call in the middle of it) starts the kick over: the same screen anew, with the kind of punt he had picked. */
export function KickMeter(p: MeterProps) {
  const [again, setAgain] = useState(0), picked = useRef<PuntKind | null>(null);
  return <Meter key={again} {...p} picked={picked} onLost={() => setAgain((n) => n + 1)} />;
}
function Meter({
  kind,
  dist,
  kpw,
  kac,
  alone = false,
  seconds = 12,
  onDone,
  onCancel,
  scene,
  hand = false,
  blocked,
  xp = false,
  title,
  picked,
  onLost,
}: MeterProps & { picked: RefObject<PuntKind | null>; onLost: () => void }) {
  const [step, setStep] = useState<"aim" | "power" | "done">("aim");
  const [left, setLeft] = useState(seconds);
  const aim = useRef(0);
  const power = useRef(0);
  const needle = useRef<HTMLDivElement | null>(null);
  const bar = useRef<HTMLDivElement | null>(null);
  const stepRef = useRef(step);
  stepRef.current = step;
  const done = useRef(onDone);
  done.current = onDone;
  const need = kind === "fg" ? Math.min(1, fgNeed(dist, kpw)) : 0;
  const win = kind === "fg" ? fgWindow(dist, kac) : kind === "onside" ? ONSIDE.aim : 0.25;
  const byHand = hand && (kind === "fg" || kind === "punt");
  /** A punt by hand: yards to the goal line, its kind (pinned to start with when the goal is near), and what came of it. */
  const toGoal = scene ? 100 - scene.yl : 60;
  const [way, setWay] = useState<PuntKind>(picked.current ?? (toGoal < 55 ? "pin" : "far"));
  const wayRef = useRef(way);
  wayRef.current = way;
  picked.current = way;
  /** By hand: the pull is real, the run-up starts. */
  const wound = useRef(false);

  useEffect(() => {
    let raf = 0;
    const t0 = performance.now();
    // (Alone its time is made of the pictures he sees: none while the pause menu is up or the app is away.)
    let seen = 0, last = t0;
    const gone = (now: number) => (alone ? seen : (now - t0) / 1000);
    const loop = (now: number) => {
      if (!isPaused()) seen += Math.max(0, Math.min(0.1, (now - last) / 1000));
      last = now;
      const t = gone(now);
      if (stepRef.current === "aim") {
        // A longer kick has a quicker needle.
        aim.current = Math.sin(t * (kind === "fg" ? 3.4 + Math.max(0, dist - 30) * 0.05 : 3.6));
        if (needle.current) needle.current.style.left = `${50 + aim.current * 50}%`;
      } else if (stepRef.current === "power") {
        // Up and back down: the top is only there for a moment.
        power.current = Math.abs(Math.sin(t * 2.9));
        if (bar.current) bar.current.style.width = `${power.current * 100}%`;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    const tick = setInterval(() => {
      const s = seconds - Math.floor(gone(performance.now()));
      setLeft(Math.max(0, s));
      // (By hand there is no clock to see, so none runs out: "Sim it" is on the screen.)
      if (s <= 0 && stepRef.current !== "done" && !byHand) {
        stepRef.current = "done";
        setStep("done");
        done.current(null);
      }
    }, 250);
    return () => (cancelAnimationFrame(raf), clearInterval(tick));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---- the kick on the field
  const gl = useRef<HTMLCanvasElement | null>(null);
  const flight = useRef<{ t: number; k: KickInput; sent: boolean } | null>(null);
  const [call, setCall] = useState<string | null>(null);
  const has3d = !!scene;
  // (By hand nobody pulls before he sees what he kicks at: a game opened right at a kick was black while the stadium loaded. No field on this phone, or it never comes: the pull all the same.)
  const [there, setThere] = useState(!byHand || !has3d);
  useEffect(() => void (there && byHand && startUp()), [there, byHand]);
  /** It takes long enough to say so. (Between two downs it is there at once, and the word only flashed.) */
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (there) return;
    const t = setTimeout(() => setThere(true), FIELD_WAIT * 1000), w = setTimeout(() => setSlow(true), 500);
    return () => (clearTimeout(t), clearTimeout(w));
  }, [there]);
  useEffect(() => {
    if (!scene || !gl.current) return;
    let dead = false;
    let st: Stage | null = null;
    let back: (() => void) | undefined;
    let raf = 0;
    let set: KickSet | null = null;
    let cv = gl.current;
    const far = 110 - scene.yl; // yards from the line to the goalposts
    if (kind === "onside") return;
    const { fake, ball, sim } = kickUnit(kind, scene.yl, scene.who);
    // (By hand: the moves with a run-up. Until they are here it is the old kick.)
    if (byHand) void want("nfl-kicks");
    void import("./stage3d").then((m) => m.stageReady().then(() => m)).then((m) => {
      if (!dead && !m.canStage()) setThere(true);
      if (dead || !m.canStage()) return;
      const lent = m.borrowStage(cv);
      [st, cv, back] = [lent.stage, lent.canvas, lent.back];
      let prev = performance.now();
      let clock = 0;
      let seen = false;
      // (By hand: the kick's own cameras, the net and the two officials under the posts.)
      const punting = byHand && kind === "punt";
      const shot: KickShot = { kind: punting ? "punt" : xp ? "xp" : "fg", from: punting ? -13 : -7, hang: punting ? 4.5 : xp ? 1.2 : 1.9, posts: far, seed: scene.yl };
      /** The punt as it comes down (worked out once, when the thumb lets go; straight and far until then). */
      const came = new Map<KickInput, Punt>();
      const puntOf = (k: KickInput) => came.get(k) ?? came.set(k, punt(wayRef.current, kpw, 100 - scene.yl, k)).get(k)!;
      const R = fake.byId.get("R"), from = R && { x: R.x, y: R.y };
      if (byHand && kind === "fg") {
        set = kickSet({ kind: "goal", y: far });
        st.put3d(set.group, 20, 0);
      }
      let cut = -1;
      let called = false, sung = false;
      let cheered: unknown = null;
      let swung = false;
      let woundAt = 0;
      const pulls = pullClock();
      const kick = punting ? "punt" : xp ? "xp" : "fg", K = fake.byId.get("K"), H = fake.byId.get("H");
      /** The new moves are on: the ball leaves with the foot, whatever the thumb does. */
      let team = false;
      /** On its way before the thumb has let go: straight ahead, until it is known where to; then softly over to its own way. */
      const early = { t: 0.22, k: { power: 1, aim: 0 } as KickInput, sent: false }, off = [0, 0, 0];
      let known = false;
      const loop = (now: number) => {
        raf = requestAnimationFrame(loop);
        if (!st) return;
        const real = Math.max(0, Math.min(0.1, (now - prev) / 1000)), slow = pulls(real);
        prev = now;
        // (Alone, the pause menu stops it, the ball in the air too.)
        if (byHand && standsStill(st.up)) return hushKick();
        // (The run-up keeps to the ring's clock: in a stutter both wait.)
        const dt = wound.current && woundAt < RING.time + RING.over ? slow : real;
        clock += dt;
        if (!seen && st.up) (seen = true), setThere(true);
        if (cv.width !== Math.round(cv.clientWidth * Math.min(2, devicePixelRatio || 1))) st.resize(cv.clientWidth, cv.clientHeight, Math.min(2, devicePixelRatio || 1));
        // (Where the two have to be so that foot, ball and hand meet: by how tall they are.)
        if (byHand && !wound.current && K) {
          const [k, h] = [st.tallOf("K"), H ? st.tallOf("H") : 0];
          // (From the first picture on, as tall as most of them: put there later, they were seen walking to it.)
          [K.x, K.y] = kickerSpot(kick, [20, shot.from], k || 3);
          if (H) ([H.x, H.y] = holderSpot([20, shot.from], h || 3)), (H.dir = HOLDER_FACES);
        }
        const mine = flight.current, f = mine ?? (team && woundAt + dt >= RING.time ? early : null);
        if (team && mine && !known) {
          known = true;
          if (early.t > 0.22) (mine.t = early.t), (off[0] = ball.x), (off[1] = ball.y), (off[2] = ball.z);
        }
        // (By hand: the leg starts with the pull, and the ball leaves when the foot gets there, however early the thumb let go.)
        if (wound.current) woundAt += dt;
        // (The made-up down has a clock too: the stage counts the line by it.)
        (fake as { t: number }).t = woundAt;
        const waits = wound.current && woundAt < RING.time;
        if (wound.current && !swung && woundAt <= dt && st.kickTeam(kick, punting ? wayRef.current : undefined, dist)) {
          team = swung = true;
          if (blocked) st.kickBlocked(blocked);
          // (The line stands its ground: blockers and rushers are what the stage calls them.)
          fake.phase = "live";
          for (const e of fake.ents) if (/^OL|^DL/.test(e.id)) e.pose = e.side === "o" ? "block" : "rush";
        }
        // (The stage's play has a clock; this stand-in has one from here on.)
        if (team) Object.assign(fake, { t: woundAt });
        if (wound.current && !swung && woundAt >= RING.time - 0.22) {
          swung = true;
          st.play("K", "kick", 0.5);
        }
        let camY = kind === "fg" ? -10 : -15;
        if (blocked && byHand && f && !waits) {
          // (It never gets away: the stage has the ball to the end. Called once the thumb has let go too.)
          f.t += dt;
          if (f === mine && f.t > 0.22 && !sung) (sung = true), kickSounds({ hang: 0, end: "blocked", home: true });
          if (f === mine && f.t > 0.22 + BLOCK_CUT && !called && (called = true)) setCall("BLOCKED!"), st.gladFor("d"), team && st.kickDone(false, !xp);
          if (f === mine && f.t > 0.22 + PICKED_AT + HAS_IT && !f.sent) (f.sent = true), done.current(f.k, punting ? wayRef.current : undefined);
        } else if (f && !waits) {
          const was = f.t;
          f.t += dt;
          if (was === 0 && !swung) st.play("K", "kick", 0.5);
          const res = kind === "fg" ? fieldGoal(byHand)(dist, kpw, kac, f.k) : null;
          const hit = punting ? puntOf(f.k) : null;
          const net = hit ? hit.gross : kind === "punt" ? puntNet(kpw, f.k) + 5 : 0;
          // (An extra point is over quickly: every touchdown has one.)
          const quick = byHand && xp;
          const dur = kind === "fg" ? (quick ? 1.2 : 1.9) : (hit?.hang ?? 2.7);
          if (hit) shot.hang = dur;
          const t = Math.max(0, f.t - 0.22);
          const k = Math.min(1, t / dur);
          // Where it ends up: through the uprights, wide of them, or short and into the end zone turf.
          const short = res?.why === "short";
          const endY = kind === "fg" ? (short ? far - 9 : far + 6) : hit ? (hit.touchback ? far - 7 : Math.min(net, far - 11)) : Math.min(net, far - 11);
          const endX = kind === "fg" ? 20 + (res?.good ? f.k.aim * 4 : short ? f.k.aim * 5 : (f.k.aim < 0 ? -1 : 1) * (4.2 + Math.abs(f.k.aim) * 4)) : 20 + f.k.aim * 9;
          const peak = kind === "fg" ? (short ? 7 : 11) : hit ? { far: 14, high: 19, pin: 13 }[wayRef.current] : 17;
          // (His own foot: the sounds go with the flight he sees.)
          if (t > 0 && f === mine && !sung) (sung = true), kickSounds({ hang: dur * (kind === "fg" ? 0.78 : 1), ...(kind === "fg" ? { end: res?.good ? ("good" as const) : ("miss" as const) } : {}), home: true });
          if (t > 0) {
            fake.phase = "air";
            ball.x = 20 + (endX - 20) * k;
            ball.y = (kind === "fg" ? -7 : -13) + (endY - (kind === "fg" ? -7 : -13)) * k;
            ball.z = 4 * peak * k * (1 - k) + (kind === "fg" && !short ? 4.2 * k : 0);
            if (known && early.t > 0.22) {
              // (From where it was over to its own way, in a quarter of a second.)
              if (!off[3]) (off[0]! -= ball.x), (off[1]! -= ball.y), (off[2]! -= ball.z), (off[3] = 1);
              const soft = Math.exp(-(f.t - early.t) * 14);
              (ball.x += off[0]! * soft), (ball.y += off[1]! * soft), (ball.z += off[2]! * soft);
            }
            ball.air = k < 1 ? { x0: 20, y0: -7, x1: endX, y1: endY, t, dur, peak, to: "", kind: "lob" } : null;
            camY = Math.min(-15 + Math.max(0, ball.y) * 0.4, Math.max(-15, far - 45));
            // (Somebody gets under it.)
            if (punting && R && from && f === mine) {
              R.x = from.x + (endX - from.x) * k;
              R.y = from.y + (endY - from.y) * k;
            }
          }
          if (kind === "fg" && t > dur * 0.78 && !called && f === mine) set?.say(res?.good ? "good" : "no");
          // (By hand the camera goes after the ball: he and the holder make what they do of it once it is back on them.)
          if (kind === "fg" && team && t > dur * (byHand ? 0.95 : 0.78) && cheered !== f && f === mine) (cheered = f), st.kickDone(!!res?.good, !xp);
          if (t > dur * (kind === "fg" ? 0.78 : 1) && !called && f === mine && (called = true)) setCall(kind === "fg" ? (res?.good ? "IT'S GOOD" : res?.why === "short" ? "SHORT" : res?.why === "wide left" ? "WIDE LEFT" : "WIDE RIGHT") : hit?.touchback ? "TOUCHBACK" : `${Math.max(5, Math.min(75, net))}-YARD PUNT`);
          if (t > dur + (quick ? 0.4 : byHand && kind === "fg" ? 1.8 : 0.9) && !f.sent && f === mine) {
            f.sent = true;
            done.current(f.k, punting ? wayRef.current : undefined);
          }
        }
        if (byHand) {
          const t = f && !blocked ? f.t - 0.22 : -1;
          const c = blocked && team && f ? blockedCam(shot, f.t - 0.22, st.ballSeen, { w: cv.clientWidth, h: cv.clientHeight }) : kickCam(shot, t <= 0 ? -1 : t, ball, punting ? R : undefined, { w: cv.clientWidth, h: cv.clientHeight });
          // (Until the pull it stands where it belongs: the screen before this one moved it once more, and the ball slid in under the ring.)
          st.aim(c.want, dt, !wound.current || c.cut !== cut);
          cut = c.cut;
          set?.tick(dt);
        } else st.aim({ fx: 20, fy: camY, back: 11, height: 8, ahead: 40, flip: false, lift: cv.clientWidth > cv.clientHeight ? 0 : f ? 40 : 170, speed: 3 }, dt, clock < 0.05);
        st.frame(sim, scene.kit, { clock, shake: 0, toGo: 0, side: "o", noRing: byHand, kickBall: blocked && f && f.t > 0.22 + BLOCK_CUT ? 1 : byHand && ball.air ? Math.min(1, ball.air.t * 3) : 0 }, dt);
      };
      raf = requestAnimationFrame(loop);
    });
    return () => {
      dead = true;
      cancelAnimationFrame(raf);
      hushKick();
      set?.group.removeFromParent();
      set?.dispose();
      st = null;
      back?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Turned sideways the meter sits at the right, so the kick is in view beside it.
  const wide = isSideways() || (typeof window !== "undefined" && window.innerWidth > window.innerHeight);
  const release = (p: Pull) => {
    unlockGameSound();
    if (!kickHeard()) sfx.hit();
    setStep("done");
    stepRef.current = "done";
    const k = strike(p), sent = { power: Math.round(k.power * 1000) / 1000, aim: Math.round(k.aim * 1000) / 1000 };
    if (has3d && gl.current) flight.current = { t: wound.current ? 0.22 : 0, k: sent, sent: false };
    else onDone(sent, kind === "punt" ? wayRef.current : undefined);
  };
  const simIt = () => {
    stepRef.current = "done";
    setStep("done");
    onDone(null);
  };
  const tap = () => {
    unlockGameSound();
    if (step === "aim") {
      sfx.tick();
      gameBuzz("football", "light");
      setStep("power");
    } else if (step === "power") {
      sfx.hit();
      gameBuzz("football", "medium");
      setStep("done");
      stepRef.current = "done";
      const k = { power: Math.round(power.current * 1000) / 1000, aim: Math.round(aim.current * 1000) / 1000 };
      // With the field showing, the result is reported once the ball has landed.
      if (has3d && gl.current) flight.current = { t: 0, k, sent: false };
      else onDone(k);
    }
  };

  return (
    <div className={`fixed inset-0 z-[60] flex flex-col justify-end p-4 ${wide ? "items-end pr-[calc(1rem+var(--side-r,0px))]" : "items-center"} pb-[calc(1rem+var(--safe-bottom,0px))] ${has3d ? "bg-background" : "bg-background/80"}`} style={{ touchAction: "none" }}>
      {has3d && <canvas ref={gl} className="absolute inset-0 block h-full w-full" />}
      {call && arcadeOn() && (
        <div className="pointer-events-none absolute inset-x-0 top-[46px] flex justify-center">
          <StripWord word={call} tone="bg-foreground text-background" of={call} />
        </div>
      )}
      {call && !arcadeOn() && (
        <div className={`pointer-events-none absolute inset-x-0 flex justify-center ${byHand ? "bottom-[calc(1rem+var(--safe-bottom,0px))]" : "top-[22%]"}`}>
          <span className="animate-in zoom-in-75 fade-in rounded-2xl bg-background/85 px-5 py-2 font-display text-4xl duration-200">{call}</span>
        </div>
      )}
      {byHand && !there && slow && step !== "done" && <FieldComing onSim={simIt} />}
      {byHand && there && step !== "done" && <KickByHand kind={kind === "punt" ? "punt" : xp ? "xp" : "fg"} title={title ?? (kind === "punt" ? "Punt" : xp ? "Extra point" : `${dist}-yard field goal`)} note={kind === "fg" && !xp ? rangeWord(dist, kpw) : undefined} room={kind === "fg" ? handWindow(dist, kac) : undefined} onWindup={() => (wound.current = true)} onKick={release} onLost={onLost} onSim={simIt} choices={kind === "punt" ? PUNTS : undefined} choice={way} onChoose={(c) => setWay(c as PuntKind)} />}
      <div className={`${byHand ? "hidden " : ""}relative w-full rounded-2xl border border-border ${wide ? "max-w-[320px] p-3" : "max-w-sm p-4"} transition-opacity duration-300 ${has3d ? "bg-background/85 backdrop-blur-md" : "bg-background"} ${step === "done" && has3d ? "pointer-events-none opacity-0" : ""}`}>
        <div className="flex items-baseline justify-between">
          <div className="font-display text-2xl">{kind === "fg" ? `${dist}-yard field goal` : kind === "onside" ? "Onside kick" : "Punt"}</div>
          <div className="text-xs tabular-nums text-muted-foreground">{left}s</div>
        </div>
        {scene?.who && kind !== "onside" && <KickerName p={kind === "fg" ? scene.who.off.K : scene.who.off.P} />}
        <p className="text-xs text-muted-foreground">{step === "aim" ? "Tap when the needle is in the middle." : kind === "onside" ? "Now tap while the bar is inside the band." : kind === "fg" ? "Now tap when the bar is past the line." : "Now tap when the bar is full."}</p>

        <div className={`mt-4 ${small("text-[10px]")} font-bold uppercase tracking-widest text-muted-foreground`}>Aim</div>
        <div className="relative mt-1 h-8 overflow-hidden rounded-lg border border-border bg-surface-2">
          <div className="absolute inset-y-0 bg-success/40" style={{ left: `${50 - win * 50}%`, width: `${win * 100}%` }} />
          <div className="absolute inset-y-0 left-1/2 w-px bg-foreground/40" />
          <div ref={needle} className="absolute inset-y-0 -ml-[2px] w-1 rounded bg-foreground" style={{ left: "50%" }} />
        </div>

        <div className={`mt-3 ${small("text-[10px]")} font-bold uppercase tracking-widest text-muted-foreground`}>Power</div>
        <div className={`relative mt-1 h-8 overflow-hidden rounded-lg border border-border bg-surface-2 ${step === "aim" ? "opacity-40" : ""}`}>
          <div ref={bar} className="absolute inset-y-0 left-0 bg-primary" style={{ width: "0%" }} />
          {kind === "fg" && <div className="absolute inset-y-0 w-0.5 bg-foreground" style={{ left: `${need * 100}%` }} />}
          {kind === "onside" && <div className="absolute inset-y-0 bg-success/40" style={{ left: `${ONSIDE.lo * 100}%`, width: `${(ONSIDE.hi - ONSIDE.lo) * 100}%` }} />}
        </div>
        {kind === "fg" && <p className={`mt-1 ${small("text-[11px]")} text-muted-foreground`}>{need >= 1 ? "This is at the very edge of his range: it needs a full bar." : "Anything past the line has the distance."}</p>}

        <button type="button" onPointerDown={tap} disabled={step === "done"} className="mt-4 h-14 w-full rounded-xl bg-primary font-display text-xl text-primary-foreground disabled:opacity-60">
          {step === "aim" ? "Set aim" : step === "power" ? "Kick" : "Away it goes"}
        </button>
        {onCancel && step === "aim" && (
          <button type="button" onClick={onCancel} className="mt-2 w-full text-center text-xs font-semibold text-muted-foreground">
            Back
          </button>
        )}
      </div>
    </div>
  );
}
