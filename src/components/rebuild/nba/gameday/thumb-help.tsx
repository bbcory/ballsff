/**
 * Arcade basketball: everything on the screen that explains the right thumb. The quiet ring at the feet of the man a tap goes to (the loud one is yours: court3d.ts), one lesson
 * with a moving thumb, the name of the move he just made, and the same swipes as one small picture. What to say when: teach.ts.
 */
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import type { Ent, HoopSim, MoveKind } from "@/lib/rebuild/nba/play/sim";
import { CALLED, glassTime, learn, LEFT, LESSON, lessonFor, readLearned, STAYS, TEACH, type Learned, type Lesson, goldSteal, sayOf } from "./teach";
import { first } from "@/lib/rebuild/first-play";
import type { Role } from "./thumb";

interface Floor {
  project(x: number, y: number, z: number): [number, number] | null;
}
export interface ThumbHelpHandle {
  frame(s: HoopSim, me: Ent, role: Role, floor: Floor | null, now: number, /** Somebody's very first game: the others are waiting for him. */ waits?: boolean): void;
  skip(): void;
  /** He did it. */
  did(k: Lesson): void;
  /** A move of his came off: its name, by him. */
  named(kind: MoveKind): void;
  /** Something else about him, in the same place. */
  note(text: string): void;
}

export const ThumbHelp = forwardRef<ThumbHelpHandle, { /** The little lessons and names (the ring is always there). */ teach: boolean }>(function ThumbHelp({ teach }, ref) {
  const ring = useRef<HTMLDivElement>(null);
  const word = useRef<HTMLDivElement>(null);
  const spot = useRef<HTMLDivElement>(null);
  const [now, setNow] = useState<Lesson | null>(null);
  const [park, setPark] = useState(false);
  const [name, setName] = useState<{ id: number; text: string } | null>(null);
  const st = useRef<{ l: Learned | null; on: Lesson | null; until: number; rest: number; look: number; who: number; since: number; n: number; trip: string }>({ l: null, on: null, until: 0, rest: 0, look: 0, who: -1, since: 0, n: -1, trip: "" });
  // (Taken away, not only faded: with motion turned down there is no fade.)
  useEffect(() => {
    if (!name) return;
    const t = setTimeout(() => setName(null), name.text === "Heavy legs" ? 1800 : 1000);
    return () => clearTimeout(t);
  }, [name]);
  const stop = (t: number, rest = TEACH.restMs) => {
    st.current.on = null;
    st.current.rest = t + rest;
    setNow(null);
  };
  useImperativeHandle(ref, () => ({
    did(k) {
      const q = st.current;
      // (Walking and shooting are done all the time: written down once.)
      if (STAYS.includes(k) && ((q.l ??= readLearned())[k] ?? 0) > 0) return;
      learn(k);
      q.l = readLearned();
      // (From walking to shooting there is no waiting: he stands there with the ball.)
      if (q.on === k) (stop(performance.now(), STAYS.includes(k) ? 600 : 2500), STAYS.includes(k) && (q.trip = ""));
    },
    skip() {
      // (His very first game, "Skip": he says he knows the stick and SHOOT.)
      learn("walk");
      learn("shoot");
      st.current.l = readLearned();
      stop(performance.now(), 1000);
    },
    named(kind) {
      if (!teach || learn(`named_${kind}`) > TEACH.names) return;
      setName({ id: performance.now(), text: CALLED[kind] });
    },
    note(text) {
      setName({ id: performance.now(), text });
    },
    frame(s, me, role, floor, t, waits) {
      const q = st.current;
      // Who gets it: looked at ten times a second, and he keeps the ring for a moment so that it doesn't jump about.
      const b = s.ball;
      // (Off the glass to himself comes from nobody: no ring on the man with the name.)
      const flying = b.state === "pass" && (s.ents[b.to]?.from ?? -1) >= 0 && s.ents[b.to]?.side === 0 && me.side === 0;
      if (flying) (q.who = b.to), (q.since = t);
      else if (t - q.look > 100) {
        q.look = t;
        const has = role === "ball" && b.state === "held" && b.holder === me.i && s.phase === "live";
        const to = has ? (s.passTarget(me)?.i ?? -1) : -1;
        if (!has || q.who < 0 || (to !== q.who && t - q.since > 280)) (q.who = to), (q.since = t);
        // (Not behind a card, a pause or the loading screen: the game has to be moving.)
        // (His very first game, while the others wait for his thumb: the game stands still and the lesson is up all the same.)
        const going = waits || (q.n >= 0 && s.n > q.n);
        q.n = s.n;
        // (A pause in the middle of it: what has to be said once is said again when it goes on.)
        if (teach && !going && q.on) {
          const again = STAYS.includes(q.on) || q.on === "guard" || q.on === "take" || q.on === "wall";
          stop(t, again ? 300 : 1000);
          if (again) q.trip = "";
        }
        if (teach && going) {
          q.l ??= readLearned();
          // (One new line a possession, whatever came of it; and it goes when the ball does.)
          const trip = `${s.trips} ${s.offTeam}`;
          const stays = !!q.on && STAYS.includes(q.on);
          // (Said once means read once: it counts from when it has stood there long enough.)
          if (q.on === "guard" && !q.l["guard"] && t > q.until - TEACH.showMs + 1200) (learn("guard"), (q.l = readLearned()));
          if (q.on === "wall" && !q.l["wall"] && t > q.until - TEACH.showMs + 2500) (learn("wall"), (q.l = readLearned()));
          // (And this one from when it has been gold while he had it before his eyes.)
          if (q.on === "take" && !q.l["take"] && t > q.until - TEACH.showMs + 900 && goldSteal(s, me)) (learn("take"), (q.l = readLearned()));
          // (Staying in front of him doesn't use up the turn: what to do there comes right after it.)
          if (q.on === "guard" && t > q.until - TEACH.showMs + 2200) (stop(t, 0), (q.trip = ""));
          else if (q.on && !stays && (t > q.until || trip !== q.trip || b.state !== "held")) stop(t);
          // (SHOOT is only his while he has the ball; it is said again the next time. While he holds it stays: the bar is only there then.)
          else if (q.on === "shoot" && b.state === "held" && !(b.holder === me.i && me.act !== "idle") && lessonFor(s, me, role, q.l, null, first.on) !== "shoot") (stop(t, 300), (q.trip = ""));
          // (Off the glass is there for a second and seldom: it doesn't wait its turn.)
          const glass = !q.on && role === "ball" && glassTime(s, me, q.l);
          if (!q.on && (glass || (t > q.rest && trip !== q.trip))) {
            const k = glass ? "glass" : lessonFor(s, me, role, q.l, s.ents[q.who] ?? null, first.on);
            if (k) {
              q.on = k;
              q.trip = trip;
              q.until = t + TEACH.showMs;
              q.l[`saw_${k}`] = learn(`saw_${k}`);
              setNow(k);
              setPark(!!s.park);
            }
          } else if (q.on && !stays && (role === "def") !== ["stay", "steal", "block", "guard", "take", "wall"].includes(q.on)) stop(t, 1500);
        }
      }
      const m = q.who >= 0 ? s.ents[q.who] : null;
      const p = m && floor ? floor.project(m.x, m.y, 0.1) : null;
      if (ring.current) {
        ring.current.style.opacity = p ? "1" : "0";
        ring.current.dataset["in"] = flying ? "1" : "";
        if (p) ring.current.style.transform = `translate(${p[0].toFixed(1)}px, ${p[1].toFixed(1)}px) translate(-50%, -50%)`;
      }
      // The pass lesson is drawn on the man himself.
      if (spot.current) {
        const c = q.on === "pass" && m && floor ? floor.project(m.x, m.y, 3.4) : null;
        spot.current.style.opacity = c ? "1" : "0";
        if (c) spot.current.style.transform = `translate(${c[0].toFixed(1)}px, ${c[1].toFixed(1)}px)`;
      }
      if (word.current) {
        const h = floor?.project(me.x, me.y, me.pl.ht / 24);
        word.current.style.transform = h ? `translate(${(h[0] + 26).toFixed(1)}px, ${h[1].toFixed(1)}px) translate(0, -50%)` : "translate(-999px, -999px)";
      }
    },
  }));
  return (
    <>
      <div ref={ring} data-who="" className="nbp-who pointer-events-none absolute left-0 top-0 opacity-0" aria-hidden />
      <div ref={word} className="pointer-events-none absolute left-0 top-0 whitespace-nowrap">
        {name && <span key={name.id} style={name.text === "Heavy legs" ? { animationDuration: "1.8s" } : undefined} className="nbp-named rounded-lg bg-background/85 px-3 py-1 font-display text-[28px] font-bold uppercase leading-none text-foreground shadow-lg">{name.text}{name.text === "Heavy legs" && <span className="block text-center font-sans text-[11px] normal-case leading-tight">shots come up short</span>}</span>}
      </div>
      <div ref={spot} className="pointer-events-none absolute left-0 top-0 opacity-0" aria-hidden>
        <span className="nbp-thumb" data-go="tap" />
      </div>
      {now && (
        <div key={now} data-lesson={now} className={`nbp-lesson pointer-events-none absolute flex ${now === "wall" ? "w-[150px]" : "w-[104px]"} flex-col items-center justify-end gap-0.5`} style={LEFT.includes(now) ? { left: "calc(var(--side-l, 0px) + 56px)" } : { right: "calc(var(--side-r, 0px) + 12px)" }}>
          {/* (Not with STEAL either: the drawn thumb has a gold rim, and it was taken for the gold he is to wait for.) */}
          {now !== "pass" && now !== "take" && now !== "wall" && (
            <span className="relative block h-[52px] w-14" aria-hidden>
              <span className="nbp-thumb left-1/2 top-1/2" data-go={LESSON[now].go} />
            </span>
          )}
          <span className="rounded-lg bg-background/75 px-2 py-1.5 text-center text-[14px] font-bold leading-[1.15]">{sayOf(now, park)}</span>
        </div>
      )}
    </>
  );
});

/** The swipes as one picture: a phone on its side, the left thumb on the stick, the right one with its three ways and a tap. */
export function SwipePicture() {
  const t = "fill-foreground text-[8px] font-bold";
  return (
    <svg viewBox="0 0 280 126" className="mt-1 w-full border border-border bg-surface-2" role="img" aria-label="Left thumb moves him. Right thumb with the ball: up attacks, sideways is a crossover, down is a step back, tap a man to pass.">
      <path d="M128 8V118" className="stroke-border" strokeWidth="1.5" strokeDasharray="4 4" />
      <circle cx="58" cy="66" r="25" className="fill-none stroke-foreground/50" strokeWidth="2" />
      <circle cx="66" cy="57" r="10" className="fill-foreground" />
      <text x="58" y="110" textAnchor="middle" className={t}>Move</text>
      <g className="fill-none stroke-primary" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
        <path d="M190 48V26M184 32l6-6 6 6" />
        <path d="M190 78v22M184 94l6 6 6-6" />
        <path d="M175 63h-20M161 57l-6 6 6 6" />
        <path d="M205 63h20M219 57l6 6-6 6" />
      </g>
      <circle cx="190" cy="63" r="10" className="fill-foreground" />
      <text x="190" y="18" textAnchor="middle" className={t}>Attack</text>
      <text x="190" y="115" textAnchor="middle" className={t}>Step back</text>
      <text x="153" y="82" textAnchor="middle" className={t}>Crossover</text>
      <ellipse cx="252" cy="44" rx="13" ry="5" className="fill-none stroke-primary" strokeWidth="2" />
      <path d="M252 42V28" className="stroke-foreground" strokeWidth="5" strokeLinecap="round" />
      <circle cx="252" cy="20" r="4.5" className="fill-foreground" />
      <text x="252" y="60" textAnchor="middle" className={t}>Tap: pass</text>
    </svg>
  );
}
