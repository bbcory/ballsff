/**
 * Jump In — the kick meter. Two taps: the first stops the needle (aim), the
 * second stops the bar (power). What the two numbers do is decided by
 * lib/rebuild/play/kick.ts; this only collects them.
 */
import { useEffect, useRef, useState } from "react";

import { haptic } from "@/lib/haptics";
import { fgGood, fgNeed, fgWindow, ONSIDE, puntNet, type KickInput } from "@/lib/rebuild/play/kick";
import type { PlaySim } from "@/lib/rebuild/play/sim";

import type { Kit } from "./draw";
import { isSideways } from "./sideways";
import type { Stage } from "./stage3d";

import { sfx, unlockGameSound } from "./sound";

/**
 * A field-goal or punt unit lined up at a spot: stand-ins the 3D stage can pose, not a real down. Used by the kick
 * itself and by the fourth-down screen behind its buttons.
 */
export function kickUnit(kind: "fg" | "punt", yl: number) {
  const far = 110 - yl;
    const mk = (id: string, role: string, side: "o" | "d", x: number, y: number, j: string) => ({ id, role, side, x, y, vx: 0, vy: 0, dir: side === "o" ? 0 : Math.PI, pose: "set", p: { n: id, j }, ab: null, sx: x, sy: y });
    const ents = [
      mk("K", "K", "o", kind === "fg" ? 18.6 : 20, kind === "fg" ? -9.2 : -13, kind === "fg" ? "3" : "8"),
      ...(kind === "fg" ? [mk("H", "QB", "o", 20.6, -7, "9")] : []),
      ...[0, 1, 2, 3, 4, 5, 6].map((i) => mk(`OL${i}`, `OL${i}`, "o", 14 + i * 2, -0.7, String(60 + i * 3))),
      ...[0, 1, 2, 3, 4, 5, 6].map((i) => mk(`DL${i}`, `DL${i}`, "d", 14 + i * 2, 0.9, String(90 + i))),
      ...(kind === "punt" ? [mk("R", "CB1", "d", 20, Math.min(far - 12, 44), "11")] : []),
    ];
    const ball = { x: 20, y: kind === "fg" ? -7 : -13, z: 0, held: null as string | null, air: null as null | { x0: number; y0: number; x1: number; y1: number; t: number; dur: number; peak: number; to: string; kind: "lob" } };
    const fake = { o: { los: yl, look: "man", play: { read: "" } }, ents, byId: new Map(ents.map((e) => [e.id, e])), ball, phase: "pre", result: null, userDef: null, targets: [], rings: {}, skill: [], qb: ents[0], runner: null, mover: null, motion: null, pressure: 0, carrier: () => undefined, runPath: () => [], routePath: () => [], routes: {} };
    const sim = fake as unknown as PlaySim;
  return { fake, ball, sim };
}

export function KickMeter({
  kind,
  dist,
  kpw,
  kac,
  seconds = 12,
  onDone,
  onCancel,
  scene,
}: {
  /** Show the kick on the 3D field: uniforms and where the ball is (yards from your own goal line). Without it, only the meter shows. */
  scene?: { kit: Kit; yl: number } | undefined;
  kind: "fg" | "punt" | "onside";
  /** Field goal distance in yards (ignored for a punt). */
  dist: number;
  kpw: number;
  kac: number;
  /** Time to finish before it's kicked for you. */
  seconds?: number;
  /** null = time ran out (the game kicks it). */
  onDone: (k: KickInput | null) => void;
  onCancel?: (() => void) | undefined;
}) {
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

  useEffect(() => {
    let raf = 0;
    const t0 = performance.now();
    const loop = (now: number) => {
      const t = (now - t0) / 1000;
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
      const s = seconds - Math.floor((performance.now() - t0) / 1000);
      setLeft(Math.max(0, s));
      if (s <= 0 && stepRef.current !== "done") {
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
  useEffect(() => {
    if (!scene || !gl.current) return;
    let dead = false;
    let st: Stage | null = null;
    let raf = 0;
    const cv = gl.current;
    const far = 110 - scene.yl; // yards from the line to the goalposts
    if (kind === "onside") return;
    const { fake, ball, sim } = kickUnit(kind, scene.yl);
    void import("./stage3d").then((m) => {
      if (dead || !m.canStage()) return;
      st = new m.Stage(cv);
      let prev = performance.now();
      let clock = 0;
      let called = false;
      const loop = (now: number) => {
        raf = requestAnimationFrame(loop);
        if (!st) return;
        const dt = Math.min(0.1, (now - prev) / 1000);
        prev = now;
        clock += dt;
        if (cv.width !== Math.round(cv.clientWidth * Math.min(2, devicePixelRatio || 1))) st.resize(cv.clientWidth, cv.clientHeight, Math.min(2, devicePixelRatio || 1));
        const f = flight.current;
        let camY = kind === "fg" ? -10 : -15;
        if (f) {
          const was = f.t;
          f.t += dt;
          if (was === 0) st.play("K", "kick", 0.5);
          const res = kind === "fg" ? fgGood(dist, kpw, kac, f.k) : null;
          const net = kind === "punt" ? puntNet(kpw, f.k) + 5 : 0;
          const dur = kind === "fg" ? 1.9 : 2.7;
          const t = Math.max(0, f.t - 0.22);
          const k = Math.min(1, t / dur);
          // Where it ends up: through the uprights, wide of them, or short and into the end zone turf.
          const short = res?.why === "short";
          const endY = kind === "fg" ? (short ? far - 9 : far + 6) : Math.min(net, far - 11);
          const endX = kind === "fg" ? 20 + (res?.good ? f.k.aim * 4 : short ? f.k.aim * 5 : (f.k.aim < 0 ? -1 : 1) * (4.2 + Math.abs(f.k.aim) * 4)) : 20 + f.k.aim * 9;
          const peak = kind === "fg" ? (short ? 7 : 11) : 17;
          if (t > 0) {
            fake.phase = "air";
            ball.x = 20 + (endX - 20) * k;
            ball.y = (kind === "fg" ? -7 : -13) + (endY - (kind === "fg" ? -7 : -13)) * k;
            ball.z = 4 * peak * k * (1 - k) + (kind === "fg" && !short ? 4.2 * k : 0);
            ball.air = k < 1 ? { x0: 20, y0: -7, x1: endX, y1: endY, t, dur, peak, to: "", kind: "lob" } : null;
            camY = Math.min(-15 + Math.max(0, ball.y) * 0.4, Math.max(-15, far - 45));
          }
          if (t > dur * (kind === "fg" ? 0.78 : 1) && !called && (called = true)) setCall(kind === "fg" ? (res?.good ? "IT'S GOOD" : res?.why === "short" ? "SHORT" : res?.why === "wide left" ? "WIDE LEFT" : "WIDE RIGHT") : `${Math.max(5, Math.min(75, net))}-YARD PUNT`);
          if (t > dur + 0.9 && !f.sent) {
            f.sent = true;
            done.current(f.k);
          }
        }
        st.aim({ fx: 20, fy: camY, back: 11, height: 8, ahead: 40, flip: false, lift: cv.clientWidth > cv.clientHeight ? 0 : f ? 40 : 170, speed: 3 }, dt, clock < 0.05);
        st.frame(sim, scene.kit, { clock, shake: 0, toGo: 0, side: "o" }, dt);
      };
      raf = requestAnimationFrame(loop);
    });
    return () => {
      dead = true;
      cancelAnimationFrame(raf);
      st?.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Turned sideways the meter sits at the right, so the kick is in view beside it.
  const wide = isSideways() || (typeof window !== "undefined" && window.innerWidth > window.innerHeight);
  const tap = () => {
    unlockGameSound();
    if (step === "aim") {
      sfx.tick();
      haptic("light");
      setStep("power");
    } else if (step === "power") {
      sfx.hit();
      haptic("medium");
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
      {call && (
        <div className="pointer-events-none absolute inset-x-0 top-[22%] flex justify-center">
          <span className="animate-in zoom-in-75 fade-in rounded-2xl bg-background/85 px-5 py-2 font-display text-4xl duration-200">{call}</span>
        </div>
      )}
      <div className={`relative w-full rounded-2xl border border-border ${wide ? "max-w-[320px] p-3" : "max-w-sm p-4"} transition-opacity duration-300 ${has3d ? "bg-background/85 backdrop-blur-md" : "bg-background"} ${step === "done" && has3d ? "pointer-events-none opacity-0" : ""}`}>
        <div className="flex items-baseline justify-between">
          <div className="font-display text-2xl">{kind === "fg" ? `${dist}-yard field goal` : kind === "onside" ? "Onside kick" : "Punt"}</div>
          <div className="text-xs tabular-nums text-muted-foreground">{left}s</div>
        </div>
        <p className="text-xs text-muted-foreground">{step === "aim" ? "Tap when the needle is in the middle." : kind === "onside" ? "Now tap while the bar is inside the band." : kind === "fg" ? "Now tap when the bar is past the line." : "Now tap when the bar is full."}</p>

        <div className="mt-4 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Aim</div>
        <div className="relative mt-1 h-8 overflow-hidden rounded-lg border border-border bg-surface-2">
          <div className="absolute inset-y-0 bg-success/40" style={{ left: `${50 - win * 50}%`, width: `${win * 100}%` }} />
          <div className="absolute inset-y-0 left-1/2 w-px bg-foreground/40" />
          <div ref={needle} className="absolute inset-y-0 -ml-[2px] w-1 rounded bg-foreground" style={{ left: "50%" }} />
        </div>

        <div className="mt-3 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Power</div>
        <div className={`relative mt-1 h-8 overflow-hidden rounded-lg border border-border bg-surface-2 ${step === "aim" ? "opacity-40" : ""}`}>
          <div ref={bar} className="absolute inset-y-0 left-0 bg-primary" style={{ width: "0%" }} />
          {kind === "fg" && <div className="absolute inset-y-0 w-0.5 bg-foreground" style={{ left: `${need * 100}%` }} />}
          {kind === "onside" && <div className="absolute inset-y-0 bg-success/40" style={{ left: `${ONSIDE.lo * 100}%`, width: `${(ONSIDE.hi - ONSIDE.lo) * 100}%` }} />}
        </div>
        {kind === "fg" && <p className="mt-1 text-[11px] text-muted-foreground">{need >= 1 ? "This is at the very edge of his range: it needs a full bar." : "Anything past the line has the distance."}</p>}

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
