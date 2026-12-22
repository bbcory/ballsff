/**
 * Rebuild NBA · Gameday — the practice court. One shooter, one ball, no save. This is step 1 of playable
 * basketball: move with the left thumb, hold SHOOT and let go as the ring closes.
 *
 * The screen only passes thumbs to the game (lib/rebuild/nba/play/sim.ts) and draws what it says. Nothing here
 * decides a make or a miss.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Pause, RefreshCw } from "lucide-react";
import { freshSeed } from "@/lib/games/rng";
import { haptic } from "@/lib/haptics";
import { spotName } from "@/lib/rebuild/nba/play/court";
import { HoopSim, toPlayer, type Ev, type Grade, type PPlayer } from "@/lib/rebuild/nba/play/sim";
import { loadNbaPack } from "@/lib/rebuild/nba/store";
import type { NbaPack } from "@/lib/rebuild/nba/pack";
import { GameScreen, isPaused, localDelta, localXY, usePause } from "../../gameday/sideways";
import type { Court3D, CourtKit } from "./court3d";

const STEP = 1 / 60;
const GRADE_WORD: Record<Grade, string> = { perfect: "PERFECT", good: "GOOD", ok: "", early: "EARLY", late: "LATE" };
const GRADE_CLASS: Record<Grade, string> = { perfect: "text-success", good: "text-success", ok: "text-foreground", early: "text-warning", late: "text-destructive" };

interface Shooter {
  pl: PPlayer;
  kit: CourtKit;
  /** Why he is on the list. */
  tag: string;
}

/** A handful of different kinds of shooter from today's league, picked by rating and size (never by name). */
function shootersFrom(pack: NbaPack): Shooter[] {
  const on = pack.players.filter((p) => p.t >= 0 && p.r !== "tw" && p.mpg >= 20 && p.s.gp >= 15 && p.exp >= 1);
  const out: Shooter[] = [];
  const add = (tag: string, score: (p: (typeof on)[number]) => number) => {
    const best = [...on].filter((p) => !out.some((s) => s.pl.id === p.id)).sort((a, b) => score(b) - score(a))[0];
    const team = best && pack.teams[best.t];
    if (best && team) out.push({ pl: toPlayer(best), kit: { c: team.c, c2: team.c2, ab: team.ab, city: team.city, name: team.n }, tag });
  };
  add("Best three-point shooter", (p) => p.a.tp * 2 + p.td.t3 * 0.2);
  add("Mid-range scorer", (p) => p.a.mid * 2 + p.a.hnd * 0.3);
  add("Slasher", (p) => p.a.ins + p.a.ath + (p.ht <= 79 ? 12 : 0));
  add("Big man at the rim", (p) => p.a.ins + p.a.ath * 0.6 + (p.ht - 78) * 6);
  add("Best all-around", (p) => p.ovr * 3);
  add("Streaky shooter", (p) => -Math.abs(p.a.tp - 68) * 3 + p.mpg);
  return out;
}

interface Call {
  id: number;
  grade: Grade;
  made: boolean | null;
  line: string;
}

export function NbaPractice({ onClose }: { onClose: () => void }) {
  const [pack, setPack] = useState<NbaPack | null>(null);
  const [failed, setFailed] = useState(false);
  const [pick, setPick] = useState(0);
  const [call, setCall] = useState<Call | null>(null);
  const [tally, setTally] = useState({ fga: 0, fgm: 0, tpa: 0, tpm: 0, run: 0 });
  const [read, setRead] = useState("");
  const [tip, setTip] = useState(true);
  const [no3d, setNo3d] = useState(false);

  useEffect(() => {
    let live = true;
    loadNbaPack().then(
      (p) => live && setPack(p),
      () => live && setFailed(true),
    );
    return () => void (live = false);
  }, []);

  const shooters = useMemo(() => (pack ? shootersFrom(pack) : []), [pack]);
  const who = shooters[pick % Math.max(1, shooters.length)];

  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const tag = useRef<HTMLDivElement>(null);
  const knob = useRef<HTMLDivElement>(null);
  const base = useRef<HTMLDivElement>(null);
  const sim = useRef<HoopSim | null>(null);
  const court = useRef<Court3D | null>(null);
  const seen = useRef(0);
  const keys = useRef(new Set<string>());
  const stickId = useRef<number | null>(null);
  const stickAt = useRef<[number, number]>([0, 0]);

  // A new shootaround whenever the shooter changes.
  useEffect(() => {
    if (!who) return;
    sim.current = new HoopSim({ seed: freshSeed(), off: [who.pl], feed: true, spots: [[25, 24]] });
    seen.current = 0;
    setTally({ fga: 0, fgm: 0, tpa: 0, tpm: 0, run: 0 });
    setCall(null);
  }, [who]);

  // The 3D floor (three.js stays out of the main bundle).
  useEffect(() => {
    if (!who || !canvas.current) return;
    let dead = false;
    let made: Court3D | null = null;
    import("./court3d").then((m) => {
      if (dead || !canvas.current) return;
      if (!m.canCourt()) return setNo3d(true);
      try {
        made = new m.Court3D(canvas.current, who.kit);
        court.current = made;
      } catch {
        setNo3d(true);
      }
    });
    return () => {
      dead = true;
      made?.dispose();
      if (court.current === made) court.current = null;
    };
  }, [who]);

  const onEvents = useCallback((s: HoopSim, evs: Ev[]) => {
    for (const ev of evs) {
      if (ev.k === "release") {
        const e = s.ents[ev.e]!;
        haptic(ev.grade === "perfect" ? "medium" : "light");
        setTip(false);
        setCall({ id: ev.n, grade: ev.grade, made: null, line: `${spotName(e.x, e.y)} · ${Math.round(ev.chance * 100)}% look` });
      } else if (ev.k === "make" || ev.k === "miss") {
        const made = ev.k === "make";
        if (made) haptic("success");
        const st = s.ents[ev.e]!.st;
        setTally((t) => ({ fga: st.fga, fgm: st.fgm, tpa: st.tpa, tpm: st.tpm, run: made ? t.run + 1 : 0 }));
        setCall((c) => (c ? { ...c, made } : c));
      }
    }
  }, []);

  // The loop: fixed game steps, one drawn frame.
  useEffect(() => {
    if (!who) return;
    let raf = 0;
    let last = performance.now();
    let acc = 0;
    let readAt = 0;
    const kits: [CourtKit, CourtKit] = [who.kit, who.kit];
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const s = sim.current;
      const box = root.current;
      if (!s || !box) return;
      const c = court.current;
      const w = box.clientWidth;
      const h = box.clientHeight;
      if (c && canvas.current && (canvas.current.dataset["w"] !== String(w) || canvas.current.dataset["h"] !== String(h))) {
        canvas.current.dataset["w"] = String(w);
        canvas.current.dataset["h"] = String(h);
        c.resize(w, h);
      }
      if (!isPaused()) {
        // Keyboard, for a desk.
        if (stickId.current === null && keys.current.size) {
          const k = keys.current;
          s.stick(0, (k.has("d") || k.has("arrowright") ? 1 : 0) - (k.has("a") || k.has("arrowleft") ? 1 : 0), (k.has("s") || k.has("arrowdown") ? 1 : 0) - (k.has("w") || k.has("arrowup") ? 1 : 0));
        }
        acc += dt;
        let n = 0;
        while (acc >= STEP && n++ < 6) {
          s.step();
          acc -= STEP;
        }
        if (acc > STEP) acc = 0;
      }
      if (s.events.length > seen.current) {
        const fresh = s.events.slice(seen.current);
        seen.current = s.events.length;
        c?.events(s, fresh);
        onEvents(s, fresh);
      }
      c?.frame(s, kits, dt, 0);
      const me = s.ents[0]!;
      if (c && tag.current) {
        const p = c.headOf(me);
        tag.current.style.transform = p ? `translate(${Math.round(p[0])}px, ${Math.round(p[1])}px) translate(-50%, -100%)` : "translate(-999px,-999px)";
      }
      if (now - readAt > 160) {
        readAt = now;
        const r = s.peek(me);
        setRead(`${spotName(me.x, me.y)} · ${Math.round(r.base * 100)}%`);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [who, onEvents]);

  // Desk keys: WASD or arrows to move, space to shoot.
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === " " && !e.repeat) sim.current?.shootDown(0);
      else keys.current.add(k);
    };
    const up = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === " ") sim.current?.shootUp(0);
      else {
        keys.current.delete(k);
        if (!keys.current.size) sim.current?.stick(0, 0, 0);
      }
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, []);

  // Left thumb: the stick appears where the thumb lands.
  const R = 52;
  const stickDown = (e: React.PointerEvent) => {
    if (stickId.current !== null || !root.current) return;
    const [x, y] = localXY(e.clientX, e.clientY, root.current.getBoundingClientRect());
    stickId.current = e.pointerId;
    stickAt.current = [e.clientX, e.clientY];
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    if (base.current) {
      base.current.style.opacity = "1";
      base.current.style.transform = `translate(${x - R}px, ${y - R}px)`;
    }
    if (knob.current) knob.current.style.transform = "translate(0px, 0px)";
  };
  const stickMove = (e: React.PointerEvent) => {
    if (stickId.current !== e.pointerId) return;
    const [dx, dy] = localDelta(e.clientX - stickAt.current[0], e.clientY - stickAt.current[1]);
    const m = Math.hypot(dx, dy);
    const k = m > R ? R / m : 1;
    if (knob.current) knob.current.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
    // A small dead zone so a resting thumb doesn't creep.
    const v = m < 7 ? 0 : Math.min(1, (m - 7) / (R - 7));
    sim.current?.stick(0, m ? (dx / m) * v : 0, m ? (dy / m) * v : 0);
  };
  const stickUp = (e: React.PointerEvent) => {
    if (stickId.current !== e.pointerId) return;
    stickId.current = null;
    sim.current?.stick(0, 0, 0);
    if (base.current) base.current.style.opacity = "0";
  };

  const pause = usePause(onClose);
  const pct = (m: number, a: number) => (a ? `${Math.round((m / a) * 100)}%` : "–");

  return (
    <GameScreen className="select-none overflow-hidden bg-background text-foreground" style={{ touchAction: "none" }}>
      <div ref={root} className="absolute inset-0" style={{ touchAction: "none", WebkitUserSelect: "none", WebkitTouchCallout: "none" }}>
        <canvas ref={canvas} className="absolute inset-0 h-full w-full" />

        {(!who || no3d) && (
          <div className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-muted-foreground">
            {failed ? "Couldn't load the league. Check your connection and try again." : no3d ? "This phone's browser can't draw the 3D court." : "Loading the court…"}
          </div>
        )}

        {/* Left half: the stick. */}
        <div className="absolute inset-y-0 left-0 w-1/2" onPointerDown={stickDown} onPointerMove={stickMove} onPointerUp={stickUp} onPointerCancel={stickUp} />
        <div ref={base} className="pointer-events-none absolute left-0 top-0 rounded-full border border-foreground/40 bg-background/25 opacity-0 transition-opacity" style={{ width: R * 2, height: R * 2 }}>
          <div ref={knob} className="absolute left-1/2 top-1/2 -ml-6 -mt-6 h-12 w-12 rounded-full bg-foreground/80" />
        </div>

        {/* Over the shooter: his name, and the call on his last release. */}
        {who && (
          <div ref={tag} className="pointer-events-none absolute left-0 top-0 flex flex-col items-center gap-0.5 whitespace-nowrap">
            {call && GRADE_WORD[call.grade] && (
              <div key={call.id} className={`nbp-pop font-display text-3xl leading-none drop-shadow ${GRADE_CLASS[call.grade]}`}>
                {GRADE_WORD[call.grade]}
              </div>
            )}
            <div className="rounded bg-background/70 px-1.5 py-0.5 text-[10px] font-semibold leading-none">{who.pl.n.split(" ").slice(1).join(" ") || who.pl.n}</div>
          </div>
        )}

        {/* Top row. */}
        <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-2" style={{ paddingLeft: "calc(var(--side-l, 0px) + 8px)", paddingRight: "calc(var(--side-r, 0px) + 8px)" }}>
          <button type="button" onClick={pause} aria-label="Pause" className="pointer-events-auto flex h-10 w-10 items-center justify-center rounded-full border border-border bg-background/75 backdrop-blur">
            <Pause className="h-4 w-4" />
          </button>
          {who && (
            <div className="rounded-xl border border-border bg-background/75 px-3 py-1.5 text-center backdrop-blur">
              <div className="text-[13px] font-bold leading-tight">
                {who.pl.n} <span className="font-semibold text-muted-foreground">· {who.pl.p}</span>
              </div>
              <div className="text-[10px] leading-tight text-muted-foreground">
                {who.tag} · Three {who.pl.a.tp} · Mid {who.pl.a.mid} · Rim {who.pl.a.ins}
              </div>
            </div>
          )}
          <div className="flex items-start gap-2">
            <div className="rounded-xl border border-border bg-background/75 px-3 py-1.5 text-right backdrop-blur">
              <div className="font-display text-xl leading-none">
                {tally.fgm}/{tally.fga} <span className="text-[11px] text-muted-foreground">{pct(tally.fgm, tally.fga)}</span>
              </div>
              <div className="text-[10px] leading-tight text-muted-foreground">
                Threes {tally.tpm}/{tally.tpa}
                {tally.run >= 3 ? ` · ${tally.run} in a row` : ""}
              </div>
            </div>
            <button type="button" onClick={() => setPick((p) => p + 1)} aria-label="Next shooter" className="pointer-events-auto flex h-10 items-center gap-1.5 rounded-full border border-border bg-background/75 px-3 text-[11px] font-semibold backdrop-blur">
              <RefreshCw className="h-3.5 w-3.5" /> Next shooter
            </button>
          </div>
        </div>

        {/* What the last shot was worth, and how it ended. */}
        {call && (
          <div className="pointer-events-none absolute bottom-5 text-left" style={{ left: "calc(var(--side-l, 0px) + 14px)" }}>
            <span className="inline-block rounded bg-background/70 px-2 py-1 text-[11px] font-semibold">
              {call.line}
              {call.made !== null && <span className={call.made ? "text-success" : "text-muted-foreground"}> · {call.made ? "Made it" : "Missed"}</span>}
            </span>
          </div>
        )}

        {tip && who && !no3d && (
          <div className="pointer-events-none absolute inset-x-0 bottom-3 text-center">
            <span className="inline-block rounded-lg bg-background/80 px-3 py-1.5 text-xs font-semibold">Left thumb moves. Hold SHOOT, let go when the ring closes on the circle.</span>
          </div>
        )}

        {/* Right thumb: SHOOT. */}
        <div className="absolute bottom-5 flex flex-col items-center gap-1.5" style={{ right: "calc(var(--side-r, 0px) + 26px)" }}>
          <div className="rounded bg-background/70 px-2 py-0.5 text-[11px] font-semibold">{read}</div>
          <button
            type="button"
            aria-label="Shoot"
            onPointerDown={(e) => {
              (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
              sim.current?.shootDown(0);
            }}
            onPointerUp={() => sim.current?.shootUp(0)}
            onPointerCancel={() => sim.current?.shootUp(0)}
            onContextMenu={(e) => e.preventDefault()}
            className="h-[92px] w-[92px] rounded-full border-2 border-foreground/70 bg-background/55 text-sm font-extrabold tracking-wide backdrop-blur active:bg-foreground active:text-background"
            style={{ touchAction: "none" }}
          >
            SHOOT
          </button>
        </div>
      </div>
    </GameScreen>
  );
}
