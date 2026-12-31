/**
 * Career · Football practice, new look: the drill on the game's own field, with its light and its men. He lines up, does what was pressed
 * (drill-scene.ts), and the next rep comes. The buttons, the reps and the score are drill.tsx and lib/career/nfl/world/drills.ts, unchanged.
 * Held upright, as before. Without a 3D field on this phone the same buttons stand on his team's color.
 */
import { pausesWhenAway } from "@/lib/rebuild/away";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Pause } from "lucide-react";
import * as THREE from "three";
import { heroLook } from "@/lib/career/hero-look";
import { drillScore } from "@/lib/career/nfl/world/drills";
import { gameBuzz } from "@/lib/buzz";
import { kitFor, kitForDefense } from "@/components/rebuild/gameday/draw";
import { painted } from "@/components/rebuild/gameday/painted-field";
import { isCovered, isPaused } from "@/components/rebuild/gameday/sideways";
import { startMounted, startUp } from "@/lib/rebuild/start-load";
import type { Stage } from "@/components/rebuild/gameday/stage3d";
import type { Player } from "@/lib/rebuild/types";
import type { DrillScreenProps } from "../../slots";
import { RepView, setupOf, type Tells } from "./drill";
import { drillScene, SEEN, type Act, type Scene, wordFor } from "./drill-scene";

const CONE = "#ff7a1a", PAD = "#2b57d9", STEEL = "#2a2d33", BAND = "#f4f4f2";
/** A practice cone, and the sled he drives: two pads on a frame. */
function cone(): THREE.Object3D {
  const g = new THREE.Group(), mat = new THREE.MeshLambertMaterial({ color: CONE });
  const body = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.72, 14, 1, true), mat), foot = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.05, 0.62), mat), band = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.155, 0.16, 14, 1, true), new THREE.MeshLambertMaterial({ color: BAND }));
  (body.position.y = 0.38), (foot.position.y = 0.03), (band.position.y = 0.42);
  return g.add(body, foot, band), g;
}
function sledge(): THREE.Object3D {
  const g = new THREE.Group(), pad = new THREE.MeshLambertMaterial({ color: PAD }), steel = new THREE.MeshLambertMaterial({ color: STEEL });
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    b.position.set(x, y, z), g.add(b);
  };
  for (const x of [-1.05, 0, 1.05]) box(0.72, 1.25, 0.34, x, 1.15, 0, pad), box(0.16, 1, 0.2, x, 0.7, -0.3, steel);
  for (const x of [-1.2, 1.2]) box(0.16, 0.12, 2.6, x, 0.07, -1.1, steel);
  box(2.7, 0.14, 0.18, 0, 0.55, -0.45, steel), box(2.5, 0.12, 0.3, 0, 0.1, -2.1, steel);
  return g;
}
/** 225 pounds: a bar with two plates a side, along x, its middle in his hands. And the bench it belongs to. */
function barbell(): THREE.Object3D {
  const g = new THREE.Group(), steel = new THREE.MeshLambertMaterial({ color: "#b9bfc6" }), iron = new THREE.MeshLambertMaterial({ color: STEEL });
  const rod = (r: number, w: number, x: number, m: THREE.Material) => {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 18), m);
    (b.rotation.z = Math.PI / 2), (b.position.x = x), g.add(b);
  };
  rod(0.035, 2.4, 0, steel);
  for (const s of [-1, 1]) rod(0.3, 0.09, s * 0.92, iron), rod(0.3, 0.09, s * 1.03, iron), rod(0.055, 0.06, s * 1.11, steel);
  return g;
}
function bench(): THREE.Object3D {
  const g = new THREE.Group(), pad = new THREE.MeshLambertMaterial({ color: PAD }), steel = new THREE.MeshLambertMaterial({ color: STEEL });
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    b.position.set(x, y, z), g.add(b);
  };
  box(0.42, 0.12, 1.5, 0, 0.5, 0, pad);
  for (const z of [-0.6, 0.6]) box(0.5, 0.08, 0.1, 0, 0.05, z, steel), box(0.1, 0.44, 0.1, 0, 0.24, z, steel);
  for (const x of [-0.55, 0.55]) box(0.09, 1.2, 0.09, x, 0.6, -0.7, steel);
  return g;
}
const free = (o: THREE.Object3D) =>
  o.traverse((x) => {
    const m = x as THREE.Mesh;
    if (m.isMesh) m.geometry.dispose(), (m.material as THREE.Material).dispose();
  });

/** The field behind the buttons. What goes on is read from `now` every picture. */
interface Now { scene: Scene; t: number; cue: number; act: Act | null; taps: number; stop: boolean; /** A move of the stage's he makes when he presses (the jumps). */ jump: string | undefined }
function Field({ now, colors, look, onThere }: { now: { current: Now }; colors: { c: string; c2: string; word: string }; look: ReturnType<typeof lookOf>; onThere: () => void }) {
  const gl = useRef<HTMLCanvasElement | null>(null), there = useRef(onThere);
  there.current = onThere;
  useEffect(() => {
    const at = gl.current;
    if (!at) return;
    startMounted();
    let cv: HTMLCanvasElement = at, dead = false, raf = 0, st: Stage | null = null, back: (() => void) | undefined;
    const us = { c: colors.c, c2: colors.c2, nick: "Practice", ab: colors.word }, them = { c: "#d8d5cc", c2: "#2b3240", nick: "Practice", ab: colors.word }, kits = [kitFor(us, them, { c: us.c, ab: us.ab }), kitForDefense(us, them, { c: us.c, ab: us.ab })];
    const cones: THREE.Object3D[] = [], sled = { o: null as THREE.Object3D | null }, lift = { bar: null as THREE.Object3D | null, bench: null as THREE.Object3D | null };
    let prev = performance.now(), was: Scene | null = null, clock = 0, n = 0, jumped: Act | null = null;
    const loop = (t0: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.max(0, Math.min(0.1, (t0 - prev) / 1000)), w = now.current;
      prev = t0;
      // (Behind the scene that starts it the field still has to be drawn, or that scene would wait for ever.)
      const held = isPaused();
      if (held && !isCovered()) return;
      if (!w.stop && !held) (w.t += dt), w.cue >= 0 && (w.cue += dt), w.act && (w.act.t += dt);
      if (!w.stop && !held) w.scene.step(dt, w.t, w.cue, w.act, w.taps);
      if (!st) return;
      clock += dt;
      const s = w.scene, pr = Math.min(2, devicePixelRatio || 1);
      if (cv.width !== Math.round(cv.clientWidth * pr)) st.resize(cv.clientWidth, cv.clientHeight, pr);
      const cut = s !== was;
      was = s;
      while (cones.length < s.cones.length) cones.push(cone());
      cones.forEach((c, i) => (s.cones[i] ? st!.put3d(c, ...s.cones[i]) : st!.take3d(c)));
      if (s.sled) st.put3d((sled.o ??= sledge()), s.sled.x, s.sled.y);
      else if (sled.o) st.take3d(sled.o);
      if (s.bar) st.give3d((lift.bar ??= barbell()), "me-1"), st.put3d((lift.bench ??= bench()), 21.5, -1.2);
      st.looks = look;
      // (The buttons stand on the lower half: he is seen above them.)
      st.aim({ ...s.shot, lift: cv.clientWidth > cv.clientHeight ? 0 : cv.clientHeight * 0.13, speed: 5 }, dt, cut || n < 2);
      st.frame(s.sim, kits[s.onD ? 1 : 0]!, { clock, shake: 0, toGo: 0, side: s.onD && s.shot.flip ? "d" : "o", me: "me-1", plain: true }, dt);
      if (w.act && w.act !== jumped && w.jump) (jumped = w.act), st.play("me-1", w.jump, 0.6);
      // (Seen, not only there: the paints are still being mixed for the first few seconds.)
      if (st.up && ++n === 3) (startUp(), there.current());
    };
    raf = requestAnimationFrame(loop);
    // (Never held up by it: no field after a few seconds, and it goes on without.)
    const late = window.setTimeout(() => (startUp(), there.current()), 20000);
    void import("@/components/rebuild/gameday/stage3d").then((m) => m.stageReady().then(() => m)).then((m) => {
      if (dead) return;
      if (!m.canStage()) return void (startUp(), there.current());
      const lent = m.borrowStage(cv);
      [st, cv, back] = [lent.stage, lent.canvas, lent.back];
      st.looks = look;
    });
    return () => {
      dead = true;
      cancelAnimationFrame(raf);
      clearTimeout(late);
      for (const o of [...cones, ...[sled.o, lift.bar, lift.bench].filter((x) => !!x)]) st?.take3d(o), free(o);
      st = null;
      back?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return <canvas ref={gl} className="absolute inset-0 block h-full w-full" />;
}

const lookOf = (p: DrillScreenProps["player"]) => ({ "me-1": { skin: p.look.skin, hair: p.look.hair, hero: heroLook(p.look) } });

export function ArcadeDrill({ id, player, colors = { c: "#2a2724", c2: "#d9b45b", word: "" }, onDone, onQuit }: DrillScreenProps) {
  const setup = useMemo(() => setupOf(id, player)!, [id, player]), drill = id.split(":").pop() ?? "";
  const him = useMemo(() => ({ id: "me-1", n: player.last, j: player.num, p: player.pos, ht: player.body.ht, wt: player.body.wt, a: player.now, ovr: 70 }) as unknown as Player, [player]);
  const look = useMemo(() => lookOf(player), [player]);
  const [i, setI] = useState(0), [scores, setScores] = useState<number[]>([]), [stage, setStage] = useState<"load" | "ready" | "rep" | "seen" | "away">("load");
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const rep = setup.reps[i], done = i >= setup.reps.length, last = scores[scores.length - 1], total = drillScore(scores);
  const fresh = (n: number): Now => ({ scene: drillScene(drill, setup.reps[Math.min(n, setup.reps.length - 1)]!, him, n), t: 0, cue: -1, act: null, taps: 0, stop: true, jump: drill === "vert" || drill === "broad" ? "jump" : undefined });
  const now = useRef<Now>(null as unknown as Now);
  now.current ??= fresh(0);
  const picked = useRef<string | undefined>(undefined);
  const begin = () => {
    gameBuzz("football", "light");
    now.current.stop = false;
    setStage("rep");
  };
  const tells = useMemo<Tells>(() => ({ pick: (c) => (picked.current = c), cue: () => (now.current.cue = 0), taps: (n) => (now.current.taps = n) }), []);
  const finish = (s: number) => {
    if (stage !== "rep" || !rep) return;
    gameBuzz("football", s >= 0.5 ? "medium" : "light");
    now.current.act = { ok: s >= 0.5, pick: picked.current, t: 0 };
    picked.current = undefined;
    setScores((x) => [...x, s]);
    setStage("seen");
  };
  useEffect(() => {
    if (stage !== "seen" || !rep) return;
    const t = window.setTimeout(() => {
      const n = i + 1;
      if (n < setup.reps.length) (now.current = fresh(n)), (now.current.stop = false);
      setI(n);
      setStage("rep");
    }, SEEN[rep.kind] * 1000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage]);
  const [menu, setMenu] = useState(false);
  /** The rep he was on stands still and starts again when he says. */
  const stand = () => {
    const n = scores.length;
    if (n >= setup.reps.length) return;
    now.current = fresh(n);
    picked.current = undefined;
    setI(n);
    setStage("away");
  };
  // (A call or another app: the drill stands still, and the rep he was on starts again when he says.)
  useEffect(() => {
    if (stage !== "rep" && stage !== "seen") return;
    const hidden = () => {
      if (pausesWhenAway(document.visibilityState === "hidden", false)) stand();
    };
    document.addEventListener("visibilitychange", hidden);
    return () => document.removeEventListener("visibilitychange", hidden);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, scores.length]);
  const box = (
    <div className="rebuild gmd fixed inset-0 z-[1000] overflow-hidden text-foreground" style={{ touchAction: "manipulation", background: `color-mix(in oklab, ${colors.c} 40%, var(--background))` }}>
      <div aria-hidden className="absolute inset-0" style={{ background: painted(colors.c) }} />
      <Field now={now} colors={colors} look={look} onThere={() => setStage((s) => (s === "load" ? "ready" : s))} />
      <div className={`pointer-events-none absolute inset-0 grid place-items-center transition-opacity duration-500 ${stage === "load" ? "opacity-100" : "opacity-0"}`}>
        <span className="rounded-full bg-background/90 px-4 py-2 text-[15px] text-foreground">Loading the field…</span>
      </div>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-background/85 via-background/35 to-transparent" />
      <header className="absolute inset-x-3 top-[max(env(safe-area-inset-top),12px)] flex items-start justify-between gap-3 rounded-2xl border-2 border-border bg-background px-4 py-2.5">
        {/* (One pause, top left, on every practice screen: a stray tap never ends a drill.) */}
        {!done && (
          <button
            type="button"
            aria-label="Pause"
            className="-ml-1.5 grid h-11 w-11 shrink-0 place-items-center rounded-full border-2 border-border text-foreground"
            onClick={() => {
              if (stage === "rep" || stage === "seen") stand();
              setMenu(true);
            }}
          >
            <Pause className="h-5 w-5" />
          </button>
        )}
        <div className="min-w-0 flex-1">
          <div className="font-display text-[1.35rem] uppercase leading-none">{setup.name}</div>
          <div className="mt-1 text-[14px] leading-snug text-muted-foreground">{setup.how}</div>
          {setup.reps.length > 1 && (
            <div className="mt-2 flex gap-1.5" role="img" aria-label={`Rep ${Math.min(i + 1, setup.reps.length)} of ${setup.reps.length}`}>
              {setup.reps.map((_, k) => (
                <span key={k} className={`h-2 w-7 rounded-full ${scores[k] === undefined ? (k === i ? "bg-foreground/60" : "bg-muted") : scores[k] >= 0.5 ? "bg-success" : "bg-destructive"}`} />
              ))}
            </div>
          )}
        </div>
      </header>
      {stage === "seen" && last !== undefined && (
        <div className={`pointer-events-none absolute inset-x-0 flex justify-center ${drill === "hands" ? "top-[58%]" : "top-[17%]"}`} role="status">
          <span className={`jump-slam jp-result px-4 py-1.5 font-display text-[1.9rem] uppercase leading-none ${last >= 0.5 ? "bg-primary text-primary-foreground" : "bg-background/90 text-foreground"}`}>{wordFor(drill, last >= 0.5)}</span>
        </div>
      )}
      <main className="absolute inset-x-0 bottom-0 flex min-h-[34%] flex-col items-center justify-end px-5 pb-[max(env(safe-area-inset-bottom),24px)] [text-shadow:0_1px_3px_rgb(0_0_0/0.75)] [&_.text-muted-foreground]:text-foreground">
        {done ? (
          <div className="flex w-full max-w-sm flex-col items-center gap-3 rounded-2xl border-2 border-border bg-background/90 p-5">
            <div className="font-display text-[5rem] leading-none tabular-nums">{total}</div>
            <div className="text-center text-[16px] font-semibold">{total >= 85 ? "Coaches noticed." : total >= 60 ? "A good day." : total >= 30 ? "Some good reps." : "Tomorrow."}</div>
            <button type="button" className="rx-cta mt-1" onClick={() => onDone(total)}>
              Done
            </button>
          </div>
        ) : stage === "away" || menu ? (
          <div className="flex w-full max-w-sm flex-col items-center gap-3 rounded-2xl border-2 border-border bg-background/90 p-5">
            <div className="font-display text-3xl">Paused</div>
            <button
              type="button"
              className="rx-cta"
              onClick={() => {
                setMenu(false);
                if (stage === "away") begin();
              }}
            >
              Go on
            </button>
            <button type="button" className="h-12 w-full rounded-xl border-2 border-border bg-surface text-[15px] font-semibold" onClick={onQuit}>
              Leave game
            </button>
          </div>
        ) : stage === "ready" ? (
          <button type="button" className="rx-cta max-w-sm" onClick={begin}>
            I&apos;m ready
          </button>
        ) : stage === "rep" && rep ? (
          <RepView key={i} rep={rep} onScore={finish} tells={tells} />
        ) : null}
      </main>
    </div>
  );
  return mounted ? createPortal(box, document.body) : box;
}
