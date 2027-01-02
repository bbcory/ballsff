/**
 * Running a kick back by hand (Gameday, new look; its own switch: RETURN_HAND). The kick comes down to his man, and from the catch on the thumb has him: the left half is
 * the stick, a swipe on the right half is a juke. On a punt he can wave for a fair catch while it is in the air. The run itself is play/return-hand.ts: this only shows it.
 */
import { useEffect, useRef, useState } from "react";

import { want as wantPack } from "@/components/rebuild/athlete/packs";
import { haptic } from "@/lib/haptics";
import type { Lineup } from "@/lib/rebuild/depth";
import { ReturnRun, type Thumb } from "@/lib/rebuild/play/return-hand";
import { startUp } from "@/lib/rebuild/start-load";
import { hushKick, kickSounds } from "./audio/kicks";
import type { Kit } from "./draw";
import { FIELD_WAIT, FieldComing } from "./kick-by-hand";
import type { Man } from "./kick-return";
import { kickUnit } from "./kick-unit";
import { localDelta, localXY, standsStill } from "./sideways";
import type { Stage } from "./stage3d";

export interface BackAsk { kind: "ko" | "punt"; at: number; seed: number }

/** Seconds in the air, and how high (yards). */
const AIR = { ko: 2.5, punt: 3.8 } as const, PEAK = { ko: 18, punt: 24 } as const;
/** Seconds the end of it stays up. */
const AFTER = 2.2;
const smooth = (u: number) => { const v = Math.max(0, Math.min(1, u)); return v * v * (3 - 2 * v); };

/** "the 27", "their 42": where it ends, from his own goal line. */
export const spotSaid = (yl: number): string => (yl === 50 ? "the 50" : yl > 50 ? `their ${100 - yl}` : `the ${yl}`);

interface Props {
  kit: Kit;
  who: { off: Lineup; def: Lineup };
  back: BackAsk;
  /** The punter's own yard line (a punt only). */
  from: number;
  /** "ret:<yards>", "ret:td", "ret:fc", or null = "Sim it". */
  onDone: (word: string | null) => void;
  /** It is in his hands: closing the app now doesn't give the run again. */
  onCatch: () => void;
  /** "Let him run the rest today". */
  onRest: () => void;
}

export function ReturnByHand({ kit, who, back, from, onDone, onCatch, onRest }: Props) {
  const gl = useRef<HTMLCanvasElement | null>(null), sent = useRef(false);
  const [step, setStep] = useState<"air" | "run" | "done">("air"), [call, setCall] = useState<string | null>(null), [waved, setWaved] = useState(false);
  const [there, setThere] = useState(false), [slow, setSlow] = useState(false);
  const fair = useRef(false), thumb = useRef<Thumb>({ x: 0, y: 0 }), stick = useRef<{ id: number; x: number; y: number } | null>(null), swipe = useRef<{ id: number; x: number; y: number } | null>(null);
  const [knob, setKnob] = useState<{ x: number; y: number; dx: number; dy: number } | null>(null);
  const said = useRef<string | null>(null);
  const cb = useRef({ onDone, onCatch });
  cb.current = { onDone, onCatch };
  const go = (word: string | null) => {
    if (sent.current) return;
    sent.current = true;
    cb.current.onDone(word);
  };
  useEffect(() => void (there && startUp()), [there]);
  useEffect(() => {
    if (there) return;
    const t = setTimeout(() => setThere(true), FIELD_WAIT * 1000), w = setTimeout(() => setSlow(true), 500);
    return () => (clearTimeout(t), clearTimeout(w));
  }, [there]);
  useEffect(() => {
    const at = gl.current;
    if (!at) return;
    let cv: HTMLCanvasElement = at, dead = false, raf = 0, st: Stage | null = null, done: (() => void) | undefined;
    const kind = back.kind, yl = kind === "ko" ? 35 : from, dur = AIR[kind];
    const { fake, ball, sim } = kickUnit(kind === "ko" ? "ko" : "punt", yl, who);
    const men = (fake as unknown as { ents: (Man & { p?: { a?: Record<string, number> } })[] }).ents;
    const back0 = men.find((m) => m.id === "R")!, ratings = back0.p?.a ?? {};
    // (His own goal line stands at 100 - yl here, and he runs from it toward the kickers.)
    const catchY = 100 - yl - back.at, catchX = 20;
    const run = new ReturnRun({ kind, seed: back.seed, toGoal: 100 - back.at, spd: Number(ratings["spd"] ?? 88), agi: Number(ratings["agi"] ?? 85) });
    // (The run's field is seen from behind him: its x to the right of the screen is the field's x the other way.)
    const wx = (x: number) => 40 - x, wy = (y: number) => catchY - y;
    // ── who stands in for whom: their eleven, the kicker (or punter) as the one who stays back, the rest across the field in order ──
    const his = new Map<(typeof run.cover)[number], Man>();
    const last = run.cover.find((c) => c.kind === "last")!, deep = men.find((m) => m.id === "K")!;
    his.set(last, deep);
    const rest = men.filter((m) => m.side === "o" && m !== deep).sort((a, b) => a.x - b.x);
    run.cover.filter((c) => c !== last).sort((a, b) => wx(a.x) - wx(b.x)).forEach((c, i) => rest[i] && his.set(c, rest[i]!));
    // ── and one of his own on each of them, the nearest across ──
    const walls = men.filter((m) => m.side === "d" && m.id !== "R"), guard = new Map<(typeof run.cover)[number], Man>();
    for (const c of run.cover.filter((c) => c !== last).sort((a, b) => a.y - b.y)) {
      const free = walls.filter((m) => ![...guard.values()].includes(m)).sort((a, b) => Math.abs(a.x - wx(c.x)) - Math.abs(b.x - wx(c.x)))[0];
      if (free) guard.set(c, free);
    }
    const lined = new Map(men.map((m) => [m.id, [m.x, m.y] as const]));
    const ready = (c: (typeof run.cover)[number]) => [wx(c.x), wy(c.y)] as const;
    let t = 0, clock = 0, prev = performance.now(), seen = false, caught = false, ended = -1, owe = 0, sung = false, juked = 0;
    void wantPack("nfl-kicks");
    const place = (m: Man, x: number, y: number, dt: number, pose?: string) => {
      const vx = dt > 0 ? (x - m.x) / dt : 0, vy = dt > 0 ? (y - m.y) / dt : 0;
      (m.x = x), (m.y = y), (m.vx = vx), (m.vy = vy);
      const fast = Math.hypot(vx, vy);
      if (fast > 0.6) m.dir = Math.atan2(vx, vy);
      m.pose = pose ?? (fast > 0.6 ? "run" : "set");
    };
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.max(0, Math.min(0.05, (now - prev) / 1000));
      prev = now;
      if (standsStill(!!st?.up)) return hushKick();
      if (!st) return;
      clock += dt;
      if (!seen && st.up) (seen = true), setThere(true), st.play("K", "kick", 0.5);
      if (!seen) return void st.frame(sim, kit, { clock, shake: 0, toGo: 0, side: "d", noRing: true, kickBall: 0 }, 0);
      t += dt;
      (fake as { t: number }).t = t;
      if (!caught) {
        // ── in the air: everybody to where the run begins ──
        const k = Math.min(1, t / dur), u = smooth(k);
        fake.phase = "air";
        if (!sung) (sung = true), kickSounds({ hang: dur, home: false });
        (ball.x = 20 + (catchX - 20) * k), (ball.y = catchY * k), (ball.z = 4 * PEAK[kind] * k * (1 - k) + 2.1 * k);
        ball.air = k < 1 ? { x0: 20, y0: 0, x1: catchX, y1: catchY, t: k * dur, dur, peak: PEAK[kind], to: "", kind: "lob" } : null;
        for (const [c, m] of his) {
          const [x0, y0] = lined.get(m.id)!, [x1, y1] = ready(c);
          place(m, x0 + (x1 - x0) * u, y0 + (y1 - y0) * u, dt);
          const g = guard.get(c);
          if (!g) continue;
          const [gx, gy] = lined.get(g.id)!, dx = catchX - x1, dy = catchY - y1, far = Math.hypot(dx, dy) || 1;
          place(g, gx + (x1 + (dx / far) * 1.3 - gx) * u, gy + (y1 + (dy / far) * 1.3 - gy) * u, dt, k > 0.85 ? "block" : undefined);
        }
        const [rx, ry] = lined.get("R")!;
        place(back0, rx + (catchX - rx) * smooth(k / 0.75), ry + (catchY - ry) * smooth(k / 0.75), dt, k > 0.88 ? "catch" : undefined);
        back0.dir = Math.PI;
        if (k >= 1) {
          caught = true;
          (ball.held = "R"), (ball.air = null);
          haptic("light");
          if (fair.current) {
            ended = 0;
            said.current = "ret:fc";
            setStep("done"), setCall("FAIR CATCH");
          } else {
            cb.current.onCatch();
            fake.phase = "run";
            setStep("run");
          }
        }
      } else if (ended < 0) {
        // ── his run ──
        owe += dt;
        while (owe >= 1 / 60 && !run.over) {
          owe -= 1 / 60;
          const h = thumb.current;
          if (h.juke && juked <= 0) (juked = 0.6), st.returnMove("R", h.juke > 0 ? "juke1R" : "juke1L", 0.55);
          run.step(h);
          delete h.juke;
          juked -= 1 / 60;
        }
        place(back0, wx(run.man.x), wy(run.man.y), dt);
        for (const [c, m] of his) {
          const g = guard.get(c), held = c.held > 0 && !!g;
          place(m, wx(c.x), wy(c.y), dt, held ? "block" : undefined);
          if (held) {
            const dx = back0.x - m.x, dy = back0.y - m.y, far = Math.hypot(dx, dy) || 1;
            m.dir = Math.atan2(dx, dy);
            place(g!, m.x + (dx / far) * 1.2, m.y + (dy / far) * 1.2, dt, "block");
            g!.dir = Math.atan2(-dx, -dy);
          } else if (g) place(g, g.x, g.y, dt);
        }
        (ball.x = back0.x), (ball.y = back0.y), (ball.z = 1.1);
        const o = run.over as { yards: number; td: boolean } | null;
        if (o) {
          ended = 0;
          const end = back.at + o.yards, out = run.man.x < 0.5 || run.man.x > 39.5;
          said.current = o.td ? "ret:td" : `ret:${Math.min(999, o.yards)}`;
          if (o.td) st.gladFor("d");
          else if (!out) {
            const near = [...his.values()].sort((a, b) => Math.hypot(a.x - back0.x, a.y - back0.y) - Math.hypot(b.x - back0.x, b.y - back0.y));
            st.kickTackle(near[0]!.id, near[1] && Math.hypot(near[1].x - back0.x, near[1].y - back0.y) < 2.5 ? near[1].id : undefined);
          }
          for (const m of men) (m.vx = 0), (m.vy = 0), m.pose === "run" && (m.pose = "set");
          haptic(o.td ? "success" : "medium");
          setStep("done"), setKnob(null);
          setCall(o.td ? "TOUCHDOWN!" : out ? `OUT OF BOUNDS AT ${spotSaid(end).toUpperCase()}` : `OUT TO ${spotSaid(end).toUpperCase()}`);
        }
      } else {
        ended += dt;
        if (ended > AFTER) go(said.current);
      }
      const dpr = Math.min(2, devicePixelRatio || 1);
      if (cv.width !== Math.round(cv.clientWidth * dpr)) st.resize(cv.clientWidth, cv.clientHeight, dpr);
      // (One shot from behind him all the way, no cut: up at the ball while it is high, then with him.)
      const air = !caught;
      st.aim({ fx: air ? catchX : back0.x, fy: air ? catchY : back0.y, back: 11, height: 5.6, ahead: 9, flip: true, lift: 0, pan: 0.85, speed: 9, lookUp: air ? 1.2 + Math.min(3.5, ball.z * 0.2) : 1.2 }, dt, t <= dt);
      st.frame(sim, kit, { clock, shake: 0, toGo: 0, side: "d", noRing: true, kickBall: ball.air ? 1 : 0 }, dt);
    };
    raf = requestAnimationFrame(loop);
    void import("./stage3d").then((m) => m.stageReady().then(() => m)).then((m) => {
      if (dead) return;
      // (No field on this phone: the engine's own.)
      if (!m.canStage()) return go(null);
      const lent = m.borrowStage(cv);
      [st, cv, done] = [lent.stage, lent.canvas, lent.back];
      st.quiet();
    });
    return () => {
      dead = true;
      cancelAnimationFrame(raf);
      hushKick();
      st = null;
      done?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pressed = (e: React.PointerEvent<HTMLDivElement>) => {
    const [x, y, w] = localXY(e.clientX, e.clientY, e.currentTarget.getBoundingClientRect());
    e.currentTarget.setPointerCapture?.(e.pointerId);
    if (x < w / 2 && !stick.current) {
      stick.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
      setKnob({ x, y, dx: 0, dy: 0 });
    } else if (x >= w / 2 && !swipe.current) swipe.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
  };
  const moved = (e: React.PointerEvent) => {
    const s = stick.current, w = swipe.current;
    if (s?.id === e.pointerId) {
      const [dx, dy] = localDelta(e.clientX - s.x, e.clientY - s.y), far = Math.hypot(dx, dy), k = far > 52 ? 52 / far : 1;
      (thumb.current.x = (dx * k) / 52), (thumb.current.y = (-dy * k) / 52);
      setKnob((n) => n && { ...n, dx: dx * k, dy: dy * k });
    } else if (w?.id === e.pointerId) {
      const [dx] = localDelta(e.clientX - w.x, e.clientY - w.y);
      if (Math.abs(dx) > 34) {
        thumb.current.juke = dx > 0 ? 1 : -1;
        haptic("light");
        swipe.current = null;
      }
    }
  };
  const lifted = (e: React.PointerEvent) => {
    if (stick.current?.id === e.pointerId) {
      stick.current = null;
      (thumb.current.x = 0), (thumb.current.y = 0);
      setKnob(null);
    }
    if (swipe.current?.id === e.pointerId) swipe.current = null;
  };

  const chip = "rounded-xl bg-background/85 text-sm font-semibold";
  return (
    <div className="fixed inset-0 z-[60] select-none bg-background" style={{ touchAction: "none" }}>
      <canvas ref={gl} className="absolute inset-0 block h-full w-full" />
      <div className="absolute inset-0" aria-label="Run it back" onPointerDown={pressed} onPointerMove={moved} onPointerUp={lifted} onPointerCancel={lifted} />
      {!there && slow && <FieldComing onSim={() => go(null)} />}
      {there && step === "air" && (
        <div className="pointer-events-none absolute inset-x-0 top-[calc(.75rem+var(--safe-top,0px))] flex justify-center">
          <span className="rounded-2xl bg-background/85 px-4 py-2 text-center text-[13px] font-semibold">
            {back.kind === "ko" ? "Kickoff to you" : "Punt to you"}
            <span className="block text-[11px] font-normal text-muted-foreground">Left thumb runs · swipe on the right to juke</span>
          </span>
        </div>
      )}
      {knob && (
        <div className="pointer-events-none absolute" style={{ left: knob.x - 52, top: knob.y - 52 }}>
          <div className="h-[104px] w-[104px] rounded-full border-2 border-foreground/40 bg-background/30" />
          <div className="absolute h-12 w-12 rounded-full bg-foreground/80" style={{ left: 28 + knob.dx, top: 28 + knob.dy }} />
        </div>
      )}
      {there && step === "air" && (
        <>
          <button type="button" onClick={() => go(null)} className={`${chip} absolute bottom-[calc(1rem+var(--safe-bottom,0px))] left-4 h-12 px-5`}>
            Sim it
          </button>
          <button type="button" onClick={() => !sent.current && ((sent.current = true), onRest())} className={`${chip} absolute right-4 top-[calc(.75rem+var(--safe-top,0px))] h-12 max-w-[30%] px-3 text-[12px] leading-tight`}>
            Skip returns today
          </button>
          {back.kind === "punt" && (
            <button type="button" aria-pressed={waved} onClick={() => ((fair.current = !fair.current), setWaved(fair.current), haptic("light"))} className={`absolute bottom-[calc(1rem+var(--safe-bottom,0px))] right-4 h-14 rounded-xl px-6 text-base font-semibold ${waved ? "bg-primary text-primary-foreground" : "bg-background/85"}`}>
              {waved ? "Fair catch called" : "Fair catch"}
            </button>
          )}
        </>
      )}
      {step === "done" && (
        <button type="button" aria-label="Tap to skip" className="absolute inset-0 block h-full w-full" onPointerDown={() => go(said.current)}>
          {call && (
            <span className="absolute inset-x-0 bottom-[calc(1rem+var(--safe-bottom,0px))] flex justify-center">
              <span className="animate-in zoom-in-75 fade-in rounded-2xl bg-background/85 px-5 py-2 font-display text-4xl duration-200">{call}</span>
            </span>
          )}
        </button>
      )}
    </div>
  );
}
