/**
 * The start of a game, one scene for all of them (GAME-START.md): the two teams come in from both ends, turn with the phone, stay while the game loads and
 * slide apart into it. It stands on the page body over everything else and moves by transform and opacity alone, so the building under it can't make it stutter.
 */
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { startLoad, watchStart } from "@/lib/rebuild/start-load";
import { readableOn } from "../kit";
import { TeamObject } from "../app/stage";
import { nextTip, type TipKind } from "../gameday/loading-tip";
import { askTilt, noTilt, onTurn, tiltOpen, turnedStyle, turnTo, way as wayNow, wayOf, type Way } from "../gameday/turn";
import { CAP, LEARN, sawStart, sizeOf, spotOf, startsSeen, T, WAIT, wideOf, type Spot } from "./plan";
import "./start.css";

export interface StartSide {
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
}

const still = () => typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
const at = (s: Spot, grow = 1) => `translate(${s.x}px, ${s.y}px) translate(-50%, -50%) rotate(${s.turn}deg) scale(${grow})`;

export function StartScene({ info, back = false, onShown, onOver }: { info: StartInfo; /** The way back to the menus: it lies when it comes, and turns upright. */ back?: boolean; /** It covers the screen: whatever is slow may begin. */ onShown: () => void; onOver: () => void }) {
  const size = () => ({ w: window.innerWidth, h: window.innerHeight });
  const [room, setRoom] = useState(size);
  const wide = wideOf(room), s = sizeOf(room);
  const known = useRef(startsSeen() >= LEARN);
  const [part, setPart] = useState<"in" | "turn" | "side">("in");
  const [way, setWay] = useState<Way>(wayNow);
  const [load, setLoad] = useState(startLoad);
  const [tip] = useState(() => (back || !info.tips?.length ? "" : nextTip(info.tips)));
  const halves = useRef<(HTMLDivElement | null)[]>([]);
  const teams = useRef<(HTMLDivElement | null)[]>([]);
  const ask = useRef<HTMLDivElement>(null);
  const vs = useRef<HTMLDivElement>(null);
  const flat = useRef<HTMLDivElement>(null);
  const now = useRef({ part: "in" as "in" | "turning" | "turn" | "side" | "gone", since: 0, tapped: false });
  const calm = useRef(still());
  /** iPhone would have to ask before it says how it is held: our own card first. null: not known yet. */
  const [open_, setOpen] = useState<boolean | null>(back ? false : null);
  useEffect(() => void (back || tiltOpen().then(setOpen)), [back]);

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
      const half = halves.current[i]!, team = teams.current[i]!, put = spotOf(room, i === 0, back, way);
      if (calm.current) all.push(half.animate([{ opacity: 0 }, { opacity: 1 }], { duration: T.fade, fill: "both" }), team.animate([{ opacity: 0 }, { opacity: 1 }], { duration: T.fade, fill: "both" }));
      else {
        all.push(half.animate([{ transform: far[i]! }, { transform: "none" }], { duration: T.in, easing: "cubic-bezier(.16,.84,.3,1)", fill: "both" }));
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
        now.current.part = wide ? "side" : "turn";
        setPart(wide ? "side" : "turn");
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
      const [from, put] = [spotOf(r, i === 0, back, to), spotOf(r, i === 0, !back, to)], mid = { x: (from.x + put.x) / 2, y: (from.y + put.y) / 2, turn: (from.turn + put.turn) / 2 };
      all.push(
        teams.current[i]!.animate(
          calm.current ? [{ transform: at(from), opacity: 1 }, { transform: at(from), opacity: 0, offset: 0.5 }, { transform: at(put), opacity: 0, offset: 0.5 }, { transform: at(put), opacity: 1 }] : [{ transform: at(from), easing: "cubic-bezier(.62,0,.72,.6)" }, { transform: at(mid, 1.06), offset: 0.5, easing: "cubic-bezier(.28,.4,.2,1)" }, { transform: at(put) }],
          { duration: calm.current ? T.fade * 2 : T.turn, fill: "forwards" },
        ),
      );
    }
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
    if (back || known.current || now.current.tapped) return turn(wayNow());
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
  }, [part, wide, open_]);

  // C: it lies, and stays till the game is there. D: apart.
  const open = () => {
    if (now.current.part !== "side") return;
    now.current.part = "gone";
    const r = size(), lies = wideOf(r), far = lies ? ["translateX(-103%)", "translateX(103%)"] : ["translateY(-103%)", "translateY(103%)"], easing = "cubic-bezier(.55,.02,.75,.35)", all: Animation[] = [];
    for (const el of [flat.current, vs.current]) if (el) el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 150, fill: "forwards" });
    for (const i of [0, 1]) {
      const [half, team] = [halves.current[i]!, teams.current[i]!], put = spotOf(r, i === 0, !back, way);
      if (calm.current) all.push(half.animate([{ opacity: 1 }, { opacity: 0 }], { duration: T.fade, fill: "forwards" }), team.animate([{ opacity: 1 }, { opacity: 0 }], { duration: T.fade, fill: "forwards" }));
      else {
        all.push(half.animate([{ transform: "none" }, { transform: far[i]! }], { duration: T.open, easing, fill: "forwards" }));
        const to = { ...put, ...(lies ? { x: put.x + (i ? 1 : -1) * r.w * 0.52 } : { y: put.y + (i ? 1 : -1) * r.h * 0.52 }) };
        all.push(team.animate([{ transform: at(put) }, { transform: at(to) }], { duration: T.open, easing, fill: "forwards" }));
      }
    }
    void Promise.all(all.map((a) => a.finished)).then(onOver, onOver);
  };
  useEffect(() => {
    if (part !== "side") return;
    // (The first times there is something to read; later only what it takes not to be a flicker.)
    if (back) return open();
    const least = known.current || now.current.tapped ? 0 : 900, spent = performance.now() - now.current.since;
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

  const lying: CSSProperties = wide ? { inset: 0 } : (turnedStyle(way, room.w, room.h) as CSSProperties);
  const side = (i: 0 | 1) => {
    const t = i ? info.b : info.a;
    return (
      <div key={i} ref={(el) => void (halves.current[i] = el)} className="gs-half" data-second={i ? "" : undefined} data-wide={wide ? "" : undefined} style={{ "--gs-c": t.c, "--gs-c2": t.c2 } as CSSProperties} />
    );
  };
  const team = (i: 0 | 1) => {
    const t = i ? info.b : info.a;
    return (
      <div key={i} ref={(el) => void (teams.current[i] = el)} className="gs-team" style={{ width: s, height: s, color: readableOn(t.c), fontSize: s / 10, transform: at(spotOf(room, i === 0, (part === "side") !== back, way)) }}>
        {t.plain ? <span className="gs-letters" style={{ background: t.c2, color: readableOn(t.c2) }}>{t.ab}</span> : <TeamObject sport={info.sport} ab={t.ab} left={i === 1} className="gs-object" />}
        <span className="gs-name">{t.name}</span>
        {t.line && <span className="gs-line">{t.line}</span>}
      </div>
    );
  };
  return (
    <div className="gs-root rebuild" role="status" aria-label={`${info.a.name} against ${info.b.name}. Loading the game`} onPointerDown={(e) => e.stopPropagation()} onClick={tap} data-no-swipe-back data-no-pull>
      {side(0)}
      {side(1)}
      {team(0)}
      {team(1)}
      {!wide && !back && part !== "side" && info.head && <div className="gs-head-up">{info.head}</div>}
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
      {part === "side" && !back && (
        <>
          <div className="gs-flat" ref={flat} style={lying}>
            {info.head && <div className="gs-head">{info.head}</div>}
            <div className="gs-low">
              {(info.line || tip) && <div className="gs-stake">{info.line || tip}</div>}
              <div className="gs-bar">
                <i style={{ transform: `scaleX(${Math.max(0.04, load.progress)})` }} />
              </div>
            </div>
          </div>
          <div className="gs-vs-at" ref={vs}>
            <div className="gs-vs" style={{ rotate: wide ? "0deg" : `${90 * way}deg` }}>
              VS
            </div>
          </div>
        </>
      )}
    </div>
  );
}
