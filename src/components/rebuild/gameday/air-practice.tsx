/**
 * One ball after another (free football, slice A; rules in lib/rebuild/play/air.ts). Left thumb runs him anywhere, right thumb: JUMP, and DIVE. The ball has a tail and
 * one ring where it is meant to be met. Nothing else is on the field.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { haptic } from "@/lib/haptics";
import { freshSeed, makeRng } from "@/lib/games/rng";
import type { Lineup } from "@/lib/rebuild/depth";
import { AirPractice, ORDER, THROWS, type AirEnd, type AirMode } from "@/lib/rebuild/play/air-practice";
import { ALL_PLAYS } from "@/lib/rebuild/play/design";
import { arcadeOn } from "@/lib/rebuild/arcade";
import { FootHearing } from "./audio/play";
import { useJumpPrefs } from "./prefs";
import { crowdBed, setGameSound, unlockGameSound } from "./sound";
import type { Kit } from "./draw";
import { GameScreen, isPaused, localDelta, localXY } from "./sideways";
import type { CamWant, Stage } from "./stage3d";

const SAYS: Record<AirEnd["kind"], string> = { caught: "Caught", saved: "Juggled it, got it", picked: "Picked off", knocked: "Knocked away", dropped: "Dropped", missed: "Incomplete" };
const MODES: [AirMode, string][] = [["alone", "Alone"], ["covered", "Covered"], ["corner", "You cover"]];
const STICK = 52;

/** Behind him and wide enough to run. With the ball on its way: farther back and higher the higher it is, so that the ball and he are both in the picture. */
function shot(s: AirPractice): CamWant {
  const m = s.me, w = s.free, b = w.ball, up = b && !w.held && !w.dead ? b : null;
  const flip = s.mode === "corner";
  if (!up) return { fx: m.x, fy: m.y, back: 8.6, height: 4.8, ahead: 7, flip, lift: 0, speed: 7, pan: 1 };
  const left = Math.max(0, up.aim.t - w.t), far = Math.max(0, Math.min(1, left / 1.2));
  return { fx: m.x * 0.75 + up.aim.x * 0.25, fy: m.y, back: 9.2 + far * 5, height: 5.4 + far * 3.2, ahead: 6, flip, lift: 0, speed: 7, pan: 1, lookUp: 0.6 + (1 - far) * 0.9 };
}

/** The ball's light and tail, and the ring where the passer meant it to be met. */
function paint(c: CanvasRenderingContext2D, st: Stage, s: AirPractice, w: number, h: number, tail: [number, number][]) {
  c.clearRect(0, 0, w, h);
  const b = s.free.ball;
  if (!b || s.free.held) return void (tail.length = 0);
  if (!s.free.dead && !b.loose) {
    c.beginPath();
    let open = false;
    for (let a = 0; a <= 32; a++) {
      const p = st.project(b.aim.x + Math.cos((a / 16) * Math.PI) * 1.15, b.aim.y + Math.sin((a / 16) * Math.PI) * 1.15, 0.03);
      if (!p[3]) return;
      open ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]);
      open = true;
    }
    c.lineWidth = 7;
    c.strokeStyle = "rgba(6,10,22,0.55)";
    c.stroke();
    c.lineWidth = 3.5;
    c.strokeStyle = "#ffffff";
    c.stroke();
  }
  const at = st.ballAt();
  if (!at[3]) return void (tail.length = 0);
  tail.push([at[0], at[1]]);
  if (tail.length > 18) tail.shift();
  c.lineCap = "round";
  for (let i = 1; i < tail.length; i++) {
    const k = i / tail.length, [x0, y0] = tail[i - 1]!, [x1, y1] = tail[i]!;
    c.globalAlpha = 0.8 * k;
    c.strokeStyle = "#ffd447";
    c.lineWidth = 2 + 6 * k;
    c.beginPath();
    c.moveTo(x0, y0), c.lineTo(x1, y1);
    c.stroke();
  }
  c.globalAlpha = 1;
}

export function AirPracticeScreen({ off, def, kit, onClose, start = "alone" }: { off: Lineup; def: Lineup; kit: Kit; onClose: () => void; start?: AirMode }) {
  const [mode, setMode] = useState<AirMode>(start);
  const [says, setSays] = useState<string | null>(null);
  const [tally, setTally] = useState({ good: 0, all: 0 });
  const [knob, setKnob] = useState<[number, number]>([0, 0]);
  const gl = useRef<HTMLCanvasElement | null>(null), over = useRef<HTMLCanvasElement | null>(null), box = useRef<HTMLDivElement | null>(null);
  const sim = useRef<AirPractice | null>(null), n = useRef(0), thumb = useRef<{ id: number; x: number; y: number } | null>(null), keys = useRef(new Set<string>());
  const props = useRef({ off, def, kit, mode });
  props.current = { off, def, kit, mode };

  // What is heard (audio/): the words of air.ts, from where they happen.
  const [ears] = useState(() => (arcadeOn() ? new FootHearing() : null));
  const [{ sound }] = useJumpPrefs();
  useEffect(() => setGameSound(sound), [sound]);
  useEffect(() => () => crowdBed(false), []);

  const next = useCallback(() => {
    const k = n.current++, { off, def, mode } = props.current, was = sim.current?.me.stick;
    const play = ALL_PLAYS.find((p) => p.kind === "pass" && (!p.form || p.form === "spread"))!;
    sim.current = new AirPractice({ off, def, play, los: 25, rng: makeRng(freshSeed()) }, mode, ORDER[k % ORDER.length]!, k % 2 ? 1 : -1, 0.5);
    // (A thumb that is still down keeps running him.)
    if (was && thumb.current) sim.current.run(was[0], was[1]);
    setSays(null);
  }, []);
  useEffect(() => {
    n.current = 0;
    setTally({ good: 0, all: 0 });
    next();
  }, [mode, next]);

  useEffect(() => {
    let dead = false, raf = 0, stage: Stage | null = null, back: (() => void) | null = null, last = performance.now(), clock = 0, acc = 0, fresh = true, told: AirPractice | null = null, lined: AirPractice | null = null, wait = 0;
    let tail: [number, number][] = [];
    let heard: { of: AirPractice | null; n: number } = { of: null, n: 0 };
    const size = () => {
      const el = box.current, g = gl.current, o = over.current;
      if (!el || !g || !o || !stage) return;
      const [w, h, dpr] = [Math.max(200, el.clientWidth), Math.max(200, el.clientHeight), Math.min(3, window.devicePixelRatio || 1)];
      stage.resize(w, h, dpr);
      [o.width, o.height] = [Math.round(w * dpr), Math.round(h * dpr)];
      o.getContext("2d")?.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    void import("./stage3d").then((m) => m.stageReady().then(() => m)).then((m) => {
      if (dead || !gl.current || !m.canStage()) return;
      const lent = m.borrowStage(gl.current);
      [stage, back] = [lent.stage, lent.back];
      size();
    });
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const s = sim.current;
      if (!s || !stage) return;
      const held = isPaused();
      if (!held) {
        clock += dt;
        acc += dt;
        // A breath before he goes: where the man is, where the passer is.
        if (lined !== s) [lined, wait] = [s, 0];
        if (s.phase === "pre" && (wait += dt) > 0.55) s.snap();
        for (; acc >= 1 / 60; acc -= 1 / 60) {
          const k = keys.current, x = (k.has("d") ? 1 : 0) - (k.has("a") ? 1 : 0), y = (k.has("w") ? 1 : 0) - (k.has("s") ? 1 : 0);
          if (k.size) turned(s, x / (Math.hypot(x, y) || 1), -y / (Math.hypot(x, y) || 1));
          const n0 = s.free.events.length;
          s.step();
          for (const e of s.free.events.slice(n0)) {
            if (e.includes(`:${s.me.id}:snap`) || e.includes(`:${s.me.id}:pick`)) haptic("success");
            else if (e.startsWith("hands:") || e.startsWith("bump:")) haptic("light");
          }
        }
        if (s.end && told !== s) {
          told = s;
          setSays(SAYS[s.end.kind]);
          const good = s.mode === "corner" ? s.end.kind === "picked" || s.end.kind === "knocked" : s.end.kind === "caught" || s.end.kind === "saved";
          setTally((t) => ({ good: t.good + (good ? 1 : 0), all: t.all + 1 }));
        }
        if (s.end && s.t - s.endAt > 1.25) (tail = []), (fresh = true), next();
      }
      const now2 = sim.current!;
      stage.aim(shot(now2), dt, fresh);
      fresh = false;
      stage.frame(now2, props.current.kit, { clock, shake: 0, toGo: 0, side: now2.mode === "corner" ? "d" : "o", me: now2.me.id, plain: true }, dt);
      const st = stage;
      // (Told with the down they were said in: the next ball may be lined up already.)
      // (All of them since the last frame: a press comes between two steps, and its word with it.)
      if (heard.of !== s) heard = { of: s, n: 0 };
      const words = s.free.events.slice(heard.n);
      heard.n = s.free.events.length;
      ears?.jumpBall(words, s.free, s.me.id, dt, { seen: (x, y, z) => ((p) => (p[3] ? [p[0], p[1]] : null))(st.project(x, y, z)), w: box.current?.clientWidth ?? 1, paused: held });
      const o = over.current, c = o?.getContext("2d");
      if (o && c) paint(c, stage, now2, box.current!.clientWidth, box.current!.clientHeight, tail);
    };
    raf = requestAnimationFrame(loop);
    const ro = new ResizeObserver(size);
    if (box.current) ro.observe(box.current);
    const down = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if ("wasd".includes(k)) keys.current.add(k);
      if (!e.repeat && k === " ") sim.current?.press("jump");
      if (!e.repeat && k === "shift") sim.current?.press("dive");
    };
    const upKey = (e: KeyboardEvent) => {
      keys.current.delete(e.key.toLowerCase());
      if (!keys.current.size && !thumb.current) sim.current?.run(0, 0);
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", upKey);
    return () => {
      dead = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", upKey);
      back?.();
    };
  }, [next, ears]);

  /** The picture is turned round when he covers: his left is the field's right. */
  const turned = (s: AirPractice, x: number, y: number) => (s.mode === "corner" ? s.run(-x, y) : s.run(x, -y));
  const steer = (e: React.PointerEvent) => {
    const t = thumb.current;
    if (!t || t.id !== e.pointerId) return;
    const [px, py] = localXY(e.clientX, e.clientY, e.currentTarget.getBoundingClientRect());
    let [x, y] = [px - t.x, py - t.y];
    const d = Math.hypot(x, y);
    // (The stick comes along when the thumb goes past its rim, so a turn back is there at once.)
    if (d > STICK) [t.x, t.y, x, y] = [px - (x / d) * STICK, py - (y / d) * STICK, (x / d) * STICK, (y / d) * STICK];
    setKnob([x, y]);
    const len = Math.min(1, Math.hypot(x, y) / (STICK * 0.8));
    if (sim.current) len < 0.12 ? sim.current.run(0, 0) : turned(sim.current, (x / (Math.hypot(x, y) || 1)) * len, (y / (Math.hypot(x, y) || 1)) * len);
  };
  void localDelta;
  const lift = (e: React.PointerEvent) => {
    if (thumb.current?.id !== e.pointerId) return;
    thumb.current = null;
    setKnob([0, 0]);
    sim.current?.run(0, 0);
  };
  const go = (kind: "jump" | "dive") => (e: React.PointerEvent) => {
    e.stopPropagation();
    if (sim.current?.press(kind)) haptic("medium");
  };
  return (
    <GameScreen className="flex select-none flex-col bg-background">
      <div
        ref={box}
        className="relative min-h-0 flex-1 overflow-hidden"
        style={{ touchAction: "none" }}
        onPointerDownCapture={unlockGameSound}
        onPointerDown={(e) => {
          const [x, y] = localXY(e.clientX, e.clientY, e.currentTarget.getBoundingClientRect());
          if (thumb.current || x > e.currentTarget.clientWidth * 0.5) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          thumb.current = { id: e.pointerId, x, y };
        }}
        onPointerMove={steer}
        onPointerUp={lift}
        onPointerCancel={lift}
      >
        <canvas ref={gl} className="absolute inset-0 h-full w-full" />
        <canvas ref={over} className="pointer-events-none absolute inset-0 h-full w-full" />
        <div className="absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-3" onPointerDown={(e) => e.stopPropagation()}>
          <div className="flex gap-1 rounded-xl bg-background/85 p-1">
            {MODES.map(([m, name]) => (
              <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)} className={`h-11 rounded-lg px-3 text-[13px] font-bold ${mode === m ? "bg-primary text-primary-foreground" : "text-foreground"}`}>
                {name}
              </button>
            ))}
          </div>
          <div className="pointer-events-none rounded-xl bg-background/85 px-4 py-2 text-center">
            <div className="font-display text-xl leading-none text-foreground">{says ?? THROWS[ORDER[Math.max(0, n.current - 1) % ORDER.length]!].name}</div>
            <div className="mt-1 text-[12px] font-semibold text-muted-foreground">{mode === "corner" ? `${tally.good} of ${tally.all} stopped` : `${tally.good} of ${tally.all} caught`}</div>
          </div>
          <button type="button" onClick={onClose} className="h-11 rounded-xl bg-background/85 px-4 text-[13px] font-bold text-foreground">
            Done
          </button>
        </div>
        <div className="pointer-events-none absolute bottom-6 left-6 h-[116px] w-[116px] rounded-full border-2 border-foreground/30 bg-background/40">
          <div className="absolute left-1/2 top-1/2 h-[52px] w-[52px] rounded-full bg-foreground/85" style={{ transform: `translate(calc(-50% + ${knob[0]}px), calc(-50% + ${knob[1]}px))` }} />
        </div>
        <button type="button" aria-label="Dive" onPointerDown={go("dive")} className="absolute bottom-6 right-[150px] h-[76px] w-[76px] rounded-full border-2 border-foreground/40 bg-background/70 font-display text-lg text-foreground active:scale-95">
          DIVE
        </button>
        <button type="button" aria-label="Jump" onPointerDown={go("jump")} className="absolute bottom-6 right-6 h-[116px] w-[116px] rounded-full bg-primary font-display text-3xl text-primary-foreground active:scale-95">
          JUMP
        </button>
      </div>
    </GameScreen>
  );
}
