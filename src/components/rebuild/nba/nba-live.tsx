/**
 * Rebuild NBA — game night. Watch it or coach it: a broadcast score strip, the court, the play
 * list, and a coach's clipboard. The game stops for you when something matters (a run against
 * you, foul trouble, the end of a quarter, winning time) and every move you make is kept.
 */
import { arcadeOn } from "@/lib/rebuild/arcade";
import { apart } from "@/lib/rebuild/team-colors";
import { useBlocker } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { FastForward, Pause, Play, Volume2, VolumeX, X } from "lucide-react";
import { Segmented } from "../kit";
import { Flag, Ghost, Meter, Plate } from "../ui";
import { useHoopPrefs } from "./gameday/prefs";
import { setGameSound, sfx, unlockGameSound } from "../gameday/sound";
import { CourtView, type Tok } from "./court-view";
import { wideWatch } from "./wide-watch";
import { faceUrl, NbBadge, NbCta, nbVars, ps } from "./nba-ui";
import type { NbaUpdate } from "./use-nba-save";
import type { CoachAct, PlayEvent } from "@/lib/rebuild/nba/engine";
import { finishLive, lastOf, openLive, playText, report, startLive, type Live, type StopNote } from "@/lib/rebuild/nba/live";
import type { NbaSave } from "@/lib/rebuild/nba/save";
import { ROUND_NAME, seriesOf } from "@/lib/rebuild/nba/season";

interface Props {
  save: NbaSave;
  update: NbaUpdate;
  mode: "watch" | "coach";
  onClose: () => void;
  openBox: (id: number) => void;
}

const SPEEDS = [1, 2, 4] as const;
const DIAL = { pace: ["Crawl", "Slow", "Normal", "Quick", "Run"], three: ["Rim first", "Fewer", "Normal", "More", "Let it fly"] } as const;

export function LiveGame({ save, update, mode, onClose, openBox }: Props) {
  // One game per visit: made on the first render from what's saved, never again.
  const ref = useRef<{ live: Live; gid: number } | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (ref.current) return;
    update((s) => void startLive(s, mode));
    const live = openLive(save);
    if (!live) {
      onClose();
      return;
    }
    ref.current = { live, gid: live.g.id };
    setReady(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (!ready || !ref.current) return <div className="fixed inset-0 z-50 bg-background" />;
  return <Broadcast live={ref.current.live} gid={ref.current.gid} save={save} update={update} onClose={onClose} openBox={openBox} />;
}

const SOUND_KEY = "bb-nba-live-sound";
const soundOn = () => {
  try {
    return localStorage.getItem(SOUND_KEY) !== "off";
  } catch {
    return true;
  }
};
/** What the building sounds like after a play. */
function hear(e: PlayEvent, home: boolean, speed: number) {
  if (speed > 2) return;
  if (e.k === "make") {
    if (home) sfx.cheer(e.z === 2);
    else if (e.z === 2) sfx.groan();
    else sfx.catch();
  } else if (e.k === "miss") (e.p2 !== undefined ? sfx.hit : sfx.tick)();
  else if (e.k === "foul" || e.k === "per" || e.k === "to") sfx.whistle();
  else if (e.k === "tov" && !home) sfx.cheer(false);
}

interface Shown {
  hs: number;
  as: number;
  q: number;
  t: number;
}

function Broadcast({ live, gid, save, update, onClose, openBox }: { live: Live; gid: number; save: NbaSave; update: NbaUpdate; onClose: () => void; openBox: (id: number) => void }) {
  const { sim, me, mode, g } = live;
  const coach = mode === "coach";
  const home = save.teams[g.h]!;
  const away = save.teams[g.a]!;
  const mine = save.teams[save.team]!;
  const [, redraw] = useReducer((n: number) => n + 1, 0);
  const cvs = useRef<HTMLCanvasElement | null>(null);
  const scene = useRef<CourtView | null>(null);
  const shown = useRef<Shown>({ hs: sim.sides[0].score, as: sim.sides[1].score, q: sim.per + 1, t: Math.round(sim.left) });
  const feed = useRef<{ t: string; s: 0 | 1; q: number; c: number; big: boolean }[]>([]);
  const [paused, setPaused] = useState(true);
  const pausedRef = useRef(true);
  const [speed, setSpeed] = useState<(typeof SPEEDS)[number]>(2);
  const [stop, setStop] = useState<StopNote | null>(null);
  const [tab, setTab] = useState<"floor" | "box" | "plays">(coach ? "floor" : "plays");
  const [swap, setSwap] = useState<number | null>(null);
  const [skip, setSkip] = useState(false);
  const [final, setFinal] = useState<{ notes: string[] } | null>(null);
  const booked = useRef(false);
  const [asking, setAsking] = useState(false);
  // (New look: the one Sound setting basketball has. The old look keeps this screen's own switch.)
  const [arcade] = useState(arcadeOn);
  const [own, setOwn] = useState(soundOn);
  const [hoop, setHoop] = useHoopPrefs();
  const sound = arcade ? hoop.sound : own;
  const setSound = (on: boolean) => (arcade ? setHoop({ sound: on }) : setOwn(on));
  useEffect(() => {
    setGameSound(sound);
    if (arcade) return;
    try {
      localStorage.setItem(SOUND_KEY, sound ? "on" : "off");
    } catch {
      // Private browsing: the choice just isn't remembered.
    }
  }, [arcade, sound]);
  // Read once: the series moves on in the save the moment the game is booked.
  const [title] = useState(() => {
    const s = g.k === "po" ? seriesOf(save, g) : undefined;
    return s ? `${ROUND_NAME[s.rd]}, game ${s.w[0] + s.w[1] + 1}` : g.k === "cupf" ? "Cup final" : g.k === "cupko" ? "Cup knockout" : g.k === "pi" ? "Play-in" : `${away.n} at ${home.n}`;
  });

  const hold = useCallback((v: boolean) => {
    pausedRef.current = v;
    setPaused(v);
  }, []);
  /** Keep the place in the save, so a closed app reopens here. */
  const keep = useCallback(() => {
    if (booked.current) return;
    update((s) => {
      if (s.live && s.live.gid === gid) {
        s.live.acts = [...live.acts];
        s.live.at = sim.n;
      }
    });
  }, [gid, live, sim, update]);

  // Also as the app goes away, and at every late basket: closing on a game going wrong doesn't hand back the moves he didn't make.
  const late = sim.per >= 3 ? sim.sides[0].score + sim.sides[1].score : 0;
  useEffect(() => void (late && keep()), [late, keep]);
  useEffect(() => {
    const gone = () => document.visibilityState === "hidden" && keep();
    document.addEventListener("visibilitychange", gone);
    window.addEventListener("pagehide", keep);
    return () => (document.removeEventListener("visibilitychange", gone), window.removeEventListener("pagehide", keep));
  }, [keep]);

  const fives = useCallback(() => {
    const toks = (s: 0 | 1): Tok[] => sim.sides[s].on.map((i) => ({ id: sim.sides[s].inp.pl[i]!.id, j: sim.sides[s].inp.pl[i]!.j, n: lastOf(sim.sides[s].inp.pl[i]!.n) }));
    scene.current?.setFives(toks(0), toks(1));
  }, [sim]);

  const book = useCallback(() => {
    if (booked.current) return;
    booked.current = true;
    const notes = report(live);
    update((s) => {
      s.live = { gid, mode, acts: [...live.acts], at: sim.n };
      finishLive(s);
    });
    setFinal({ notes });
    hold(true);
  }, [gid, hold, live, mode, sim, update]);

  const note = useCallback(
    (e: PlayEvent) => {
      const s = shown.current;
      s.hs = e.hs;
      s.as = e.as;
      s.q = e.q;
      s.t = e.t;
      const t = playText(live, e);
      if (t) {
        feed.current.unshift({ t, s: e.s, q: e.q, c: e.t, big: e.k === "make" || (e.k === "miss" && e.p2 !== undefined) || (e.k === "tov" && e.p2 !== undefined) });
        if (feed.current.length > 220) feed.current.length = 220;
      }
      if (!pausedRef.current && scene.current) hear(e, e.s === 0, scene.current.speed);
      redraw();
    },
    [live],
  );

  const check = useCallback(() => {
    const list = live.stops();
    if (sim.done) {
      book();
      return true;
    }
    const want = coach ? list : list.filter((x) => x.k === "quarter");
    if (!want.length) return false;
    const top = [...want].sort((a, b) => ["clutch", "quarter", "run", "foul", "tired"].indexOf(a.k) - ["clutch", "quarter", "run", "foul", "tired"].indexOf(b.k))[0]!;
    setStop(top);
    hold(true);
    keep();
    return true;
  }, [book, coach, hold, keep, live, sim]);

  // The court and its clock.
  useEffect(() => {
    const cv = cvs.current;
    if (!cv) return;
    const v = new CourtView(cv, [
      { c: home.c, c2: home.c2, ink: String((nbVars(home) as Record<string, string>)["--tm-ink"]) },
      { c: away.c === home.c ? away.c2 : away.c, c2: away.c2, ink: String((nbVars(away) as Record<string, string>)["--tm-ink"]) },
    ], home.n);
    scene.current = v;
    v.onEvent = note;
    fives();
    let raf = 0;
    let last = performance.now();
    let waiting = false;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = now - last;
      last = now;
      if (!pausedRef.current && v.idle) {
        if (waiting) {
          waiting = false;
          if (check() || (coach && live.clutch() && sim.ball === me && !sim.done)) {
            if (!pausedRef.current) hold(true);
            v.frame(dt);
            return;
          }
        }
        const os = sim.ball;
        const ev = live.step();
        fives();
        v.play(ev, os, (s, p) => (p === undefined ? -1 : sim.sides[s].on.indexOf(p)));
        waiting = true;
      }
      v.frame(pausedRef.current && v.idle ? Math.min(dt, 16) : dt);
    };
    raf = requestAnimationFrame(loop);
    const size = () => v.resize();
    window.addEventListener("resize", size);
    void document.fonts?.ready.then(size);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", size);
      scene.current = null;
    };
    // The game object never changes during a visit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (scene.current) scene.current.speed = speed;
  }, [speed]);
  useEffect(() => {
    const was = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => void (document.body.style.overflow = was);
  }, []);

  /** Run ahead without drawing, until `until` says stop or something needs the coach. */
  const run = (until: () => boolean, ask: boolean) => {
    setSkip(false);
    setStop(null);
    scene.current?.flush();
    let guard = 0;
    let halted = false;
    while (!sim.done && guard++ < 900) {
      for (const e of live.step()) note(e);
      if (ask && check()) {
        halted = true;
        break;
      }
      if (!ask) live.stops();
      if (until()) break;
    }
    fives();
    shown.current = { hs: sim.sides[0].score, as: sim.sides[1].score, q: Math.min(sim.per + 1, sim.sides[0].q.length), t: Math.round(sim.left) };
    if (sim.done) book();
    else if (!halted) {
      hold(true);
      keep();
    }
    redraw();
  };

  const act = (move: CoachAct) => {
    // New look: a sub you make lasts until that man's next rest; then the bench has the rotation again.
    const a: CoachAct = move.k === "sub" && arcade ? { ...move, back: 1 } : move;
    if (!scene.current?.idle) scene.current?.flush();
    if (live.act(a)) {
      if (a.k === "sub") fives();
      if (a.k === "timeout") feed.current.unshift({ t: `Timeout, ${mine.n}`, s: me, q: sim.per + 1, c: Math.round(sim.left), big: false });
      keep();
    }
    setSwap(null);
    redraw();
  };
  const go = () => {
    setStop(null);
    setSkip(false);
    hold(false);
  };
  const leave = () => {
    if (final) {
      onClose();
      return;
    }
    scene.current?.flush();
    hold(true);
    setAsking(true);
  };
  // (New look: the phone's back asks like the X does, so a move just made is never left behind.)
  useBlocker({
    shouldBlockFn: ({ action }) => {
      if (!arcadeOn() || final || (action !== "BACK" && action !== "GO")) return false;
      leave();
      return true;
    },
    enableBeforeUnload: false,
  });

  const us = sim.sides[me];
  const them = sim.sides[live.opp];
  const s = shown.current;
  const clock = `${Math.floor(s.t / 60)}:${String(Math.floor(s.t % 60)).padStart(2, "0")}`;
  const per = final ? "Final" : s.q > 4 ? (s.q === 5 ? "OT" : `${s.q - 4}OT`) : `Q${s.q}`;
  const calls = useMemo(() => (coach && paused && live.clutch() && sim.ball === me && !stop ? live.calls() : []), [coach, paused, stop, sim.n, sim.ball, me, live]); // eslint-disable-line react-hooks/exhaustive-deps
  const whispers = coach && !final ? live.whispers() : [];
  const run0 = us.run >= 7 ? { t: `${us.run}-0 run`, s: me } : them.run >= 7 ? { t: `${them.run}-0 run`, s: live.opp } : null;

  const bug = (t: typeof home, score: number, side: 0 | 1, c = t === home ? apart(away.c, t) : t.c) => (
    <div className="flex min-w-0 flex-1 items-center gap-2 px-2.5 py-1.5" style={{ background: `linear-gradient(${side ? 100 : 260}deg, ${c}, color-mix(in oklch, ${c} 62%, black))`, flexDirection: side ? "row" : "row-reverse" }}>
      <NbBadge team={t} size={30} />
      <div className={`min-w-0 flex-1 ${side ? "" : "text-right"}`}>
        <div className="truncate font-display text-lg leading-none text-white">{t.ab}</div>
        <div className="mt-1 flex gap-[3px]" style={{ justifyContent: side ? "flex-start" : "flex-end" }}>
          {Array.from({ length: 7 }, (_, i) => (
            <i key={i} className="h-[3px] w-2 rounded-full bg-white" style={{ opacity: i < sim.sides[side].to ? 0.95 : 0.25 }} />
          ))}
        </div>
      </div>
      <div key={score} className="nb-pop nb-num text-[2.6rem] text-white">
        {score}
      </div>
    </div>
  );

  return (
    <div className={`nb fixed inset-0 z-50 flex flex-col bg-background ${wideWatch(!!final)}`} style={nbVars(mine)} data-no-swipe-back data-no-pull onPointerDownCapture={unlockGameSound}>
      {/* Score strip */}
      <div className="shrink-0 pt-[var(--safe-top,0px)]">
        <div className="flex items-center justify-between px-3 py-1.5">
          <button type="button" aria-label="Leave the game" onClick={leave} className="flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground active:bg-surface-2">
            <X className="h-5 w-5" />
          </button>
          <span className="truncate text-[12px] text-muted-foreground">{title}</span>
          <button type="button" aria-label={sound ? "Turn sound off" : "Turn sound on"} onClick={() => setSound(!sound)} className="flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground active:bg-surface-2">
            {sound ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          </button>
        </div>
        <div className="flex items-stretch">
          {bug(away, s.as, 1)}
          <div className="flex w-[4.3rem] shrink-0 flex-col items-center justify-center bg-background">
            <span className="text-[11px] font-semibold text-muted-foreground">{per}</span>
            {!final && <span className={`nb-num text-xl ${s.q >= 4 && s.t < 120 ? "text-destructive" : ""}`}>{clock}</span>}
          </div>
          {bug(home, s.hs, 0)}
        </div>
      </div>

      {/* Court */}
      <div className={final ? "hidden" : `${arcadeOn() ? "nb-court " : ""}relative shrink-0`}>
        <canvas ref={cvs} className="block w-full" style={{ aspectRatio: "500 / 440", maxHeight: "44dvh", objectFit: "cover" }} />
        {run0 && !final && (
          <span className="absolute left-2 top-2 rounded px-2 py-0.5 text-[11px] font-semibold text-white" style={{ background: save.teams[run0.s === 0 ? g.h : g.a]!.c }}>
            {save.teams[run0.s === 0 ? g.h : g.a]!.ab} {run0.t}
          </span>
        )}
        {!final && (us.tf >= 5 || them.tf >= 5) && <span className="absolute right-2 top-2 rounded bg-background/80 px-2 py-0.5 text-[11px] font-semibold">{us.tf >= 5 && them.tf >= 5 ? "Both teams in the bonus" : them.tf >= 5 ? "You're in the bonus" : "They're in the bonus"}</span>}
        {feed.current[0] && !final && (
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 to-transparent px-3 pb-2 pt-6 text-[13px] font-semibold text-white">{feed.current[0].t}</div>
        )}
      </div>

      {/* Below the court */}
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-3">
        {final ? (
          <Final live={live} notes={final.notes} openBox={() => openBox(gid)} onClose={onClose} />
        ) : asking ? (
          <div className="pt-4">
            <div className="font-display text-2xl leading-none">Leave the game?</div>
            <p className="mt-1.5 text-sm text-muted-foreground">{coach ? "Your bench will coach the rest and the result stands. You can't come back to it." : "It plays out the way it was going to. You'll see the result on Home."}</p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <Ghost
                onClick={() => {
                  setAsking(false);
                }}
              >
                Stay
              </Ghost>
              <button
                type="button"
                className="h-11 rounded-md bg-foreground text-sm font-semibold text-background"
                onClick={() => {
                  if (!booked.current) {
                    booked.current = true;
                    update((x) => {
                      x.live = { gid, mode, acts: [...live.acts], at: sim.n };
                      finishLive(x);
                    });
                  }
                  onClose();
                }}
              >
                Leave
              </button>
            </div>
          </div>
        ) : (
          <>
            {stop && (
              <div className={`mt-3 border-l-4 py-1 pl-3 ${stop.k === "run" || stop.k === "foul" || stop.k === "tired" ? "border-destructive" : "border-[var(--tm-ink)]"}`}>
                <div className="font-display text-2xl leading-none">{stop.t}</div>
                {stop.x && <p className="mt-1 text-[13px] leading-snug text-muted-foreground">{stop.x}</p>}
                {stop.k === "run" && us.to > 0 && (
                  <button type="button" onClick={() => (act({ k: "timeout" }), setStop({ k: "timeout", t: "Timeout", x: "You drew something up. The next trip gets a better look." }))} className="mt-2 h-9 rounded bg-foreground px-4 text-sm font-semibold text-background">
                    Call timeout ({us.to} left)
                  </button>
                )}
              </div>
            )}

            {calls.length > 0 && (
              <div className="mt-3">
                <div className="flex items-baseline justify-between">
                  <span className="font-display text-2xl leading-none">Call the play</span>
                  <span className="text-[12px] text-muted-foreground">
                    {us.score === them.score ? "Tied" : us.score > them.score ? `Up ${us.score - them.score}` : `Down ${them.score - us.score}`}, {clock} left
                  </span>
                </div>
                <ul className="mt-2 space-y-1.5">
                  {calls.map((c, i) => (
                    <li key={c.p}>
                      <button
                        type="button"
                        onClick={() => {
                          act({ k: "call", p: c.p, z: c.z });
                          go();
                        }}
                        className="flex w-full items-center gap-3 rounded-md border border-border px-3 py-2 text-left active:bg-surface-2"
                      >
                        <img src={faceUrl(us.inp.pl[c.p]!)} alt="" className="h-9 w-9 shrink-0 rounded-full bg-surface-2 object-cover" onError={(e) => (e.currentTarget.style.visibility = "hidden")} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold">{c.t}</span>
                          <span className="block text-[11px] leading-snug text-muted-foreground">{c.x}</span>
                        </span>
                        {i === 0 && <Flag tone="gold">Best look</Flag>}
                      </button>
                    </li>
                  ))}
                </ul>
                <Ghost className="mt-1.5 w-full !min-h-10" onClick={go}>
                  Let them play
                </Ghost>
              </div>
            )}

            {!calls.length && (
              <div className="mt-3 flex items-center gap-2">
                <button type="button" onClick={() => (paused ? go() : (hold(true), keep()))} className={`nb-cta !min-h-12 !w-auto flex-1${ps("rb-cta")}`}>
                  {paused ? <Play className="h-5 w-5" /> : <Pause className="h-5 w-5" />}
                  {paused ? (sim.n === 0 ? "Tip it off" : "Play on") : "Stop"}
                </button>
                <button type="button" aria-label="Speed" onClick={() => setSpeed(SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length]!)} className="h-12 w-12 shrink-0 rounded-md border border-border text-sm font-semibold">
                  {speed}x
                </button>
                <button type="button" aria-label="Skip ahead" onClick={() => (setSkip(!skip), hold(true))} className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-md border ${skip ? "border-foreground" : "border-border"}`}>
                  <FastForward className="h-5 w-5" />
                </button>
              </div>
            )}
            {skip && (
              <div className="mt-2 grid grid-cols-2 gap-2">
                {coach && (
                  <Ghost className="!min-h-10" onClick={() => run(() => false, true)}>
                    Until I'm needed
                  </Ghost>
                )}
                <Ghost
                  className="!min-h-10"
                  onClick={() => {
                    const p = sim.per;
                    run(() => sim.per > p, false);
                  }}
                >
                  End of the quarter
                </Ghost>
                {(sim.per < 3 || sim.left > 300) && sim.per < 4 && (
                  <Ghost className="!min-h-10" onClick={() => run(() => sim.per > 3 || (sim.per === 3 && sim.left <= 300), false)}>
                    Last five minutes
                  </Ghost>
                )}
                <Ghost className="!min-h-10" onClick={() => run(() => false, false)}>
                  The final
                </Ghost>
              </div>
            )}

            {coach && whispers.length > 0 && paused && !calls.length && (
              <ul className="mt-3 space-y-1.5">
                {whispers.map((w) => (
                  <li key={w.t} className="flex items-center gap-2">
                    <span className="min-w-0 flex-1 text-[13px] leading-snug">{w.t}</span>
                    {w.act && (
                      <button type="button" onClick={() => act(w.act!)} className="h-8 shrink-0 rounded bg-foreground px-3 text-xs font-semibold text-background">
                        {w.label}
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}

            <Segmented
              className="mt-4"
              value={tab}
              onChange={setTab}
              options={[...(coach ? [{ v: "floor" as const, label: "Clipboard" }] : []), { v: "plays" as const, label: "Plays" }, { v: "box" as const, label: "Box score" }]}
            />
            <div className="pt-3">
              {tab === "floor" && coach && <Clipboard live={live} swap={swap} setSwap={(i) => (setSwap(i), i !== null && hold(true))} act={act} />}
              {tab === "plays" && (
                <ul className="nb-list">
                  {feed.current.length === 0 && <li className="py-6 text-center text-sm text-muted-foreground">Tip-off is coming.</li>}
                  {feed.current.slice(0, 60).map((f, i) => (
                    <li key={feed.current.length - i} className="flex items-center gap-2.5 py-1.5">
                      <span className="w-14 shrink-0 text-[11px] tabular-nums text-muted-foreground">
                        {f.q > 4 ? "OT" : `Q${f.q}`} {Math.floor(f.c / 60)}:{String(f.c % 60).padStart(2, "0")}
                      </span>
                      <span className="h-3.5 w-1 shrink-0 rounded-full" style={{ background: save.teams[f.s === 0 ? g.h : g.a]!.c }} />
                      <span className={`text-[13px] leading-snug ${f.big ? "font-semibold" : "text-muted-foreground"}`}>{f.t}</span>
                    </li>
                  ))}
                </ul>
              )}
              {tab === "box" && <LiveBox live={live} />}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- the clipboard

function Clipboard({ live, swap, setSwap, act }: { live: Live; swap: number | null; setSwap: (i: number | null) => void; act: (a: CoachAct) => void }) {
  const us = live.sim.sides[live.me];
  const them = live.sim.sides[live.opp];
  const bench = live.bench();
  const row = (i: number, right: React.ReactNode, onClick?: () => void) => {
    const p = us.inp.pl[i]!;
    const r = us.st[i]!;
    const e = live.energy(live.me, i);
    return (
      <button type="button" onClick={onClick} className="flex min-w-0 flex-1 items-center gap-2.5 py-1.5 text-left">
        <span className="nb-pos">{p.p}</span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5">
            <span className="truncate text-sm font-semibold">{lastOf(p.n)}</span>
            {us.feed === i && <Flag tone="gold">Feed</Flag>}
          </span>
          <span className="mt-0.5 flex items-center gap-2">
            <span className="block w-14 shrink-0">
              <Meter v={e} color={e < 45 ? "var(--destructive)" : e < 65 ? "var(--warning)" : "var(--success)"} />
            </span>
            <span className={`whitespace-nowrap text-[11px] ${r[15]! >= 4 ? "font-semibold text-destructive" : "text-muted-foreground"}`}>{r[15]} foul{r[15] === 1 ? "" : "s"}</span>
          </span>
        </span>
        <span className="text-right text-[11px] leading-tight text-muted-foreground">
          <b className="nb-num text-base text-foreground">{r[2]}</b> pts
          <br />
          {r[3]}-{r[4]}, {Math.round(r[1]! / 60)} min
        </span>
        {right}
      </button>
    );
  };
  const threat = them.on.map((i) => ({ i, v: them.st[i]![2]! * 2 + them.inp.pl[i]!.ovr })).sort((a, b) => b.v - a.v);
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <span className="text-[12px] font-semibold">On the floor</span>
        {us.back ? (
          <span className="flex items-center gap-2 text-[11px] text-muted-foreground">
            Your five until the next rest
            <button type="button" onClick={() => act({ k: "keep" })} className="h-8 rounded border border-border px-2 font-semibold text-foreground">
              Keep them in
            </button>
          </span>
        ) : (
          <span className="text-[11px] text-muted-foreground">{us.hold ? "You're making the subs" : "Your bench is making the subs"}</span>
        )}
      </div>
      <ul className="nb-list">
        {us.on.map((i) => (
          <li key={i}>
            <div className="flex items-center gap-1.5">
              {row(
                i,
                <span className="w-9">
                  <Plate v={us.inp.pl[i]!.ovr} size="sm" />
                </span>,
                () => setSwap(swap === i ? null : i),
              )}
            </div>
            {swap === i && (
              <div className="mb-2 rounded-md border border-[var(--tm-ink)] p-2">
                <div className="mb-1 flex gap-2">
                  <button type="button" onClick={() => act({ k: "feed", p: us.feed === i ? null : i })} className="h-9 flex-1 rounded border border-border text-xs font-semibold">
                    {us.feed === i ? "Stop feeding him" : "Run it through him"}
                  </button>
                  <button type="button" onClick={() => setSwap(null)} className="h-9 rounded px-3 text-xs text-muted-foreground">
                    Close
                  </button>
                </div>
                <div className="text-[11px] text-muted-foreground">Bring in</div>
                <ul className="nb-list">
                  {bench.slice(0, 9).map((b) => (
                    <li key={b.i} className="flex">
                      {row(
                        b.i,
                        <span className="w-9">
                          <Plate v={b.p.ovr} size="sm" />
                        </span>,
                        () => act({ k: "sub", out: i, in: b.i }),
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </li>
        ))}
      </ul>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <Ghost className="!min-h-10" disabled={us.to <= 0} onClick={() => act({ k: "timeout" })}>
          Timeout ({us.to})
        </Ghost>
        <Ghost className="!min-h-10" disabled={!us.hold} onClick={() => act({ k: "auto" })}>
          Bench runs the subs
        </Ghost>
      </div>
      {(
        [
          ["pace", "Tempo", us.pace],
          ["three", "Threes", us.three],
        ] as const
      ).map(([k, label, v]) => (
        <div key={k} className="mt-3 flex items-center gap-3">
          <span className="w-16 text-[12px] font-semibold">{label}</span>
          <div className="flex flex-1 gap-1">
            {[-2, -1, 0, 1, 2].map((n) => (
              <button key={n} type="button" aria-label={DIAL[k][n + 2]} onClick={() => act(arcadeOn() ? { k, v: n, fit: true } : { k, v: n })} className={`h-8 flex-1 rounded ${v === n ? `bg-foreground${ps("nb-on")}` : "bg-surface-2"}`} />
            ))}
          </div>
          <span className="w-16 text-right text-[12px] text-muted-foreground">{DIAL[k][Math.round(v) + 2]}</span>
        </div>
      ))}
      {arcadeOn() && <Matchup live={live} act={act} threat={threat.map((t) => t.i)} />}
      <div className="mt-4 text-[12px] font-semibold">Send a second man at</div>
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        {threat.map(({ i }) => {
          const on = us.dbl === i;
          return (
            <button key={i} type="button" onClick={() => act({ k: "dbl", p: on ? null : i })} className={`h-9 rounded-md border px-3 text-[13px] font-semibold ${on ? "border-foreground bg-foreground text-background" : "border-border"}`}>
              {lastOf(them.inp.pl[i]!.n)} <span className={on ? "" : "text-muted-foreground"}>{them.st[i]![2]}</span>
            </button>
          );
        })}
      </div>
      <p className="mt-1.5 text-[11px] leading-snug text-muted-foreground">Doubling makes his shots harder and forces turnovers. The other four get slightly better looks.</p>
      <button type="button" onClick={() => act({ k: "foul", v: !us.foulLate })} className="mt-3 flex w-full items-center justify-between border-t border-border pt-3 text-left">
        <span className="text-[13px]">Foul on purpose when you're behind late</span>
        <Flag tone={us.foulLate ? "good" : undefined}>{us.foulLate ? "Yes" : "No"}</Flag>
      </button>
    </div>
  );
}

/** Tonight's lean for tempo and threes, and who takes their man (new look). */
function Matchup({ live, act, threat }: { live: Live; act: (a: CoachAct) => void; threat: number[] }) {
  const us = live.sim.sides[live.me];
  const them = live.sim.sides[live.opp];
  const [picked, setPicked] = useState<number | null>(null);
  const man = [picked, us.guard?.on, threat[0]].find((i) => i !== null && i !== undefined && them.on.includes(i))!;
  const name = (side: typeof us, i: number) => lastOf(side.inp.pl[i]!.n);
  const lean = live.sim.lean(live.me);
  const takers = live.sim.takers(live.me, man);
  const set = us.guard && us.guard.on === man && us.on.includes(us.guard.d) ? us.guard.d : null;
  const chip = (on: boolean) => `h-9 rounded-md border px-3 text-[13px] font-semibold ${on ? "border-foreground bg-foreground text-background" : "border-border"}`;
  return (
    <>
      <p className="mt-2 text-[11px] leading-snug text-muted-foreground">
        {lean.pace > 0.25 ? "You're quicker. Run on them." : lean.pace < -0.25 ? "They run. Slow it down." : "Nobody has the legs tonight."} {lean.three > 0.25 ? "Let it fly from three." : lean.three < -0.25 ? "They guard the line. Go inside." : "Threes are a coin flip."}
      </p>
      <div className="mt-4 text-[12px] font-semibold">Who takes {name(them, man)}?</div>
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        {threat.slice(0, 3).map((i) => (
          <button key={i} type="button" onClick={() => setPicked(i)} className={`h-8 rounded-full px-3 text-[12px] font-semibold ${i === man ? "bg-surface-2" : "text-muted-foreground"}`}>
            {name(them, i)} {them.st[i]![2]}
          </button>
        ))}
      </div>
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        <button type="button" onClick={() => act({ k: "guard", to: null })} className={chip(set === null)}>
          By position
        </button>
        {us.on.map((d) => (
          <button key={d} type="button" onClick={() => act({ k: "guard", to: { d, on: man } })} className={chip(set === d)}>
            {name(us, d)}
            {d === takers[0]?.d && takers[0].v > 0.025 ? <span className={set === d ? "" : "text-success"}> · best fit</span> : null}
          </button>
        ))}
      </div>
      <p className="mt-1.5 text-[11px] leading-snug text-muted-foreground">A good defender near his size takes the most off him. Whoever takes him tires sooner and fouls more.</p>
    </>
  );
}

function LiveBox({ live }: { live: Live }) {
  const [side, setSide] = useState<0 | 1>(live.me);
  const s = live.sim.sides[side];
  const rows = s.st
    .map((r, i) => ({ r, i }))
    .filter((x) => x.r[1]! > 0)
    .sort((a, b) => b.r[2]! - a.r[2]! || b.r[1]! - a.r[1]!);
  const team = (k: 0 | 1) => live.save.teams[k === 0 ? live.g.h : live.g.a]!.n;
  return (
    <div>
      <Segmented
        value={String(side) as "0" | "1"}
        onChange={(v) => setSide(Number(v) as 0 | 1)}
        options={[
          { v: String(live.me) as "0" | "1", label: team(live.me) },
          { v: String(live.opp) as "0" | "1", label: team(live.opp) },
        ]}
      />
      <div className="mt-2 flex gap-1 text-[11px] text-muted-foreground">
        <span className="flex-1">Player</span>
        {["Min", "Pts", "Reb", "Ast", "FG", "+/-"].map((h) => (
          <span key={h} className={`${h === "FG" ? "w-11" : "w-8"} text-right`}>
            {h}
          </span>
        ))}
      </div>
      <ul className="nb-list">
        {rows.map(({ r, i }) => (
          <li key={i} className="flex items-center gap-1 py-1.5 text-xs tabular-nums">
            <span className={`min-w-0 flex-1 truncate text-sm ${s.on.includes(i) ? "font-semibold" : "text-muted-foreground"}`}>{lastOf(s.inp.pl[i]!.n)}</span>
            <span className="w-8 text-right text-muted-foreground">{Math.round(r[1]! / 60)}</span>
            <span className="nb-num w-8 text-right text-base">{r[2]}</span>
            <span className="w-8 text-right">{r[9]! + r[10]!}</span>
            <span className="w-8 text-right">{r[11]}</span>
            <span className="w-11 text-right text-muted-foreground">
              {r[3]}-{r[4]}
            </span>
            <span className={`w-8 text-right ${r[16]! > 0 ? "text-success" : r[16]! < 0 ? "text-destructive" : "text-muted-foreground"}`}>{r[16]! > 0 ? `+${r[16]}` : r[16]}</span>
          </li>
        ))}
      </ul>
      <p className="mt-1.5 text-[11px] text-muted-foreground">Players on the floor are in bold.</p>
    </div>
  );
}

function Final({ live, notes, openBox, onClose }: { live: Live; notes: string[]; openBox: () => void; onClose: () => void }) {
  const us = live.sim.sides[live.me];
  const them = live.sim.sides[live.opp];
  const won = us.score > them.score;
  const best = (s: typeof us) =>
    s.st
      .map((r, i) => ({ p: s.inp.pl[i]!, r, v: r[2]! + (r[9]! + r[10]!) * 0.8 + r[11]! * 1.1 + (r[12]! + r[13]!) * 1.5 }))
      .sort((a, b) => b.v - a.v)
      .slice(0, 2);
  return (
    <div className="pt-5">
      <div className="font-display text-5xl leading-none" style={{ color: won ? "var(--success)" : "var(--destructive)" }}>
        {won ? "Win" : "Loss"}
      </div>
      {notes.length > 0 && (
        <ul className="mt-3 space-y-1.5 text-[15px] leading-snug">
          {notes.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      )}
      <ul className="nb-list mt-4">
        {[...best(us), ...best(them)].map(({ p, r }) => (
          <li key={p.id} className="flex items-center gap-2.5 py-2">
            <img src={faceUrl(p)} alt="" className="h-9 w-9 shrink-0 rounded-full bg-surface-2 object-cover" onError={(e) => (e.currentTarget.style.visibility = "hidden")} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold">{p.n}</span>
              <span className="block text-[11px] text-muted-foreground">
                {r[9]! + r[10]!} rebounds, {r[11]} assists, {r[3]}-{r[4]} shooting
              </span>
            </span>
            <span className="nb-num text-3xl">{r[2]}</span>
          </li>
        ))}
      </ul>
      <div className="mt-5 space-y-2">
        <NbCta onClick={onClose}>Back to Home</NbCta>
        <Ghost className="w-full" onClick={openBox}>
          Full box score
        </Ghost>
      </div>
    </div>
  );
}
