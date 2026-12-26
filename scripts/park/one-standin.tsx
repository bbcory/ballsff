// ONE ON ONE's STAND-IN (never shipped; scripts/park/vite.one.config.ts puts it where Park's screen asks for the practice's screen).
// It is a COPY of src/components/rebuild/gameday/air-practice.tsx as main 36be97fb has it, with the two hooks ONE ON ONE's frame needs
// (marked HOOK) and pretend facts for what the rules don't say yet (marked PRETEND): over the corner, the perfect jump, and a run after
// the catch that ends in the end zone, at the corner's hands or after a few seconds. It is here so that a whole go can be played and
// looked at before the real hooks are in. Football catch animations owns the real file; nothing of this goes into it by itself.
/**
 * One ball after another (free football, slice A; rules in lib/rebuild/play/air.ts). Left thumb runs him anywhere, right thumb: JUMP, and DIVE. The ball has a tail and
 * one ring where it is meant to be met. Nothing else is on the field.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { haptic } from "@/lib/haptics";
import { freshSeed, makeRng } from "@/lib/games/rng";
import type { Lineup } from "@/lib/rebuild/depth";
import { AirPractice, orderOf, practiceLos, THROWS, type AirEnd, type AirMode, type Room, type Throw } from "@/lib/rebuild/play/air-practice";
import { runCount, runGood, runLevel, runMode } from "@/lib/rebuild/play/air-run";
import { OneOver, useOne, type OneHooks } from "@/components/park/football/one-on-one";
import { goOver, goScore, ONE } from "@/lib/park/football/one/go";
import { ALL_PLAYS } from "@/lib/rebuild/play/design";
import { arcadeOn } from "@/lib/rebuild/arcade";
import { FootHearing } from "@/components/rebuild/gameday/audio/play";
import { useJumpPrefs } from "@/components/rebuild/gameday/prefs";
import { crowdBed, setGameSound, unlockGameSound } from "@/components/rebuild/gameday/sound";
import type { Kit } from "@/components/rebuild/gameday/draw";
import { GameScreen, isPaused, localDelta, localXY } from "@/components/rebuild/gameday/sideways";
import { AirCam } from "@/components/rebuild/gameday/air-shot";
import type { Stage } from "@/components/rebuild/gameday/stage3d";

const SAYS: Record<AirEnd["kind"], string> = { caught: "Caught", saved: "Juggled it, got it", picked: "Picked off", knocked: "Knocked away", dropped: "Dropped", missed: "Incomplete" };
const MODES: [AirMode, string][] = [["alone", "Alone"], ["covered", "Covered"], ["corner", "You cover"]];
const STICK = 52;

/** The ball's light and tail, and the ring where the passer meant it to be met. */
function paint(c: CanvasRenderingContext2D, st: Stage, s: AirPractice, w: number, h: number, tail: [number, number][]) {
  c.clearRect(0, 0, w, h);
  const b = s.free.ball;
  if (!b || s.free.held || !(s.flying || s.end)) return void (tail.length = 0);
  // Its shadow on the ground under it, and the way it still has to go: where it is over the field can be seen without looking up.
  const dot = (x: number, y: number, r: number, fill: string) => {
    c.beginPath();
    for (let a = 0; a <= 20; a++) {
      const p = st.project(x + Math.cos((a / 10) * Math.PI) * r, y + Math.sin((a / 10) * Math.PI) * r, 0.03);
      if (!p[3]) return;
      a ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]);
    }
    c.fillStyle = fill;
    c.fill();
  };
  if (!s.free.dead) {
    if (!b.loose) for (let k = 1; k < 9; k++) dot(b.x + ((b.aim.x - b.x) * k) / 9, b.y + ((b.aim.y - b.y) * k) / 9, 0.22, "rgba(255,255,255,0.8)");
    dot(b.x, b.y, 0.62, "rgba(4,8,18,0.7)");
    dot(b.x, b.y, 0.3, "rgba(255,212,71,0.95)");
  }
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
  const inside = at[3] && at[1] > 0 && at[1] < h && at[0] > 0 && at[0] < w;
  if (!inside || at[1] < 44) {
    // Not in the picture yet, or only just peeping in at the top: a light at the edge, where it comes in.
    const p = at[3] ? at : st.project(b.x, b.aim.y, 3), x = Math.max(24, Math.min(w - 24, p[0])), y = 30, g = c.createRadialGradient(x, y, 2, x, y, 30);
    g.addColorStop(0, "rgba(255, 236, 150, 0.95)");
    g.addColorStop(1, "rgba(255, 212, 71, 0)");
    c.globalAlpha = 1;
    c.fillStyle = g;
    c.fillRect(x - 30, 0, 60, 60);
    if (!inside) return void (tail.length = 0);
  }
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
  // The ball is brown and the stands are dark: a light round it, and a thin white edge.
  const r = Math.max(8, Math.min(24, at[2] * 0.3)), g = c.createRadialGradient(at[0], at[1], r * 0.4, at[0], at[1], r * 2.2);
  g.addColorStop(0, "rgba(255, 240, 170, 1)");
  g.addColorStop(1, "rgba(255, 212, 71, 0)");
  c.globalAlpha = 1;
  c.fillStyle = g;
  c.beginPath();
  c.arc(at[0], at[1], r * 2.2, 0, Math.PI * 2);
  c.fill();
  // (A dark edge round the white one: the big board behind it can be as bright as the light.)
  c.beginPath();
  c.arc(at[0], at[1], r, 0, Math.PI * 2);
  c.lineWidth = 7;
  c.strokeStyle = "rgba(6, 10, 22, 0.75)";
  c.stroke();
  c.lineWidth = 3;
  c.strokeStyle = "#ffffff";
  c.stroke();
}

/**
 * `flow` (Park's catch practice): one run of balls instead of three modes. He keeps his place on the field from ball to ball and his feet
 * are his own between them; after `alone` balls the corner is there by himself; the count is catches in a row and his best.
 */
export interface AirFlow {
  alone: number;
  best?: number;
  onBest?: (n: number) => void;
}
function Screen({ off, def, kit, onClose, start = "alone", flow, room, balls, one, top, done, board }: { /** HOOK. */ one?: OneHooks | undefined; top?: React.ReactNode; /** HOOK: his points and his best, for a place that has a board (the Lot's): left and right on it. */ board?: readonly [number, number]; /** HOOK: the go is over; the thumb's things are off the screen under what is shown then. */ done?: boolean; off: Lineup; def: Lineup; kit: Kit; onClose: () => void; start?: AirMode; flow?: AirFlow | undefined; /** The ground he has: its two sides and its far end (yards). The big field when not given. */ room?: Room | undefined; /** These balls, over and over, and no others. */ balls?: readonly [Throw, AirMode][] | undefined }) {
  const [row, setRow] = useState(0);
  const [best, setBest] = useState(flow?.best ?? 0);
  const run = useRef({ row: 0, best: flow?.best ?? 0 });
  const [mode, setMode] = useState<AirMode>(start);
  const [says, setSays] = useState<string | null>(null);
  const [tally, setTally] = useState({ good: 0, all: 0 });
  const [knob, setKnob] = useState<[number, number]>([0, 0]);
  const gl = useRef<HTMLCanvasElement | null>(null), over = useRef<HTMLCanvasElement | null>(null), box = useRef<HTMLDivElement | null>(null);
  const sim = useRef<AirPractice | null>(null), n = useRef(0), thumb = useRef<{ id: number; x: number; y: number } | null>(null), keys = useRef(new Set<string>());
  const props = useRef({ off, def, kit, mode, flow, room, balls, one, board });
  props.current = { off, def, kit, mode, flow, room, balls, one, board };
  // What is heard (audio/): the words of air.ts, from where they happen.
  const [ears] = useState(() => (arcadeOn() ? new FootHearing() : null));
  const [{ sound }] = useJumpPrefs();
  useEffect(() => setGameSound(sound), [sound]);
  useEffect(() => () => crowdBed(false), []);
  const [eye] = useState(() => new AirCam());
  /** A new world: the picture starts sharp. */
  const cut = useRef(true);
  /** The field has been drawn: until then a plain cover, never its first unfinished pictures. */
  const [ready, setReady] = useState(false);
  /** It still isn't there after half a minute: say so, and a way back. (Should it come after all, he plays.) */
  const [stuck, setStuck] = useState(false);
  useEffect(() => {
    if (ready) return;
    const t = setTimeout(() => setStuck(true), 30_000);
    return () => clearTimeout(t);
  }, [ready]);
  /** A ball is on its way: nothing at the top of the picture, that is where it comes from. */
  const [flying, setFlying] = useState(false);

  const next = useCallback(() => {
    const k = n.current++, { off, def, flow, room, mode, balls } = props.current, was = sim.current;
    // HOOK: ONE ON ONE says which ball comes. Null: wait, the go is over. Every ball from a line-up of its own.
    const mine = props.current.one;
    if (mine) {
      const b = mine.next();
      if (!b) return void n.current--;
      const play = ALL_PLAYS.find((p) => p.kind === "pass" && (!p.form || p.form === "spread"))!;
      sim.current = new AirPractice({ off, def, play, los: practiceLos(), rng: makeRng(freshSeed()) }, b.mode, b.kind, b.side, b.level, room);
      if (was) sim.current.takes(was);
      cut.current = true;
      return;
    }
    const set = mode === "corner" ? undefined : balls, at = (k: number): AirMode => (set ? set[k % set.length]![1] : flow && mode !== "corner" ? runMode(k, flow.alone, mode) : mode);
    const what = (k: number): Throw => (set ? set[k % set.length]![0] : orderOf(at(k))[k % orderOf(at(k)).length]!);
    const m = at(k), kind = what(k), level = flow || m === "corner" ? runLevel(run.current.row) : 0.5;
    setSays(null);
    // The same world goes on: he is where he is. (He covers: one ball at a time still.)
    if (was && k > 0 && m !== "corner" && was.mode !== "corner") return was.again(kind, { mode: m, level, soon: at(k + 1) === "covered" ? what(k + 1) : null, luck: set && makeRng(500 + (k % set.length)) });
    const play = ALL_PLAYS.find((p) => p.kind === "pass" && (!p.form || p.form === "spread"))!;
    sim.current = new AirPractice({ off, def, play, los: practiceLos(), rng: makeRng(set ? 500 : freshSeed()) }, m, kind, k % 2 ? 1 : -1, level, room, !!flow || !!set);
    if (was) sim.current.takes(was);
    cut.current = true;
  }, []);
  useEffect(() => {
    n.current = 0;
    setTally({ good: 0, all: 0 });
    run.current.row = 0;
    setRow(0);
    next();
  }, [mode, next]);

  useEffect(() => {
    let shown = "";
    let dead = false, raf = 0, stage: Stage | null = null, back: (() => void) | null = null, last = performance.now(), clock = 0, acc = 0, drawn = 0, air = false, told: unknown = null, lined: AirPractice | null = null, wait = 0;
    let tail: [number, number][] = [];
    // PRETEND: the run after the catch, and what was seen at the catch.
    let ran: { of: AirPractice; over: boolean; perfect: boolean; td: boolean | null; at: number } | null = null, held0 = false;
    let heard: { of: AirPractice | null; n: number } = { of: null, n: 0 };
    const size = () => {
      const el = box.current, g = gl.current, o = over.current;
      if (!el || !g || !o || !stage) return;
      const [w, h, dpr] = [Math.max(200, el.clientWidth), Math.max(200, el.clientHeight), Math.min(3, window.devicePixelRatio || 1)];
      stage.resize(w, h, dpr);
      [o.width, o.height] = [Math.round(w * dpr), Math.round(h * dpr)];
      o.getContext("2d")?.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    void import("@/components/rebuild/gameday/stage3d").then((m) => m.stageReady().then(() => m)).then((m) => {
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
      // (For looking at it from a script: the ball's world, to steer a pretend thumb by.)
      (window as unknown as { __one?: AirPractice }).__one = s;
      const held = isPaused();
      // (Nothing is thrown before he can see it.)
      if (!held && drawn > 3) {
        clock += dt;
        acc += dt;
        // A breath before he goes: where the man is, where the passer is.
        if (lined !== s) [lined, wait] = [s, 0];
        if (s.phase === "pre" && ((wait += dt) > (props.current.one ? 0.5 : 0.25) || (props.current.flow && n.current > 1))) s.snap();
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
        const one = props.current.one;
        if (one) {
          // HOOK: each ball's end goes to ONE ON ONE, and the next ball comes when it says so.
          if (s.end && ran?.of !== s) {
            const m = s.me, c = s.cb, l = m.leap, near = c ? Math.hypot(c.x - m.x, c.y - m.y) : 99;
            // PRETEND. Over the corner: he was up too, or right on him. Perfect: caught near the top of a jump.
            const perfect = !!l && l.kind === "jump" && Math.abs(s.free.t - l.at - l.len * 0.45) < 0.1;
            const got = s.end.kind === "caught" || s.end.kind === "saved";
            ran = { of: s, over: !!c && (!!c.leap || near < 1.6), perfect, td: got ? null : false, at: s.t };
          }
          if (ran && ran.of === s && ran.td === null) {
            // PRETEND. He runs for it: the goal line is 100 on the field. Over when he is there, when a corner has him, or after six seconds.
            const m = s.me, line = 100 - practiceLos();
            const caughtUp = [...s.free.men, s.cb].some((c) => c && c !== m && c.side === "d" && c.down <= 0 && Math.hypot(c.x - m.x, c.y - m.y) < 1);
            if (m.y >= line) ran.td = true;
            else if ((caughtUp && s.t - ran.at > 0.4) || m.down > 0 || s.t - ran.at > 6) ran.td = false;
          }
          if (ran && ran.of === s && ran.td !== null && told !== s.end) {
            told = s.end;
            one.ended({ end: { ...s.end!, over: ran.over, perfect: ran.perfect }, ran: { td: ran.td } });
            held0 = false;
            wait = 0;
          }
          // (A moment to see how it ended, then the next line-up; with its own breath before the snap that is under ONE.gap.)
          // (After the last ball it asks in every picture and is told to wait, until AGAIN has made a new go.)
          if (ran && ran.of === s && told === s.end && (wait += dt) > ONE.gap - 0.6) (tail = []), next();
        } else if (s.end && told !== s.end) {
          told = s.end;
          setSays(SAYS[s.end.kind]);
          const good = runGood(s.mode, s.end.kind);
          setTally((t) => ({ good: t.good + (good ? 1 : 0), all: t.all + 1 }));
          const r = run.current;
          const beaten = r.best;
          Object.assign(r, runCount(r, good));
          setRow(r.row);
          if (r.best > beaten) setBest(r.best), props.current.flow?.onBest?.(r.best);
        }
        if (!one && s.end && (s.mode === "corner" ? s.t - s.endAt > 0.8 && s.me.down <= 0 : s.ready)) (tail = []), next();
      }
      const now2 = sim.current!;
      stage.aim(eye.shot(now2, held ? 0 : dt, cut.current), dt, cut.current);
      cut.current = false;
      // HOOK: the place's own board is the score (nothing happens where there is none).
      const bd = props.current.board;
      if (bd && shown !== bd.join()) (shown = bd.join()), stage.score(bd[0], bd[1], 0, 0);
      stage.frame(now2, props.current.kit, { clock, shake: 0, toGo: 0, side: now2.mode === "corner" ? "d" : "o", me: now2.me.id, plain: true }, dt);
      // (Pictures without the field or without him don't count. `up`: a stage that builds its paints beside the picture says when it is through.)
      if ((drawn > 0 || ((stage as { up?: boolean }).up !== false && stage.headOf(now2.me.id))) && ++drawn === 3) setReady(true);
      const up = now2.flying;
      if (up !== air) setFlying((air = up));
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
      if (!keys.current.size && !thumb.current) sim.current?.thumb(0, 0);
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
  }, [next, ears, eye]);

  /** The thumb, as it is on the picture: to the right, and up. */
  const turned = (s: AirPractice, x: number, y: number) => s.thumb(x, -y);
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
    if (sim.current) len < 0.12 ? sim.current.thumb(0, 0) : turned(sim.current, (x / (Math.hypot(x, y) || 1)) * len, (y / (Math.hypot(x, y) || 1)) * len);
  };
  void localDelta;
  const lift = (e: React.PointerEvent) => {
    if (thumb.current?.id !== e.pointerId) return;
    thumb.current = null;
    setKnob([0, 0]);
    sim.current?.thumb(0, 0);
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
        {!ready && (
        <div className="absolute inset-0 flex items-center justify-center bg-background text-sm font-semibold text-muted-foreground">
          {stuck ? (
            <div className="flex flex-col items-center gap-3 text-center">
              <span>The field isn't loading on this phone right now.</span>
              <button type="button" onPointerDown={(e) => e.stopPropagation()} onClick={onClose} className="h-11 rounded-xl bg-primary px-5 text-[13px] font-bold text-primary-foreground">
                Go back
              </button>
            </div>
          ) : (
            "Getting the field ready"
          )}
        </div>
        )}
        {top && <div onPointerDown={(e) => e.stopPropagation()}>{top}</div>}
        <div className={`absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-3 transition-opacity duration-150 ${top ? "hidden" : ""} ${flying ? "pointer-events-none opacity-0" : ""}`} aria-hidden={flying} onPointerDown={(e) => e.stopPropagation()}>
          <div className="flex gap-1 rounded-xl bg-background/85 p-1">
            {flow && (
              <button type="button" onClick={() => (mode === "alone" ? ((n.current = 0), (run.current.row = 0), setRow(0), next()) : setMode("alone"))} className="h-11 rounded-lg px-3 text-[13px] font-bold text-foreground">
                Again
              </button>
            )}
            {MODES.filter(([m]) => !flow || m === "corner").map(([m, name]) => (
              <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)} className={`h-11 rounded-lg px-3 text-[13px] font-bold ${mode === m ? "bg-primary text-primary-foreground" : "text-foreground"}`}>
                {name}
              </button>
            ))}
          </div>
          <div className="pointer-events-none rounded-xl bg-background/85 px-4 py-2 text-center">
            <div className="font-display text-xl leading-none text-foreground">{says ?? THROWS[sim.current?.kind ?? "chest"].name}</div>
            <div className="mt-1 text-[12px] font-semibold text-muted-foreground">{mode === "corner" ? `${tally.good} of ${tally.all} stopped` : flow ? `In a row ${row} · Best ${best}` : `${tally.good} of ${tally.all} caught`}</div>
          </div>
          <button type="button" onClick={onClose} className="h-11 rounded-xl bg-background/85 px-4 text-[13px] font-bold text-foreground">
            Done
          </button>
        </div>
        <div className={`pointer-events-none absolute bottom-6 left-6 h-[116px] w-[116px] rounded-full border-2 border-foreground/30 bg-background/40 ${done ? "hidden" : ""}`}>
          <div className="absolute left-1/2 top-1/2 h-[52px] w-[52px] rounded-full bg-foreground/85" style={{ transform: `translate(calc(-50% + ${knob[0]}px), calc(-50% + ${knob[1]}px))` }} />
        </div>
        <button type="button" aria-label="Dive" onPointerDown={go("dive")} hidden={done} className="absolute bottom-6 right-[150px] h-[76px] w-[76px] rounded-full border-2 border-foreground/40 bg-background/70 font-display text-lg text-foreground active:scale-95">
          DIVE
        </button>
        <button type="button" aria-label="Jump" onPointerDown={go("jump")} hidden={done} className="absolute bottom-6 right-6 h-[116px] w-[116px] rounded-full bg-primary font-display text-3xl text-primary-foreground active:scale-95">
          JUMP
        </button>
      </div>
    </GameScreen>
  );
}

/** What Park opens: ONE ON ONE, and the old run of balls alone behind its small button. */
export function AirPracticeScreen(p: Parameters<typeof Screen>[0]) {
  const one = useOne();
  const [alone, setAlone] = useState(false);
  if (alone) return <Screen {...p} />;
  return <Screen {...p} flow={undefined} start="covered" one={one.hooks} done={goOver(one.go)} board={[goScore(one.go), one.best]} top={<OneOver go={one.go} best={one.best} was={one.was} got={one.got} onAgain={one.again} onLeave={p.onClose} onAlone={() => setAlone(true)} />} />;
}
