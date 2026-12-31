/**
 * The start of a game, one scene for all of them (GAME-START.md): the two teams come in from both ends, turn with the phone, stay while the game loads and
 * slide apart into it. It stands on the page body over everything else and moves by transform and opacity alone, so the building under it can't make it stutter.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { startLoad, watchStart } from "@/lib/rebuild/start-load";
import { readableOn } from "../kit";
import { objectSrc, TeamObject } from "../app/stage";
import { nextTip, type TipKind } from "../gameday/loading-tip";
import { askTilt, noTilt, onTurn, tiltOpen, turnedStyle, turnTo, way as wayNow, wayOf, type Way } from "../gameday/turn";
import { findTeam, flight } from "./fly";
import { BIG, CAP, FOOT, LEARN, sawStart, sizeOf, spotOf, startsSeen, T, WAIT, wideOf, type Spot } from "./plan";
import "./start.css";

export interface StartSide {
  /** Left out: only the name, big (a practice, a drill). */
  ab?: string | undefined;
  /** Its colors. */
  c: string;
  c2: string;
  name: string;
  line?: string | undefined;
  /** It has no helmet or ball of its own (a school): its letters instead. */
  plain?: boolean | undefined;
}
export interface StartInfo {
  sport: "nfl" | "nba";
  /** The upper one: sideways the left one, as on the scoreboard. */
  a: StartSide;
  b: StartSide;
  /** What it is: "Full game", "Week 5". */
  head?: string | undefined;
  /** What is at stake: one line. */
  line?: string | undefined;
  /** Something of use in this very game, while it loads (loading-tip.tsx). */
  tips?: readonly TipKind[] | undefined;
  /** Somebody waits at the other end (online): nothing is held back once it is loaded. */
  live?: boolean | undefined;
  /** A game that is played upright: nothing turns. */
  upright?: boolean | undefined;
}
/** How the phone lies as the scene comes and as it goes: [false, true] starts a game, [true, false] goes back, [true, true] goes on to the next one. */
export type Lies = readonly [boolean, boolean];

/** Two teams in nearly one color (two black ones) would be one dark screen: the upper one shows its other color. */
export function apart(info: StartInfo): StartInfo {
  const far = (x: string, y: string) => {
    const n = (h: string) => (/^#[0-9a-f]{6}$/i.test(h) ? [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) : null), [p, q] = [n(x), n(y)];
    return !p || !q ? 999 : Math.hypot(p[0]! - q[0]!, p[1]! - q[1]!, p[2]! - q[2]!);
  };
  const { a, b } = info;
  return far(a.c, b.c) < 70 && far(a.c2, b.c) > far(a.c, b.c) ? { ...info, a: { ...a, c: a.c2, c2: a.c } } : info;
}
const still = () => typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
const at = (s: Spot, grow = 1) => `translate(${s.x}px, ${s.y}px) translate(-50%, -50%) rotate(${s.turn}deg) scale(${grow})`;

export function StartScene({ info, lies = [false, true], back = false, onShown, onOver }: { info: StartInfo; lies?: Lies; /** The way back to the menus: nothing to read, nothing to wait for. */ back?: boolean; /** It covers the screen: whatever is slow may begin. */ onShown: () => void; onOver: () => void }) {
  info = useMemo(() => apart(info), [info]);
  const size = () => ({ w: window.innerWidth, h: window.innerHeight });
  const [room, setRoom] = useState(size);
  const wide = wideOf(room), s = sizeOf(room), [from0, to0] = lies, turns = !wide && from0 !== to0;
  const known = useRef(startsSeen() >= LEARN);
  const [part, setPart] = useState<"in" | "turn" | "side">("in");
  const [way, setWay] = useState<Way>(wayNow);
  const [load, setLoad] = useState(startLoad);
  /** The line starts empty, however far it has come meanwhile, and only ever shows what is really loaded. */
  const [bar, setBar] = useState(0);
  useEffect(() => {
    if (part !== "side") return;
    const r = requestAnimationFrame(() => setBar(load.progress));
    return () => cancelAnimationFrame(r);
  }, [part, load.progress]);
  /** The two as the page has them, if it has: they fly in from there, and back to there. */
  const [here] = useState(() => (from0 && !back ? [null, null] : [info.a, info.b].map((t) => (t.plain ? null : findTeam(info.sport, t.ab)))));
  const flies = useRef<(HTMLSpanElement | null)[]>([]);
  const bigs = useRef<(HTMLSpanElement | null)[]>([]);
  const hidden = useRef<HTMLElement[]>([]);
  const hide = (el: HTMLElement) => ((el.style.visibility = "hidden"), hidden.current.push(el));
  useEffect(() => () => hidden.current.forEach((el) => (el.style.visibility = "")), []);
  /** It flies: its name and line come or go meanwhile. */
  const fly = (i: number, f: NonNullable<(typeof here)[number]>, home: boolean): Animation[] => {
    const el = flies.current[i]!, was = el.children[1], round = !!was, way = flight(f, el.getBoundingClientRect(), wideOf(size()) ? BIG : 1, round), all: Animation[] = [];
    const o = { duration: home ? T.open * 0.84 : T.in, fill: "both" } as const, direction = home ? ("reverse" as const) : ("normal" as const);
    all.push(el.animate(way, { ...o, direction, easing: "cubic-bezier(.3,.1,.25,1)" }));
    if (was) {
      const half = [{ opacity: 1 }, { opacity: 1, offset: 0.4999 }, { opacity: 0, offset: 0.5 }, { opacity: 0 }], other = half.map((k) => ({ ...k, opacity: 1 - k.opacity }));
      all.push(was.animate(half, { ...o, direction, easing: "cubic-bezier(.3,.1,.25,1)" }), el.children[0]!.animate(other, { ...o, direction, easing: "cubic-bezier(.3,.1,.25,1)" }));
    }
    for (const w of teams.current[i]!.querySelectorAll(".gs-name, .gs-line")) all.push(w.animate(home ? [{ opacity: 1 }, { opacity: 0 }] : [{ opacity: 0 }, { opacity: 0, offset: 0.4 }, { opacity: 1 }], { duration: home ? 140 : T.in, fill: "both" }));
    return all;
  };
  const [tip] = useState(() => (back || !info.tips?.length ? "" : nextTip(info.tips)));
  const halves = useRef<(HTMLDivElement | null)[]>([]);
  const teams = useRef<(HTMLDivElement | null)[]>([]);
  const ask = useRef<HTMLDivElement>(null);
  const vs = useRef<HTMLDivElement>(null);
  const flat = useRef<HTMLDivElement>(null);
  const now = useRef({ part: "in" as "in" | "turning" | "turn" | "side" | "gone", since: 0, tapped: false, waited: false });
  /** Everything was there before it lay, and he knows how it goes: nothing to say, it opens at once. */
  const straight = useRef(false);
  if (part === "side" && now.current.part === "side" && !now.current.waited && load.ready && known.current) straight.current = true;
  const calm = useRef(still());
  /** iPhone would have to ask before it says how it is held: our own card first. null: not known yet. */
  const [open_, setOpen] = useState<boolean | null>(back || from0 === to0 ? false : null);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => void (open_ === false || tiltOpen().then(setOpen)), []);

  useEffect(() => {
    const on = () => setRoom(size());
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  useEffect(() => watchStart(setLoad), []);
  useEffect(() => onTurn(() => now.current.part !== "side" || setWay(wayNow())), []);

  // A: in from both ends.
  useLayoutEffect(() => {
    const far = wide ? ["translateX(-103%)", "translateX(103%)"] : ["translateY(-103%)", "translateY(103%)"];
    const all: Animation[] = [];
    for (const i of [0, 1]) {
      const half = halves.current[i]!, team = teams.current[i]!, put = spotOf(room, i === 0, from0, way);
      if (calm.current) all.push(half.animate([{ opacity: 0 }, { opacity: 1 }], { duration: T.fade, fill: "both" }), team.animate([{ opacity: 0 }, { opacity: 1 }], { duration: T.fade, fill: "both" }));
      else {
        all.push(half.animate([{ transform: far[i]! }, { transform: "none" }], { duration: T.in, easing: "cubic-bezier(.16,.84,.3,1)", fill: "both" }));
        const f = from0 ? null : here[i];
        if (f) {
          all.push(...fly(i, f, false));
          hide(f.el);
          continue;
        }
        const from = { ...put, ...(wide ? { x: put.x + (i ? 1 : -1) * room.w * 0.5 } : { y: put.y + (i ? 1 : -1) * room.h * 0.5 }) };
        all.push(team.animate([{ transform: at(from, 0.86) }, { transform: at(put) }], { duration: T.in, easing: "cubic-bezier(.16,.84,.3,1)", fill: "both" }));
      }
    }
    let gone = false;
    void Promise.all(all.map((a) => a.finished)).then(
      () => {
        if (gone) return;
        // (Closed: the game's own screen may go up under it. Earlier it was seen between the two halves, already on its side.)
        onShown();
        now.current.since = performance.now();
        now.current.part = turns ? "turn" : "side";
        setPart(turns ? "turn" : "side");
      },
      () => undefined,
    );
    return () => void (gone = true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // B: round with the phone.
  const turn = (to: Way) => {
    if (now.current.part !== "turn") return;
    now.current.part = "turning";
    if (to !== wayNow()) turnTo(to);
    setWay(to);
    const r = size(), all: Animation[] = [];
    if (ask.current) all.push(ask.current.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120, fill: "forwards" }));
    for (const i of [0, 1]) {
      const [from, put] = [spotOf(r, i === 0, from0, to), spotOf(r, i === 0, to0, to)], mid = { x: (from.x + put.x) / 2, y: (from.y + put.y) / 2, turn: (from.turn + put.turn) / 2 };
      all.push(
        teams.current[i]!.animate(
          calm.current ? [{ transform: at(from), opacity: 1 }, { transform: at(from), opacity: 0, offset: 0.5 }, { transform: at(put), opacity: 0, offset: 0.5 }, { transform: at(put), opacity: 1 }] : [{ transform: at(from), easing: "cubic-bezier(.62,0,.72,.6)" }, { transform: at(mid, 1.06), offset: 0.5, easing: "cubic-bezier(.28,.4,.2,1)" }, { transform: at(put) }],
          { duration: calm.current ? T.fade * 2 : T.turn, fill: "forwards" },
        ),
      );
    }
    for (const i of [0, 1]) if (bigs.current[i]) all.push(bigs.current[i]!.animate([{ transform: `scale(${from0 ? BIG : 1})` }, { transform: `scale(${to0 ? BIG : 1})` }], { duration: calm.current ? 1 : T.turn, easing: "ease-in-out", fill: "forwards" }));
    void Promise.all(all.map((a) => a.finished)).then(
      () => {
        if (!back) sawStart();
        now.current.part = "side";
        now.current.since = performance.now();
        setPart("side");
      },
      () => undefined,
    );
  };
  useEffect(() => {
    if (part !== "turn" || open_ !== false) return;
    if (wide) {
      // (The phone has turned its own screen meanwhile.)
      now.current.part = "side";
      return setPart("side");
    }
    if (back || known.current || now.current.tapped || (info.live && load.ready)) return turn(wayNow());
    const tilt = (e: DeviceOrientationEvent) => {
      const to = e.beta == null || e.gamma == null ? null : wayOf(e.beta, e.gamma);
      if (to) turn(to);
    };
    window.addEventListener("deviceorientation", tilt);
    const t = setTimeout(() => turn(wayNow()), WAIT);
    return () => {
      window.removeEventListener("deviceorientation", tilt);
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [part, wide, open_, load.ready]);

  // C: it lies, and stays till the game is there. D: apart.
  const open = () => {
    if (now.current.part !== "side") return;
    now.current.part = "gone";
    const r = size(), lies = wideOf(r), far = lies ? ["translateX(-103%)", "translateX(103%)"] : ["translateY(-103%)", "translateY(103%)"], easing = "cubic-bezier(.55,.02,.75,.35)", all: Animation[] = [];
    for (const el of [flat.current, vs.current]) if (el) el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 150, fill: "forwards" });
    for (const i of [0, 1]) {
      const [half, team] = [halves.current[i]!, teams.current[i]!], put = spotOf(r, i === 0, to0, way);
      if (calm.current) all.push(half.animate([{ opacity: 1 }, { opacity: 0 }], { duration: T.fade, fill: "forwards" }), team.animate([{ opacity: 1 }, { opacity: 0 }], { duration: T.fade, fill: "forwards" }));
      else {
        all.push(half.animate([{ transform: "none" }, { transform: far[i]! }], { duration: T.open, easing, fill: "forwards" }));
        const f = back && !to0 && !(i ? info.b : info.a).plain ? findTeam(info.sport, (i ? info.b : info.a).ab) : null;
        if (f && flies.current[i]) {
          all.push(...fly(i, f, true));
          hide(f.el);
          continue;
        }
        const to = { ...put, ...(lies ? { x: put.x + (i ? 1 : -1) * r.w * 0.52 } : { y: put.y + (i ? 1 : -1) * r.h * 0.52 }) };
        all.push(team.animate([{ transform: at(put) }, { transform: at(to) }], { duration: T.open, easing, fill: "forwards" }));
      }
    }
    // (Those on the page are there again in the very picture this scene is gone.)
    const over = () => (hidden.current.splice(0).forEach((el) => (el.style.visibility = "")), onOver());
    void Promise.all(all.map((a) => a.finished)).then(over, over);
  };
  useEffect(() => {
    if (part !== "side") return;
    // (The first times there is something to read; later only what it takes not to be a flicker.)
    if (back) return open();
    // (It came just now: what the game's own screen has over it while it loads takes a moment to go, and must not be seen in the slit.)
    if (load.ready && now.current.waited) {
      const t = setTimeout(open, 110);
      return () => clearTimeout(t);
    }
    if (!load.ready) now.current.waited = true;
    const least = known.current || now.current.tapped || info.live ? 0 : 900, spent = performance.now() - now.current.since;
    if (load.ready) {
      const t = setTimeout(open, Math.max(0, least - spent));
      return () => clearTimeout(t);
    }
    const t = setTimeout(open, Math.max(0, CAP - spent));
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [part, load.ready]);
  const tap = () => {
    now.current.tapped = true;
    if (now.current.part === "turn") open_ !== false || turn(wayNow());
    else if (now.current.part === "side" && load.ready) open();
  };

  const lying: CSSProperties = wide || !to0 ? { inset: 0 } : (turnedStyle(way, room.w, room.h) as CSSProperties);
  const side = (i: 0 | 1) => {
    const t = i ? info.b : info.a;
    return (
      <div key={`h${i}`} ref={(el) => void (halves.current[i] = el)} className="gs-half" data-second={i ? "" : undefined} data-wide={wide ? "" : undefined} style={{ "--gs-c": t.c, "--gs-c2": t.c2 } as CSSProperties} />
    );
  };
  const team = (i: 0 | 1) => {
    const t = i ? info.b : info.a;
    return (
      <div key={`t${i}`} ref={(el) => void (teams.current[i] = el)} className="gs-team" style={{ width: s, height: s, color: readableOn(t.c), fontSize: s / 10, transform: at(spotOf(room, i === 0, part === "side" ? to0 : from0, way)) }}>
        {!t.ab ? null : t.plain ? <span className="gs-letters" style={{ background: t.c2, color: readableOn(t.c2) }}>{t.ab}</span> : (
          <span className="gs-big" ref={(el) => void (bigs.current[i] = el)} style={{ transformOrigin: `50% ${FOOT * 100}%`, transform: `scale(${wide || (part === "side" ? to0 : from0) ? BIG : 1})` }}>
            <span className="gs-fly" ref={(el) => void (flies.current[i] = el)}>
              <TeamObject sport={info.sport} ab={t.ab} left={i === 1} className="gs-object" />
              {here[i] && here[i].src !== objectSrc(info.sport, t.ab, i === 1) && <img src={here[i].src} alt="" className="gs-object gs-was" draggable={false} />}
            </span>
          </span>
        )}
        <span className="gs-name" data-alone={t.ab ? undefined : ""}>{t.name}</span>
        {t.line && <span className="gs-line">{t.line}</span>}
      </div>
    );
  };
  return (
    <div className="gs-root rebuild" role="status" aria-label={`${info.a.name}${info.a.ab && info.b.ab ? " against" : ","} ${info.b.name}. ${back ? "Back to the menus" : "Loading the game"}`} onPointerDown={(e) => e.stopPropagation()} onClick={tap} data-no-swipe-back data-no-pull>
      {side(0)}
      {side(1)}
      {team(0)}
      {team(1)}
      {turns && !back && part === "turn" && info.head && <div className="gs-head-up">{info.head}</div>}
      {!wide && part === "turn" && open_ && (
        <div className="gs-card" role="dialog" aria-label="Turn with your phone" onClick={(e) => e.stopPropagation()}>
          <span className="gs-card-say">
            <span className="gs-phone" aria-hidden />
            Let the game turn with your phone?
          </span>
          <button type="button" className="gs-yes" onClick={() => (askTilt(), setOpen(false))}>
            Yes
          </button>
          <button type="button" className="gs-no" onClick={() => (noTilt(), (now.current.tapped = true), setOpen(false))}>
            No, I'll tap
          </button>
        </div>
      )}
      {!wide && !back && part === "turn" && open_ === false && !known.current && (
        <div ref={ask} className="gs-ask">
          <span className="gs-phone" aria-hidden />
          <span>Turn your phone</span>
        </div>
      )}
      {part === "side" && !back && !straight.current && (
        <>
          <div className="gs-flat" ref={flat} style={lying}>
            {info.head && <div className="gs-head">{info.head}</div>}
            <div className="gs-low">
              {(info.line || tip) && <div className="gs-stake">{info.line || tip}</div>}
              <div className="gs-bar">
                <i style={{ transform: `scaleX(${bar})` }} />
              </div>
            </div>
          </div>
          {info.b.ab && info.a.ab && <div className="gs-vs-at" ref={vs}>
            <div className="gs-vs" style={{ rotate: wide || !to0 ? "0deg" : `${90 * way}deg` }}>
              VS
            </div>
          </div>}
        </>
      )}
    </div>
  );
}
