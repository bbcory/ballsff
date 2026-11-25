/**
 * Jump In · Practice — steps 1–2 of the playable game (site-admin testing
 * only, like the rest of Rebuild). Your offense runs passes, runs and screens
 * against a defense with your own thumb: tap the field to snap, tap a receiver
 * to throw (hold for touch or a lob, drag to lead him), drag on open grass to
 * move the quarterback; with the ball, hold left or right of the runner to
 * steer, flick sideways to juke, flick up to lower the shoulder. Nothing here
 * touches the save.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, RotateCcw, X } from "lucide-react";
import { freshSeed, makeRng } from "@/lib/games/rng";
import { lineupFrom } from "@/lib/rebuild/depth";
import { userGameNow } from "@/lib/rebuild/live";
import { DEF_LOOKS, FIELD_W, LOOK_NAME, PASS_PLAYS, RUN_PLAYS, SCREEN_PLAYS, type DefLook, type Play } from "@/lib/rebuild/play/design";
import { DT, PlaySim, type PlayResult } from "@/lib/rebuild/play/sim";
import { depthOf, rosterOf, type RebuildSave } from "@/lib/rebuild/season";
import { colorGap, drawFrame, toScreen, toWorld, type Kit, type View } from "./draw";

/** The parts of a pointer event the field uses. */
type RPointerEvent = { clientX: number; clientY: number; pointerId: number; currentTarget: Element };

const START = 25;
const spot = (yl: number) => (yl === 50 ? "the 50" : yl < 50 ? `own ${yl}` : `opp ${100 - yl}`);
const lastName = (n: string) => n.split(" ").slice(1).join(" ") || n;

interface Tally {
  att: number;
  cmp: number;
  yds: number;
  car: number;
  ryd: number;
  td: number;
  int: number;
  sack: number;
}
const ZERO: Tally = { att: 0, cmp: 0, yds: 0, car: 0, ryd: 0, td: 0, int: 0, sack: 0 };

const GROUPS = [
  { k: "pass", label: "Pass", plays: PASS_PLAYS },
  { k: "run", label: "Run", plays: RUN_PLAYS },
  { k: "screen", label: "Screen", plays: SCREEN_PLAYS },
] as const;

type Touch =
  | { kind: "throw"; id: string; at: number; x: number; y: number; lead: [number, number] }
  | { kind: "stick"; at: number; x0: number; y0: number; x1: number; y1: number }
  | { kind: "steer"; at: number; x: number; y: number };

export function JumpInPractice({ save, onClose }: { save: RebuildSave; onClose: () => void }) {
  const next = userGameNow(save);
  const [foe, setFoe] = useState(() => (next ? (next.h === save.team ? next.a : next.h) : (save.team + 1) % save.teams.length));
  const off = useMemo(() => lineupFrom(depthOf(save, save.team), rosterOf(save, save.team)), [save]);
  const def = useMemo(() => lineupFrom(depthOf(save, foe), rosterOf(save, foe)), [save, foe]);
  const me = save.teams[save.team];
  const them = save.teams[foe];

  const [play, setPlay] = useState<Play>(PASS_PLAYS[0] as Play);
  const [look, setLook] = useState<DefLook | "any">("any");
  const [los, setLos] = useState(START);
  const [phase, setPhase] = useState<"pre" | "live" | "run" | "done">("pre");
  const [result, setResult] = useState<PlayResult | null>(null);
  const [shown, setShown] = useState<DefLook>("zone");
  const [tally, setTally] = useState<Tally>(ZERO);
  const [n, setN] = useState(0);

  const wrap = useRef<HTMLDivElement | null>(null);
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const simRef = useRef<PlaySim | null>(null);
  const view = useRef<View>({ w: 390, h: 600, s: 390 / FIELD_W, camY: 0, anchor: 0.7 });
  const touch = useRef<Touch | null>(null);
  const fx = useRef({ shake: 0, clock: 0 });

  const kit: Kit = useMemo(() => {
    const oc = me?.c ?? "#1f4fd1";
    // The defense wears white with its own color on the helmet; when that's too close to your jersey, its second color.
    const dc = [them?.c, them?.c2, "#20242c"].find((x): x is string => !!x && colorGap(x, oc) > 0.45 && colorGap(x, "#f4f5f7") > 0.3) ?? "#20242c";
    return { oc, oc2: me?.c2 ?? "#ffffff", dc, ez: them?.c ?? "#7a1f1f", ezName: them?.nick ?? "" };
  }, [me, them]);

  // A fresh down whenever the play, the defense, the spot or the rep changes.
  useEffect(() => {
    const real: DefLook = look === "any" ? (DEF_LOOKS[Math.floor(Math.random() * DEF_LOOKS.length)] as DefLook) : look;
    simRef.current = new PlaySim({ off, def, play, look: real, los, rng: makeRng(freshSeed()) });
    setShown(real);
    setPhase("pre");
    setResult(null);
    touch.current = null;
    view.current.camY = 0;
  }, [off, def, play, look, los, n]);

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
      Object.assign(view.current, { w, h, s: w / FIELD_W });
      cv.getContext("2d")?.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(box);
    return () => ro.disconnect();
  }, []);

  const finish = useCallback((r: PlayResult) => {
    setResult(r);
    setPhase("done");
    setTally((t) => ({
      att: t.att + (r.kind === "sack" || r.kind === "run" ? 0 : 1),
      cmp: t.cmp + (r.kind === "pass" ? 1 : 0),
      yds: t.yds + (r.kind === "pass" ? r.yards : 0),
      car: t.car + (r.kind === "run" ? 1 : 0),
      ryd: t.ryd + (r.kind === "run" ? r.yards : 0),
      td: t.td + (r.td ? 1 : 0),
      int: t.int + (r.kind === "int" ? 1 : 0),
      sack: t.sack + (r.kind === "sack" ? 1 : 0),
    }));
  }, []);

  // The loop: fixed 60 steps a second for the play, one drawing per frame.
  useEffect(() => {
    let raf = 0;
    let prev = performance.now();
    let acc = 0;
    let reported: PlaySim | null = null;
    let shownRun: PlaySim | null = null;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.1, (now - prev) / 1000);
      prev = now;
      const sim = simRef.current;
      const cv = canvas.current;
      const c = cv?.getContext("2d");
      if (!sim || !c) return;
      const v = view.current;
      fx.current.clock += dt;
      acc += dt;
      while (acc >= DT) {
        acc -= DT;
        sim.step(DT);
      }
      for (const e of sim.events.splice(0)) {
        if (e === "sack" || e === "int" || e === "broken") fx.current.shake = 7;
        if (e === "catch") fx.current.shake = 2.5;
        if (e === "td") fx.current.shake = 5;
      }
      fx.current.shake *= 0.86;
      if (sim.result && reported !== sim) {
        reported = sim;
        finish(sim.result);
      } else if (!sim.result && sim.phase === "run" && shownRun !== sim) {
        // The ball's in a runner's hands: switch the bottom panel to the run controls.
        shownRun = sim;
        setPhase("run");
      }
      // Camera: the line before the throw, then the ball.
      const focus = sim.phase === "air" ? sim.ball.y - 6 : sim.phase === "run" || sim.phase === "done" ? sim.ball.y - 5 : 0;
      const maxCam = 110 - sim.o.los - (v.h * v.anchor) / v.s;
      const want = Math.max(0, Math.min(maxCam, focus));
      v.camY += (want - v.camY) * Math.min(1, dt * 5);
      const t = touch.current;
      drawFrame(c, v, sim, kit, {
        clock: fx.current.clock,
        shake: fx.current.shake,
        toGo: 10,
        hold: t?.kind === "throw" ? { id: t.id, t: (now - t.at) / 1000, lead: t.lead } : undefined,
        stick: t?.kind === "stick" ? { x0: t.x0, y0: t.y0, x1: t.x1, y1: t.y1 } : undefined,
      });
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [kit, finish]);

  // ---- one thumb
  const at = (e: RPointerEvent): [number, number] => {
    const r = e.currentTarget.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };
  const steerTo = (sim: PlaySim, px: number) => {
    const c = sim.ball.held ? sim.byId.get(sim.ball.held) : undefined;
    if (c) sim.steerRun((px - toScreen(view.current, c.x, c.y)[0]) / 50);
  };
  const onDown = (e: RPointerEvent) => {
    const sim = simRef.current;
    if (!sim) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const [px, py] = at(e);
    if (sim.phase === "pre") {
      sim.snap();
      setPhase(sim.runner ? "run" : "live");
      return;
    }
    if (sim.phase === "live") {
      const [wx, wy] = toWorld(view.current, px, py);
      let best: string | null = null;
      let bd = 4.2;
      for (const r of sim.targets) {
        const d = Math.hypot(r.x - wx, r.y - wy);
        if (d < bd) [best, bd] = [r.id, d];
      }
      touch.current = best ? { kind: "throw", id: best, at: performance.now(), x: px, y: py, lead: [0, 0] } : { kind: "stick", at: performance.now(), x0: px, y0: py, x1: px, y1: py };
    } else if (sim.phase === "run") {
      touch.current = { kind: "steer", at: performance.now(), x: px, y: py };
      steerTo(sim, px);
    }
  };
  const onMove = (e: RPointerEvent) => {
    const sim = simRef.current;
    const t = touch.current;
    if (!sim || !t) return;
    const [px, py] = at(e);
    if (t.kind === "throw") {
      const dx = px - t.x;
      const dy = py - t.y;
      t.lead = Math.hypot(dx, dy) > 14 ? [Math.max(-4, Math.min(4, (dx / view.current.s) * 0.6)), Math.max(-4, Math.min(4, (-dy / view.current.s) * 0.6))] : [0, 0];
    } else if (t.kind === "stick") {
      t.x1 = px;
      t.y1 = py;
      sim.moveQb((px - t.x0) / 40, -(py - t.y0) / 40);
    } else steerTo(sim, px);
  };
  const onUp = (e: RPointerEvent) => {
    const sim = simRef.current;
    const t = touch.current;
    touch.current = null;
    if (!sim || !t) return;
    if (t.kind === "throw") sim.throwTo(t.id, (performance.now() - t.at) / 1000, t.lead);
    else if (t.kind === "stick") {
      sim.moveQb(0, 0);
      // A quick flick straight down dumps it out of bounds.
      const [, py] = at(e);
      if (performance.now() - t.at < 280 && py - t.y0 > 55) sim.throwAway();
    } else {
      sim.steerRun(0);
      // Quick flicks: sideways = juke, up = lower the shoulder.
      const [px, py] = at(e);
      if (performance.now() - t.at < 260) {
        if (Math.abs(px - t.x) > 30 && Math.abs(px - t.x) > Math.abs(py - t.y)) sim.juke(px - t.x);
        else if (t.y - py > 38) sim.truck();
      }
    }
  };

  // iPhones: stop the long-press menu and text selection from taking a held finger away from the field.
  useEffect(() => {
    const cv = canvas.current;
    if (!cv) return;
    const stop = (ev: Event) => ev.preventDefault();
    cv.addEventListener("touchstart", stop, { passive: false });
    cv.addEventListener("contextmenu", stop);
    return () => {
      cv.removeEventListener("touchstart", stop);
      cv.removeEventListener("contextmenu", stop);
    };
  }, []);

  const again = () => setN((x) => x + 1);
  const nextPlay = () => {
    if (!result) return again();
    const to = result.td || result.kind === "int" ? START : Math.max(1, Math.min(95, los + result.yards));
    if (to === los) again();
    else setLos(to);
  };

  const who = result?.target ? simRef.current?.byId.get(result.target)?.p.n : undefined;
  const headline = !result
    ? ""
    : result.td
      ? "Touchdown"
      : result.kind === "pass" || result.kind === "run"
        ? `${result.yards > 0 ? "+" : ""}${result.yards} ${Math.abs(result.yards) === 1 ? "yard" : "yards"}`
        : result.kind === "inc"
          ? "Incomplete"
          : result.kind === "int"
            ? "Intercepted"
            : result.kind === "sack"
              ? `Sack, ${result.yards}`
              : "Thrown away";

  return (
    <div className="fixed inset-0 z-50 flex select-none flex-col bg-background" style={{ touchAction: "none" }}>
      <div className="flex items-center justify-between gap-2 border-b border-border px-3 pb-2 pt-[calc(0.5rem+var(--safe-top,0px))]">
        <div className="min-w-0">
          <div className="truncate text-sm font-semibold">Jump In · Practice</div>
          <div className="truncate text-[11px] text-muted-foreground">
            {me?.ab} offense vs{" "}
            <button type="button" className="font-semibold text-foreground underline" onClick={() => setFoe((f) => ((f + 1) % save.teams.length === save.team ? (f + 2) % save.teams.length : (f + 1) % save.teams.length))}>
              {them?.ab} defense
            </button>{" "}
            · ball on {spot(los)}
          </div>
        </div>
        <div className="shrink-0 text-right text-[11px] tabular-nums text-muted-foreground">
          <div className="font-semibold text-foreground">
            {tally.cmp}/{tally.att} · {tally.yds} yds
          </div>
          <div>
            {tally.car} run · {tally.ryd} yds · {tally.td} TD · {tally.int} INT
          </div>
        </div>
        <button type="button" onClick={onClose} aria-label="Close" className="shrink-0 rounded-full bg-surface-2 p-1.5">
          <X className="h-4 w-4" />
        </button>
      </div>

      <div ref={wrap} className="relative min-h-0 flex-1 overflow-hidden">
        <canvas ref={canvas} className="block" style={{ touchAction: "none", WebkitTouchCallout: "none", WebkitUserSelect: "none" }} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} />
        {phase === "pre" && (
          <div className="pointer-events-none absolute inset-x-0 top-3 flex flex-col items-center gap-1">
            <span className="rounded-full bg-background/85 px-3 py-1 text-xs font-semibold">Tap the field to snap</span>
            {look !== "any" && <span className="rounded-full bg-background/70 px-2 py-0.5 text-[11px] text-muted-foreground">{LOOK_NAME[shown]}</span>}
          </div>
        )}
        {phase === "done" && result && (
          <div className="pointer-events-none absolute inset-x-0 top-4 flex flex-col items-center gap-1">
            <span className={`rounded-xl px-4 py-1.5 font-display text-2xl ${result.td || ((result.kind === "pass" || result.kind === "run") && result.yards >= 10) ? "bg-primary text-primary-foreground" : result.kind === "int" || result.kind === "sack" ? "bg-destructive text-destructive-foreground" : "bg-background/90"}`}>{headline}</span>
            <span className="rounded-full bg-background/85 px-3 py-1 text-xs">
              {who ? `${lastName(who)} · ` : ""}
              {result.note}
              {result.kind === "pass" || result.kind === "inc" ? ` · ${result.air} air yards` : ""} · vs {LOOK_NAME[shown]}
            </span>
          </div>
        )}
      </div>

      <div className="border-t border-border bg-background px-3 pb-[calc(0.6rem+var(--safe-bottom,0px))] pt-2">
        {phase === "live" ? (
          <div className="flex h-[136px] flex-col justify-center gap-2">
            <p className="text-center text-xs text-muted-foreground">
              Tap a receiver to throw. <span className="font-semibold text-foreground">Keep your finger on him</span> for a touch pass, longer for a lob (a ring fills around him). Drag while holding to lead him. Drag on open grass to move.
            </p>
            <button type="button" onClick={() => simRef.current?.throwAway()} className="mx-auto h-10 rounded-xl border border-border bg-surface px-5 text-sm font-semibold">
              Throw it away
            </button>
          </div>
        ) : phase === "run" ? (
          <div className="flex h-[136px] flex-col justify-center gap-2">
            <p className="text-center text-xs text-muted-foreground">Hold left or right of the runner to steer. Flick sideways to juke, flick up to lower the shoulder, or use the buttons.</p>
            <div className="grid grid-cols-3 gap-2">
              <button type="button" onClick={() => simRef.current?.juke(-1)} className="flex h-12 items-center justify-center gap-1 rounded-xl border border-border bg-surface text-sm font-semibold">
                <ChevronLeft className="h-4 w-4" /> Juke
              </button>
              <button type="button" onClick={() => simRef.current?.truck()} className="h-12 rounded-xl border border-border bg-surface text-sm font-semibold">
                Truck
              </button>
              <button type="button" onClick={() => simRef.current?.juke(1)} className="flex h-12 items-center justify-center gap-1 rounded-xl border border-border bg-surface text-sm font-semibold">
                Juke <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        ) : phase === "done" ? (
          <div className="grid h-[136px] grid-cols-2 content-center gap-2">
            <button type="button" onClick={again} className="flex h-12 items-center justify-center gap-1.5 rounded-xl border border-border bg-surface text-sm font-semibold">
              <RotateCcw className="h-4 w-4" /> Run it back
            </button>
            <button type="button" onClick={nextPlay} className="h-12 rounded-xl bg-primary text-sm font-semibold text-primary-foreground">
              Next play
            </button>
            <button type="button" onClick={() => (setTally(ZERO), los === START ? again() : setLos(START))} className="col-span-2 text-center text-[11px] text-muted-foreground underline">
              Reset to the {START} and clear the stat line
            </button>
          </div>
        ) : (
          <div className="flex h-[136px] flex-col justify-center gap-1.5">
            <div className="flex items-center gap-1.5">
              <div className="flex shrink-0 gap-0.5 rounded-xl border border-border bg-surface p-0.5">
                {GROUPS.map((g) => (
                  <button key={g.k} type="button" onClick={() => setPlay(g.plays[0] as Play)} className={`h-9 rounded-lg px-2.5 text-xs font-semibold ${play.kind === g.k ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>
                    {g.label}
                  </button>
                ))}
              </div>
              <div className="flex min-w-0 flex-1 gap-1.5 overflow-x-auto" data-no-pull>
                {(GROUPS.find((g) => g.k === play.kind)?.plays ?? PASS_PLAYS).map((p) => (
                  <button key={p.id} type="button" onClick={() => setPlay(p)} className={`h-10 shrink-0 rounded-xl px-3 text-sm font-semibold ${play.id === p.id ? "bg-secondary text-secondary-foreground ring-1 ring-primary" : "border border-border bg-surface"}`}>
                    {p.name}
                  </button>
                ))}
              </div>
            </div>
            <p className="line-clamp-2 min-h-8 text-[11px] leading-4 text-muted-foreground">
              {play.note} {play.kind === "run" ? "Yellow line = the run." : "Yellow route = first read."} Bars = blockers.
            </p>
            <div className="flex gap-1.5 overflow-x-auto" data-no-pull>
              {(["any", ...DEF_LOOKS] as const).map((k) => (
                <button key={k} type="button" onClick={() => setLook(k)} className={`h-8 shrink-0 rounded-lg px-2.5 text-xs font-semibold ${look === k ? "bg-secondary text-secondary-foreground ring-1 ring-primary" : "border border-border bg-surface text-muted-foreground"}`}>
                  {k === "any" ? "Defense: surprise me" : LOOK_NAME[k]}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
