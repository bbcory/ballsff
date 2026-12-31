/**
 * One ball after another (free football, slice A; rules in lib/rebuild/play/air.ts). Left thumb runs him anywhere, right thumb: JUMP, and DIVE. The ball has a tail and
 * one ring where it is meant to be met. Nothing else is on the field.
 */
import { useAskLeave } from "@/components/park/football/ask-leave";
import { LoadingTip } from "./loading-tip";
import { useCallback, useEffect, useRef, useState, type ReactNode, type CSSProperties } from "react";
import { ArrowUpLeft, ArrowUpRight, Repeat } from "lucide-react";
import { gameBuzz } from "@/lib/buzz";
import { freshSeed, makeRng } from "@/lib/games/rng";
import type { Lineup } from "@/lib/rebuild/depth";
import { AirPractice, oneOnOne, orderOf, practiceLos, RUNS, THROWS, type AirEnd, type AirMode, type AirRun, type Room, type Throw } from "@/lib/rebuild/play/air-practice";
import { type Break, CoverOne, coverOne } from "@/lib/rebuild/play/cover-one";
import { coverQb } from "@/lib/rebuild/play/cover-qb";
import { realQbOn } from "@/lib/park/football/one/real-qb";
import { getOpenOn } from "@/lib/park/football/one/open";
import { openOne } from "@/lib/rebuild/play/open-one";
import { TwoOnTwo } from "@/lib/rebuild/play/two-on-two";
import { YouCover } from "@/lib/rebuild/play/you-cover";
import { watchScreen } from "@/lib/rebuild/phone-report";
import { YouThrow } from "@/lib/rebuild/play/you-throw";
import { runCount, runGood, runLevel, runMode } from "@/lib/rebuild/play/air-run";
import { ALL_PLAYS } from "@/lib/rebuild/play/design";
import { type Feel, PAD, pushed } from "@/lib/rebuild/play/feel";
import { arcadeOn } from "@/lib/rebuild/arcade";
import { FootHearing } from "./audio/play";
import { useJumpPrefs } from "./prefs";
import { crowdBed, setGameSound, unlockGameSound } from "./sound";
import type { Kit } from "./draw";
import { ParkSettings } from "@/components/park/football/settings";
import { startMounted, startUp } from "@/lib/rebuild/start-load";
import { GameScreen, isPaused, localDelta, localXY } from "./sideways";
import { Again, AGAIN, againOn } from "./again";
import { AirCam } from "./air-shot";
import { CatchCam, keepView, keptView, nextView, seesOf, VIEW_NAME, type CatchView } from "./catch-cam";
import { CatchHits, lostWord, closeRing, CLOSES, lungeRing, type Hit } from "./catch-hits";
import { askedFeel } from "./feel";
import type { RunMove } from "./audio/foot";
import type { Stage } from "./stage3d";

const SAYS: Record<AirEnd["kind"], string> = { caught: "Caught", saved: "Juggled it, got it", picked: "Picked off", knocked: "Knocked away", dropped: "Dropped", missed: "Incomplete" };
const MODES: [AirMode, string][] = [["alone", "Alone"], ["covered", "Covered"], ["corner", "You cover"]];
/** B and C: what the touch was, and how his run after it ended. */
const touched = (e: AirEnd) => (e.kind !== "caught" && e.kind !== "saved" ? (e.timed === "early" ? "Too early" : e.timed === "late" ? "Too late" : SAYS[e.kind]) : e.timed === "perfect" ? "Perfect" : e.over ? "Over him" : SAYS[e.kind]);
const ran = (r: AirRun) => (r.over === "touchdown" ? "Touchdown" : `${r.over === "out" ? "Out of bounds" : r.over === "free" ? "Got away" : r.over === "tackled" ? "Tackled" : SAYS.caught}${r.yards >= 1 ? `, ${Math.round(r.yards)} yards` : ""}`);
/** The feel of his running (play/feel.ts), one of three; the choice stays on this phone. */
const FEEL_KEY = "bb-foot-feel";
/** What its button calls the three. ("Feel A": of three people new to it none knew what that changes.) */
const RUNS_LIKE: Record<Feel, string> = { A: "smooth", B: "quick", C: "instant" };
function keptFeel(): Feel {
  const asked = arcadeOn() ? askedFeel() : null;
  if (asked) return asked;
  try {
    const f = localStorage.getItem(FEEL_KEY);
    return arcadeOn() && (f === "B" || f === "C") ? f : "A";
  } catch {
    return "A";
  }
}

/** The ball's light and tail, and the ring where the passer meant it to be met. */
export function paint(c: CanvasRenderingContext2D, st: Stage, s: AirPractice, w: number, h: number, tail: [number, number][]) {
  c.clearRect(0, 0, w, h);
  const b = s.free.ball;
  // (The play is over: no light, no ring, the ball lies where it lies.)
  if (!b || s.free.held || !(s.flying || s.end) || s.beating || (s.end && b.z < 0.45)) return void (tail.length = 0);
  // (Thrown away: nobody is to run for it.)
  const away = s instanceof TwoOnTwo && s.thrownAway;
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
    if (!b.loose && !away) for (let k = 1; k < 9; k++) dot(b.x + ((b.aim.x - b.x) * k) / 9, b.y + ((b.aim.y - b.y) * k) / 9, 0.22, "rgba(255,255,255,0.8)");
    dot(b.x, b.y, 0.62, "rgba(4,8,18,0.7)");
    dot(b.x, b.y, 0.3, "rgba(255,212,71,0.95)");
  }
  if (!s.free.dead && !b.loose && !away) {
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
 * What the receiver's cameras go by. He covers, or throws himself: always the game's own shot, up the field, before the throw and after it (Cory, Dec 27: "when it got thrown it
 * would change the angle entirely making it impossible to see anything"). TWO ON TWO, a ball for his mate: the picture goes over to that one and stays turned as it was.
 */
const sees = (s: AirPractice) => (s instanceof YouCover || s instanceof YouThrow ? { ...seesOf(s), covers: true } : s instanceof TwoOnTwo && s.forWhom !== s.me ? { ...seesOf(s), me: s.forWhom, ball: null, has: false } : seesOf(s));

/** A throw button held longer than this throws high (milliseconds). */
const HELD = 220;
/** TWO ON TWO: the way that was drawn for him, faint, until the ball is thrown. He needn't take it. */
function suggested(c: CanvasRenderingContext2D, st: Stage, s: TwoOnTwo, way = s.ways.you) {
  c.lineCap = "round";
  c.lineJoin = "round";
  c.globalAlpha = s.phase === "pre" ? 0.6 : 0.32;
  c.strokeStyle = "#ffffff";
  c.lineWidth = 4;
  c.setLineDash([3, 11]);
  c.beginPath();
  let open = false;
  for (let i = 1; i < way.length; i++) for (let k = 0; k <= 8; k++) {
    const [a, b] = [way[i - 1]!, way[i]!], p = st.project(a[0] + ((b[0] - a[0]) * k) / 8, a[1] + ((b[1] - a[1]) * k) / 8, 0.03);
    if (!p[3]) continue;
    open ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]);
    open = true;
  }
  c.stroke();
  c.setLineDash([]);
  c.globalAlpha = 1;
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
/**
 * ONE ON ONE (components/park/football/one-on-one.tsx): somebody else says which ball comes, and is told how each one ended. The lights, the score and the way out are
 * theirs then, so nothing of this screen's stands at the top but the button for the feel.
 */
export interface OneHooks {
  /** Somebody's very first three balls: the corner is kind (rebuild/play/open-one.ts). */
  gentle?(): boolean;
  /** The ball that comes next; null: none yet, the go is over. It is asked again in every picture until there is one. */
  next(): { mode: AirMode; kind: Throw; level: number; side: 1 | -1; /** He covers: which way his man breaks. */ breaks?: Break | undefined } | null;
  /** It makes its downs itself (TWO ON TWO: lib/park/football/two/drive.ts); null: not yet. In place of `next`. */
  /** He covers in it: the receiver's cameras aren't his. */
  covers?: boolean;
  makes?(o: { off: Lineup; def: Lineup; play: (typeof ALL_PLAYS)[number]; rng: ReturnType<typeof makeRng> }, feel: Feel): AirPractice | null;
  /** Told in every picture from the ball's end on. */
  /** For one drawing only (two phones: this phone's own man ahead of the game). The answer puts the game back. */
  ahead?(s: AirPractice, t: number, dt: number): (() => void) | null;
  ended(s: { end: AirEnd | null; mode?: string; ran?: { td?: boolean; yards?: number } | null | undefined; ready?: boolean | undefined }): void;
  /** Shown the ball in every picture, from its line-up on; `at`: where a point of the field is in it (pixels; the fourth: it is in front of the eye). */
  sees?(s: AirPractice, at: (x: number, y: number, z: number) => readonly [number, number, number, boolean]): void;
  /** Two phones (lib/park/net/one-two.ts): the world for the ball `next` just named is theirs to make. */
  make?(o: { off: Lineup; def: Lineup; play: (typeof ALL_PLAYS)[number] }): AirPractice;
  /** Two phones: asked in every picture; true: ask for the next ball now, whatever this one shows. */
  wants?(s: AirPractice): boolean;
  /** Asked in every picture: a move of the catalogue his man does now (TWO ON TWO: the celebration he picked), once; null: none. */
  dances?(s: AirPractice): string | null;
}
/** His thumbs and what stands at the top keep clear of the notch and of the home bar's end. (Without a notch 1.5 and 0.75 rem, as it was.) */
const EDGES = { "--al": "max(1.5rem, calc(var(--side-l, 0px) + 0.5rem))", "--ar": "max(1.5rem, calc(var(--side-r, 0px) + 0.5rem))", "--at": "max(0.75rem, var(--side-l, 0px))", "--au": "max(0.75rem, var(--side-r, 0px))" } as CSSProperties;
export function AirPracticeScreen({ off, def, kit, onClose, start = "alone", flow, room, balls, one, done, board, top, gear, live }: { /** A friend is on the other phone. */ live?: boolean | undefined; /** Park: the gear at the top left (park/football/settings.tsx). */ gear?: { solo: boolean; how: readonly string[] } | undefined; one?: OneHooks | undefined; /** Drawn over the picture, inside this screen (it turns with the phone); a touch on it never reaches the stick. */ top?: ReactNode; /** The go is over: nothing for the thumbs on the screen, and the camera stays on him. */ done?: boolean | undefined; /** His points and his best, for a place that has a board of its own. */ board?: readonly [number, number] | undefined; off: Lineup; def: Lineup; kit: Kit; onClose: () => void; start?: AirMode; flow?: AirFlow | undefined; /** The ground he has: its two sides and its far end (yards). The big field when not given. */ room?: Room | undefined; /** These balls, over and over, and no others. */ balls?: readonly [Throw, AirMode][] | undefined }) {
  const [askLeave, asking] = useAskLeave(onClose);
  const [row, setRow] = useState(0);
  const [best, setBest] = useState(flow?.best ?? 0);
  const run = useRef({ row: 0, best: flow?.best ?? 0 });
  const [mode, setMode] = useState<AirMode>(start);
  const [says, setSays] = useState<string | null>(null);
  const [tally, setTally] = useState({ good: 0, all: 0 });
  const [knob, setKnob] = useState<[number, number]>([0, 0]);
  const gl = useRef<HTMLCanvasElement | null>(null), over = useRef<HTMLCanvasElement | null>(null), box = useRef<HTMLDivElement | null>(null);
  const jumpAt = useRef<HTMLButtonElement | null>(null);
  const sim = useRef<AirPractice | null>(null), n = useRef(0), thumb = useRef<{ id: number; x: number; y: number } | null>(null), keys = useRef(new Set<string>());
  // (ONE ON ONE has a run after the catch, and that is only in B and C: there he never plays in A, and the button goes between those two.)
  const [chose, setFeel] = useState<Feel>(keptFeel), feel: Feel = one?.makes ? "B" : one && chose === "A" ? "B" : chose;
  const props = useRef({ off, def, kit, mode, flow, room, balls, feel, one, done, board });
  props.current = { off, def, kit, mode, flow, room, balls, feel, one, done, board };
  const nextFeel = () => {
    const f: Feel = feel === "A" ? "B" : feel === "B" ? "C" : one ? "B" : "A";
    setFeel(f);
    if (sim.current) sim.current.feel = f;
    try {
      localStorage.setItem(FEEL_KEY, f);
    } catch {
      // Private mode or storage full: the choice holds until the screen closes.
    }
  };
  // What is heard (audio/): the words of air.ts, from where they happen.
  const [ears] = useState(() => (arcadeOn() ? new FootHearing() : null));
  const [{ sound, buzz }, setJump] = useJumpPrefs();
  useEffect(() => setGameSound(sound), [sound]);
  useEffect(() => () => crowdBed(false), []);
  const [eye] = useState(() => new AirCam());
  // Where the camera stands for the receiver (catch-cam.ts), one of three; the choice stays on this phone. Arcade off: behind him, as always.
  const [view, setView] = useState<CatchView>(() => (arcadeOn() ? keptView() : "behind"));
  const [turn] = useState(() => new CatchCam(view));
  const nextCam = () => {
    const v = nextView(view);
    setView(v);
    turn.view = v;
    keepView(v);
  };
  // (The go is over: a thumb that is still down has let go.)
  useEffect(() => {
    if (!done) return;
    thumb.current = null;
    setKnob([0, 0]);
    turn.thumb(0, 0);
    sim.current?.thumb(0, 0);
  }, [done, turn]);
  /** No down is being played: before the snap, or once it has ended. */
  const between = useCallback(() => {
    const s = sim.current as { phase?: string; end?: unknown } | null;
    return !s || s.phase === "pre" || !!s.end;
  }, []);
  const [hits] = useState(() => new CatchHits());
  /** A new world: the picture starts sharp. */
  const cut = useRef(true), goEnds = useRef(true);
  /** The field has been drawn: until then a plain cover, never its first unfinished pictures. */
  const [ready, setReady] = useState(false);
  /** The same for a thumb: nothing under the cover is pressed. */
  const open = useRef(false);
  /** It still isn't there after half a minute: say so, and a way back. (Should it come after all, he plays.) */
  const [stuck, setStuck] = useState(false);
  useEffect(() => {
    if (ready) return;
    const t = setTimeout(() => setStuck(true), 30_000);
    return () => clearTimeout(t);
  }, [ready]);
  /** A ball is on its way: nothing at the top of the picture, that is where it comes from. */
  const [flying, setFlying] = useState(false);
  /** He is the quarterback and still has it: two buttons to throw in place of JUMP and DIVE. The numbers on his men's backs, and who of them is open. */
  const [throwing, setThrowing] = useState<{ left: string; right: string; openL: boolean; openR: boolean } | null>(null);
  const held = useRef<{ side: "left" | "right"; at: number } | null>(null);
  /** The last finger that came down: a tap or not (the beat after a play). */
  const finger = useRef<{ id: number; x: number; y: number; at: number } | null>(null);
  const aims = (side: "left" | "right") => (e: React.PointerEvent) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const s = sim.current;
    if (s?.beating) return void s.press("jump");
    if (!(s instanceof YouThrow) || !s.canThrow) return;
    held.current = { side, at: performance.now() };
    s.holds = s.man(side).id;
  };
  /** A tap is hard and flat; held for a moment it goes up high. */
  const lets = (side: "left" | "right") => (e: React.PointerEvent) => {
    e.stopPropagation();
    const h = held.current, s = sim.current;
    held.current = null;
    if (!(s instanceof YouThrow)) return;
    s.holds = null;
    if (h?.side === side && s.throwTo2(side, performance.now() - h.at > HELD)) gameBuzz("football", "medium");
  };

  // A great catch or a hurdle once more (again.ts): the twin of the ball that is on, and the replay while there is one.
  const twin = useRef<Again | null>(null), rerun = useRef<Again | null>(null), had = useRef(false);
  const [again, setAgain] = useState(false);
  const enough = useCallback(() => {
    if (!rerun.current) return;
    rerun.current = null;
    cut.current = true;
    setAgain(false);
  }, []);
  const next = useCallback(() => {
    twin.current = null;
    const { off, def, flow, room, mode, balls, one } = props.current, was = sim.current;
    if (one?.makes) {
      const seed = freshSeed(), born = () => one.makes!({ off, def, play: ALL_PLAYS.find((p) => p.kind === "pass" && (!p.form || p.form === "spread"))!, rng: makeRng(seed) }, props.current.feel);
      const s = born();
      if (!s) return;
      const t = againOn() ? born() : null;
      n.current++;
      setSays(null);
      sim.current = s;
      if (was) s.takes(was), t?.takes(was);
      if (t) twin.current = new Again(s, t);
      cut.current = true;
      return;
    }
    const asked = one ? one.next() : null;
    // (The go is over: the next touchdown is the first again.)
    if (one && !asked && was) return void (goEnds.current = true);
    const k = n.current++;
    const set = mode === "corner" ? undefined : balls, at = (k: number): AirMode => (set ? set[k % set.length]![1] : flow && mode !== "corner" ? runMode(k, flow.alone, mode) : mode);
    const what = (k: number): Throw => (set ? set[k % set.length]![0] : orderOf(at(k))[k % orderOf(at(k)).length]!);
    const m = asked?.mode ?? (one ? "covered" : at(k)), kind = asked?.kind ?? what(k), level = asked?.level ?? (flow || m === "corner" ? runLevel(run.current.row) : 0.5);
    setSays(null);
    // The same world goes on: he is where he is, on either side of the ball. (ONE ON ONE: every ball from a line-up of its own.)
    if (!one && was && k > 0 && (m === "corner") === (was.mode === "corner")) return was.again(kind, { mode: m, level, soon: at(k + 1) === "covered" ? what(k + 1) : null, luck: set && makeRng(500 + (k % set.length)) });
    const play = ALL_PLAYS.find((p) => p.kind === "pass" && (!p.form || p.form === "spread"))!, side = asked?.side ?? (k % 2 ? 1 : -1), seed = set ? 500 : freshSeed();
    // (The rules make its balls themselves: where they start, how much sooner each comes.)
    const born = (rng: ReturnType<typeof makeRng>): AirPractice => one && asked?.breaks ? (realQbOn() ? coverQb({ off, def, play, rng }, asked.breaks, side, level, props.current.feel, one.gentle?.()) : coverOne({ off, def, play, rng }, asked.breaks, side, level, props.current.feel)) : one && m === "covered" ? (one.make?.({ off, def, play }) ?? (getOpenOn() ? openOne({ off, def, play, rng }, kind, side, level, props.current.feel, one.gentle?.()) : oneOnOne({ off, def, play, rng }, kind, side, level, props.current.feel))) : new AirPractice({ off, def, play, los: practiceLos(), rng }, m, kind, side, level, room, !!flow || !!set || m === "corner");
    const s = (sim.current = born(makeRng(seed)));
    if (was) s.takes(was);
    s.feel = props.current.feel;
    // (Two phones: the world is not made here, and nobody waits for the other one's replay.)
    if (againOn() && one && !one.make) {
      const t = born(makeRng(seed));
      if (was) t.takes(was);
      t.feel = props.current.feel;
      twin.current = new Again(s, t);
    }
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
    startMounted();
    let dead = false, raf = 0, stage: Stage | null = null, back: (() => void) | null = null, last = performance.now(), clock = 0, acc = 0, drawn = 0, air = false, told: unknown = null, beatOf: unknown = null, ends: unknown = null, lined: AirPractice | null = null, wait = 0;
    let shown = "", lit = "";
    const report = watchScreen(() => ((s) => `Football, ${s instanceof YouCover ? "you cover" : s instanceof YouThrow ? "you throw" : s instanceof TwoOnTwo ? "two on two" : props.current.one ? "one on one" : "warm-up"}`)(sim.current), () => stage?.facts() ?? {});
    let tail: [number, number][] = [];
    let heard: { of: AirPractice | null; n: number } = { of: null, n: 0 };
    let told2: { of: AirPractice | null; n: number } = { of: null, n: 0 };
    /** When the corner began his lunge. */
    let lunge: number | null = null;
    /** Which of the run it is: each leaves less time than the one before. */
    let lunges = 0, runs: unknown = null;
    const size = () => {
      const el = box.current, g = gl.current, o = over.current;
      if (!el || !g || !o || !stage) return;
      const [w, h, dpr] = [Math.max(200, el.clientWidth), Math.max(200, el.clientHeight), Math.min(3, window.devicePixelRatio || 1)];
      stage.resize(w, h, dpr);
      [o.width, o.height] = [Math.round(w * dpr), Math.round(h * dpr)];
      o.getContext("2d")?.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    void import("./stage3d").then((m) => m.stageReady().then(() => m)).then((m) => {
      if (dead || !gl.current) return;
      if (!m.canStage()) return startUp();
      const lent = m.borrowStage(gl.current);
      [stage, back] = [lent.stage, lent.back];
      size();
    });
    // What was drawn somewhere else than the game has it, put back before the frame is over: nothing ever steps from it.
    let unput: (() => void) | null = null;
    const draws = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const s = sim.current;
      if (!s || !stage) return;
      report.frame(now);
      const held = isPaused(), tight = s.feel !== "A";
      let hit: Hit | null = null;
      if (ears) ears.feel = s.feel;
      // Once more: the twin plays it, slowly. Nothing is counted, heard or pressed.
      const r = rerun.current;
      if (r) {
        if (!held) for (acc += dt * AGAIN.pace; acc >= 1 / 60 && !r.over; acc -= 1 / 60) r.step();
        if (r.over) (acc = 0), enough();
        else {
          const t = r.twin;
          clock += held ? 0 : dt * AGAIN.pace;
          stage.stepPast = acc;
          stage.aim(r.shot(), dt, cut.current);
          cut.current = false;
          if (told2.of !== t) told2 = { of: t, n: t.events.length };
          if (t.events.length > told2.n) stage.events(t, t.events.slice(told2.n).filter((e) => /^air:(lunge|cut|tackle|ran|td):/.test(e)));
          told2.n = t.events.length;
          stage.frame(t, props.current.kit, { clock, shake: 0, toGo: 0, side: "o", me: t.wr.id, plain: true }, held ? 0 : dt * AGAIN.pace);
          over.current?.getContext("2d")?.clearRect(0, 0, box.current?.clientWidth ?? 0, box.current?.clientHeight ?? 0);
          return;
        }
      }
      if (!held) hits.step(dt);
      // (As he has it the men stand still for a moment, not the picture: catch-hits.ts. In A never.)
      const go = tight && hits.stopped ? 0 : dt;
      // (Nothing is thrown before he can see it.)
      if (drawn > 3) startUp();
      if (!held && drawn > 3) {
        clock += go;
        acc += go;
        // A breath before he goes: where the man is, where the passer is.
        if (lined !== s) [lined, wait] = [s, 0];
        if (s.phase === "pre" && ((wait += dt) > (s instanceof TwoOnTwo ? s.breath : 0.25) || (props.current.flow && n.current > 1))) s.snap();
        for (; acc >= 1 / 60; acc -= 1 / 60) {
          const k = keys.current, x = (k.has("d") ? 1 : 0) - (k.has("a") ? 1 : 0), y = (k.has("w") ? 1 : 0) - (k.has("s") ? 1 : 0);
          if (k.size) turned(s, x / (Math.hypot(x, y) || 1), -y / (Math.hypot(x, y) || 1));
          const n0 = s.free.events.length;
          s.step();
          for (const e of s.free.events.slice(n0)) {
            if (e.includes(`:${s.me.id}:snap`) || e.includes(`:${s.me.id}:pick`)) gameBuzz("football", "success");
            else if (e.startsWith("hands:") || e.startsWith("bump:")) gameBuzz("football", "light");
          }
        }
        if (s.end && told !== s.end) {
          told = s.end;
          // (He covers: a hand on it is what he is there for, and has a word of its own.)
          const covers = s instanceof CoverOne || s instanceof YouCover;
          // (The quarterback has kept it himself: nobody has caught anything.)
          if (tight && !(s instanceof YouThrow && s.kept)) hit = hits.end(s.end, runGood(covers ? "corner" : s.mode, s.end.kind) && (covers || s.end.kind !== "knocked"), covers ? (s.end.kind === "picked" ? "PICKED OFF" : "SWATTED") : undefined, covers || (s instanceof TwoOnTwo && (s.wr !== s.me || s.thrownAway)) ? null : lostWord(s.end));
          if (hit && (hit.perfect || hit.over)) stage.cheer(s, false);
          // (A second beat for a perfect one.)
          if (hit?.perfect) setTimeout(() => gameBuzz("football", "success"), 90);
          setSays(s.feel === "A" || s.mode === "corner" ? SAYS[s.end.kind] : touched(s.end));
          const good = runGood(covers ? "corner" : s.mode, s.end.kind);
          setTally((t) => ({ good: t.good + (good ? 1 : 0), all: t.all + 1 }));
          const r = run.current;
          const beaten = r.best;
          Object.assign(r, runCount(r, good));
          setRow(r.row);
          if (r.best > beaten) setBest(r.best), props.current.flow?.onBest?.(r.best);
        }
        // (Everybody stands again: who won it shows it.)
        if (s.beating && beatOf !== s.end) {
          beatOf = s.end;
          const p = s.beatPair;
          stage.beat(p.won, p.lost, !!p.won && s.free.held === p.won);
        }
        if (s.carry?.over && ends !== s.carry) {
          ends = s.carry;
          // (He covers: his end zone is the other one, and a touchdown of the receiver's is nothing to cheer.)
          const his = !(s instanceof YouCover) && (s.mode !== "corner" || s.free.held === s.me.id);
          if (s.carry.over === "touchdown" && his) hits.touchdown(), ears?.touchdown(), stage.cheer(s, true, s.mode === "corner" ? -s.way : s.way);
          setSays(ran(s.carry));
          gameBuzz("football", s.carry.over === "touchdown" && his ? "success" : s.carry.over === "tackled" ? "medium" : "light");
        }
        // (Before the ball is told to be over: the end card comes after it.)
        const tw = twin.current;
        if (s.end && s.ready && tw?.real === s) {
          twin.current = null;
          if ((had.current = !had.current && tw.begins())) {
            // (The paper of a touchdown falls by this clock: the air is clear again.)
            (rerun.current = tw), (acc = 0), (clock += 20), (cut.current = true);
            return setAgain(true);
          }
        }
        if (s.end) props.current.one?.ended(s);
        if ((s.end && s.ready) || props.current.one?.wants?.(s)) (tail = []), next();
      }
      const now2 = sim.current!;
      // (A place with a board of its own shows his points and his best on it.)
      const bd = props.current.board;
      if (bd && shown !== bd.join()) (shown = bd.join()), stage.score(bd[0], bd[1], 0, 0);
      // (What the clock has left over after its whole steps: the ball in the air is drawn that much farther on.)
      stage.stepPast = acc;
      if (goEnds.current && props.current.one) (goEnds.current = false), stage.newGo();
      stage.aim(turn.shot(sees(now2), eye.shot(now2, held ? 0 : dt, cut.current, !!props.current.one), held ? 0 : dt, cut.current), dt, cut.current);
      cut.current = false;
      // (What happens in the run after a catch is told to the stage in words, as a down tells it: the lunge, the cut, the tackle, over the line. In A there is no such run.)
      if (told2.of !== now2) told2 = { of: now2, n: 0 };
      if (tight && now2.events.length > told2.n) stage.events(now2, now2.events.slice(told2.n).filter((e) => /^air:(lunge|cut|tackle|ran|td):/.test(e)));
      told2.n = now2.events.length;
      const field = stage;
      // (Nor is anything said, or a clock begun, before he can see it.)
      if (!held && drawn > 2) props.current.one?.sees?.(now2, (x, y, z) => field.project(x, y, z));
      const dance = held ? null : props.current.one?.dances?.(now2);
      if (dance) stage.cue(now2.me.id, dance, { flip: false, top: false, in: 0.12 });
      unput = !r && !held ? (props.current.one?.ahead?.(now2, now / 1000, dt) ?? null) : null;
      stage.frame(now2, props.current.kit, { clock, shake: 0, toGo: 0, side: now2.mode === "corner" || now2 instanceof YouCover ? "d" : "o", me: now2.me.id, plain: true, ...(tight ? { punch: hits.punch, squeeze: hits.squeeze, wall: held ? 0 : dt } : {}) }, go);
      // (Pictures without the field or without him don't count. `up`: a stage that builds its paints beside the picture says when it is through.)
      if (drawn < 9 && !stage.blank && (drawn > 0 || (stage.up && stage.headOf(now2.me.id))) && ++drawn === 3) report.up(), (open.current = true), setReady(true);
      // (ONE ON ONE: from the snap until the ball is over, the run after the catch too.)
      const y = now2 instanceof YouThrow && now2.gone0 && !props.current.done ? now2 : null, no = (m: { id: string }) => String(now2.byId.get(m.id)?.p.j ?? "");
      const row = y ? { left: no(y.man("left")), right: no(y.man("right")), openL: y.isOpen(y.man("left")), openR: y.isOpen(y.man("right")) } : null, key = row ? Object.values(row).join() : "";
      if (key !== lit) (lit = key), setThrowing(row);
      const up = props.current.one ? now2.phase !== "pre" && !(now2.carry ? now2.carry.over : now2.end) : now2.flying;
      if (up !== air) setFlying((air = up));
      const st = stage;
      // (Told with the down they were said in: the next ball may be lined up already.)
      // (All of them since the last frame: a press comes between two steps, and its word with it.)
      if (heard.of !== s) heard = { of: s, n: 0 };
      const words = s.free.events.slice(heard.n);
      heard.n = s.free.events.length;
      ears?.jumpBall(words, s.free, s.me.id, dt, { seen: (x, y, z) => ((p) => (p[3] ? [p[0], p[1]] : null))(st.project(x, y, z)), w: box.current?.clientWidth ?? 1, feet: st.feetOf(s.me.id), hit, move: (s as { move?: RunMove | null }).move, hips: (id) => st.hipsOf(id), doing: (id) => st.doingOf(id), two: s instanceof TwoOnTwo ? { arm: s.arm, has: s.gone0, pre: s.phase === "pre", x: s.qb.x, y: s.qb.y } : null, paused: held });
      const o = over.current, c = o?.getContext("2d");
      if (o && c) {
        const [w, h] = [box.current!.clientWidth, box.current!.clientHeight];
        paint(c, stage, now2, w, h, tail);
        if (now2 instanceof TwoOnTwo && !(now2 instanceof YouCover) && now2.gone0) suggested(c, stage, now2);
        // (He covers one of the two: gold while he is right on him.)
        if (now2 instanceof YouCover && now2.phase !== "pre" && !now2.end) closeRing(c, stage.project(now2.me.x, now2.me.y, 0.03), now2.onHim ?? now2.close);
        // (He throws: both his men's ways, gold under whoever is open, and the ring of the one who throws himself at him.)
        if (now2 instanceof YouThrow && now2.gone0) {
          suggested(c, stage, now2, now2.ways.mate);
          for (const x of [now2.man("left"), now2.man("right")]) if (now2.phase !== "pre" && now2.isOpen(x)) closeRing(c, stage.project(x.x, x.y, 0.03), true);
          const r = now2.rushTells;
          if (r) lungeRing(c, stage.project(now2.rushMan.x, now2.rushMan.y, 0), r.t, r.tells);
        }
        // (Over the JUMP button: 24 from the edges, 116 across.)
        const lunger = tight && !now2.carry?.over ? now2.free.men.find((x) => x.rush === RUNS.lunge.times) : undefined;
        if (!lunger) lunge = null;
        else {
          if (lunge === null) [lunge, lunges, runs] = [now2.t, runs === now2.carry ? lunges + 1 : 1, now2.carry];
          lungeRing(c, stage.project(lunger.x, lunger.y, 0), now2.t - lunge, CLOSES * RUNS.lunge.tells[Math.min(lunges, RUNS.lunge.tells.length) - 1]!, now2.lowLunge);
        }
        if (now2 instanceof CoverOne && !now2.end && now2.phase !== "pre") closeRing(c, stage.project(now2.me.x, now2.me.y, 0.03), now2.close);
        if (tight) hits.draw(c, w, h, stage.ballAt(), [jumpAt.current ? jumpAt.current.offsetLeft + 58 : w - 82, h - 158]);
      }
    };
    const loop = (now: number) => {
      try {
        draws(now);
      } finally {
        unput?.();
        unput = null;
      }
    };
    raf = requestAnimationFrame(loop);
    const ro = new ResizeObserver(size);
    if (box.current) ro.observe(box.current);
    const down = (e: KeyboardEvent) => {
      if (props.current.done || !open.current) return;
      const k = e.key.toLowerCase();
      if ("wasd".includes(k)) keys.current.add(k);
      if (!e.repeat && k === " ") sim.current?.press("jump");
      if (!e.repeat && (k === "q" || k === "e") && sim.current instanceof YouThrow) sim.current.throwTo2(k === "q" ? "left" : "right", e.shiftKey);
      if (!e.repeat && k === "shift") sim.current?.press("dive");
    };
    const upKey = (e: KeyboardEvent) => {
      keys.current.delete(e.key.toLowerCase());
      if (!keys.current.size && !thumb.current) turn.thumb(0, 0), sim.current?.thumb(0, 0);
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", upKey);
    return () => {
      dead = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", upKey);
      report.close();
      back?.();
    };
  }, [next, ears, eye, hits, turn]);

  /** The thumb, as it is on the picture: to the right, and up. (A view that has come round under it: catch-cam.ts says what it means.) */
  const turned = (s: AirPractice, x: number, y: number) => s.thumb(...turn.thumb(x, -y));
  const steer = (e: React.PointerEvent) => {
    const t = thumb.current;
    if (!t || t.id !== e.pointerId) return;
    const [px, py] = localXY(e.clientX, e.clientY, e.currentTarget.getBoundingClientRect());
    let [x, y] = [px - t.x, py - t.y];
    const d = Math.hypot(x, y);
    // (The stick comes along when the thumb goes past its rim, so a turn back is there at once.)
    const feel = sim.current?.feel ?? "A", { rim } = PAD[feel];
    if (d > rim) [t.x, t.y, x, y] = [px - (x / d) * rim, py - (y / d) * rim, (x / d) * rim, (y / d) * rim];
    setKnob([x, y]);
    const len = pushed(feel, Math.hypot(x, y));
    if (sim.current) len === 0 ? (turn.thumb(0, 0), sim.current.thumb(0, 0)) : turned(sim.current, (x / (Math.hypot(x, y) || 1)) * len, (y / (Math.hypot(x, y) || 1)) * len);
  };
  void localDelta;
  const lift = (e: React.PointerEvent) => {
    if (thumb.current?.id !== e.pointerId) return;
    thumb.current = null;
    setKnob([0, 0]);
    turn.thumb(0, 0);
    sim.current?.thumb(0, 0);
  };
  const go = (kind: "jump" | "dive") => (e: React.PointerEvent) => {
    e.stopPropagation();
    if (sim.current?.press(kind)) gameBuzz("football", "medium");
  };
  return (
    <GameScreen live={live} className="flex select-none flex-col bg-background" style={EDGES}>
      {asking}
      <div
        ref={box}
        className="relative min-h-0 flex-1 overflow-hidden"
        style={{ touchAction: "none" }}
        onPointerDownCapture={(e) => {
          unlockGameSound();
          finger.current = { id: e.pointerId, x: e.clientX, y: e.clientY, at: performance.now() };
        }}
        // (A new tap goes on from the beat after a play. A thumb that lies on the stick, or moves it, is not one. The buttons press for themselves.)
        onPointerUpCapture={(e) => {
          const t = finger.current;
          if (t?.id === e.pointerId && sim.current?.beating && performance.now() - t.at < 300 && Math.hypot(e.clientX - t.x, e.clientY - t.y) < 12) sim.current.press("jump");
        }}
        onPointerDown={(e) => {
          if (done) return;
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
        {again && (
          <button type="button" aria-label="Skip the replay" onPointerDown={(e) => (e.stopPropagation(), enough())} onClick={enough} className="absolute inset-0 z-40 flex items-end justify-center pb-6">
            <span className="rounded-full bg-background/85 px-4 py-2 text-[13px] font-bold text-foreground">Replay. Tap to skip</span>
          </button>
        )}
        {top && !again && <div onPointerDown={(e) => e.stopPropagation()}>{top}</div>}
        {gear && !done && !again && ready && (
          <ParkSettings {...gear} pauses={arcadeOn() && !!gear.solo} between={between} sound={sound} onSound={(on) => setJump({ sound: on })} buzz={buzz} onBuzz={(on) => setJump({ buzz: on })} camera={arcadeOn() && mode !== "corner" && !one?.covers ? { name: VIEW_NAME[view], next: nextCam } : undefined} onLeave={onClose} />
        )}
        <div className={`absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-3 pl-[var(--at,0.75rem)] pr-[var(--au,0.75rem)] ${one ? "pt-16" : ""} transition-opacity duration-150 ${flying ? "pointer-events-none opacity-0" : ""}`} aria-hidden={flying} onPointerDown={(e) => e.stopPropagation()}>
          {!one && (
          <>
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
            {/* (B and C: nothing to read while playing. What the touch was is said on the picture.) */}
            {(feel === "A" || mode === "corner") && <div className="font-display text-xl leading-none text-foreground">{says ?? THROWS[sim.current?.kind ?? "chest"].name}</div>}
            <div className="mt-1 text-[12px] font-semibold text-muted-foreground">{mode === "corner" ? `${tally.good} of ${tally.all} stopped` : flow ? `In a row ${row} · Best ${best}` : `${tally.good} of ${tally.all} caught`}</div>
          </div>
          </>
          )}
          <div className="flex gap-2">
            {arcadeOn() && !one?.makes && (
              <button type="button" aria-label={`You run: ${RUNS_LIKE[feel]}. Tap for the next one`} onClick={nextFeel} className="flex h-11 items-center gap-2 rounded-xl border-2 border-foreground/45 bg-background/85 px-3 text-[13px] font-bold text-foreground active:scale-95">
                <span>
                  <span className="text-foreground/70">You run:</span> {RUNS_LIKE[feel]}
                </span>
                <Repeat className="h-4 w-4 text-primary" aria-hidden />
              </button>
            )}
            {/* (Beside "You run", never on another button. Only where he is the receiver.) */}
            {arcadeOn() && mode !== "corner" && !one?.covers && (
              <button type="button" aria-label={`Camera: ${VIEW_NAME[view]}. Tap for the next one`} onClick={nextCam} className="flex h-11 items-center gap-2 rounded-xl border-2 border-foreground/45 bg-background/85 px-3 text-[13px] font-bold text-foreground active:scale-95">
                <span>
                  <span className="text-foreground/70">Camera:</span> {VIEW_NAME[view]}
                </span>
                <Repeat className="h-4 w-4 text-primary" aria-hidden />
              </button>
            )}
            {/* (New look: the pause at the top left holds the way out; this one stays where there is no pause.) */}
            {!one && !(arcadeOn() && gear?.solo && !done && !again && ready) && (
              <button type="button" onClick={done ? onClose : askLeave} className="h-11 rounded-xl bg-background/85 px-4 text-[13px] font-bold text-foreground">
                Done
              </button>
            )}
          </div>
        </div>
        {!done && !again && (
        <>
        <div className="pointer-events-none absolute bottom-6 left-[var(--al,1.5rem)] h-[116px] w-[116px] rounded-full border-2 border-foreground/30 bg-background/40">
          <div className="absolute left-1/2 top-1/2 h-[52px] w-[52px] rounded-full bg-foreground/85" style={{ transform: `translate(calc(-50% + ${knob[0]}px), calc(-50% + ${knob[1]}px))` }} />
        </div>
        {throwing && (["left", "right"] as const).map((side) => {
          const open = side === "left" ? throwing.openL : throwing.openR, Arrow = side === "left" ? ArrowUpLeft : ArrowUpRight;
          return (
            <button key={side} type="button" aria-label={`Throw to your man on the ${side}. Hold for a high ball`} onPointerDown={aims(side)} onPointerUp={lets(side)} onPointerCancel={() => (held.current = null)} className={`absolute bottom-6 z-10 flex h-[108px] w-[108px] touch-none flex-col items-center justify-center rounded-full bg-primary font-display text-primary-foreground active:scale-95 ${side === "left" ? "right-[calc(var(--ar,1.5rem)+118px)]" : "right-[var(--ar,1.5rem)]"} ${open ? "ring-4 ring-warning" : ""}`}>
              <Arrow className="h-9 w-9" strokeWidth={3} aria-hidden />
              <span className="text-2xl leading-none">{side === "left" ? throwing.left : throwing.right}</span>
            </button>
          );
        })}
        {!throwing && (
        <>
        <button type="button" aria-label="Dive" onPointerDown={go("dive")} className="absolute bottom-6 right-[calc(var(--ar,1.5rem)+126px)] h-[76px] w-[76px] rounded-full border-2 border-foreground/40 bg-background/70 font-display text-lg text-foreground active:scale-95">
          DIVE
        </button>
        <button type="button" aria-label="Jump" ref={jumpAt} onPointerDown={go("jump")} className="absolute bottom-6 right-[var(--ar,1.5rem)] h-[116px] w-[116px] rounded-full bg-primary font-display text-3xl text-primary-foreground active:scale-95">
          JUMP
        </button>
        </>
        )}
        </>
        )}
        {/* (Over everything, words and buttons too: before he can see the field there is nothing to read or press but the way back.) */}
        {!ready && (
          <div className="absolute inset-0 z-[60] flex flex-col items-center justify-center gap-4 bg-background text-sm font-semibold text-muted-foreground" onPointerDown={(e) => e.stopPropagation()}>
            <span role="status" className={stuck ? "" : "animate-pulse"}>
              {stuck ? "The field isn't loading on this phone right now." : one || flow ? "Loading the field…" : "Getting the field ready"}
            </span>
            {!stuck && (one || flow) && !one?.makes && <LoadingTip kinds={["catch"]} />}
            <button type="button" onClick={onClose} className={stuck ? "h-11 rounded-xl bg-primary px-5 text-[13px] font-bold text-primary-foreground" : "absolute right-[max(0.75rem,var(--side-r,0px))] top-[max(0.75rem,var(--safe-top,0px))] h-11 rounded-xl bg-surface px-4 text-[13px] font-bold text-foreground"}>
              {stuck ? "Go back" : "Done"}
            </button>
          </div>
        )}
      </div>
    </GameScreen>
  );
}
