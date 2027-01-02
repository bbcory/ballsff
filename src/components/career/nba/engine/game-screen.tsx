/**
 * Career · Basketball — playing one career game. The engine carries the game to each of his stretches
 * (lib/career/nba/engine/game.ts), he plays them on the same 3D court as every other basketball game with the
 * buttons belonging to his one player, and the finished game is handed back as a GameResult.
 * Leaving before the end counts for nothing (the shared screen asks first).
 */
import { called } from "@/lib/rebuild/called";
import { STILL } from "@/components/rebuild/gameday/pregame/leaves";
import { AfterShow, EndScore } from "@/components/rebuild/nba/gameday/after-show";
import { letter } from "../../bits";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { GameResult } from "@/lib/career/contract";
import { sinceWords } from "@/lib/career/nba/engine/shifts";
import { dropNight, keepNight, keptNight, nightOf, reopen } from "@/lib/career/nba/engine/night";
import { CareerGame, LEVEL_MINUTES, type Scene } from "@/lib/career/nba/engine/game";
import { ABILITY_NAME, SKILL as CAREER_SLICES } from "@/lib/career/nba/engine/slices";
import { groundArt, TakeoverCall, TakeoverMeter } from "../../takeover";
import { BADGE_BY_ID } from "@/lib/career/nba/engine/badges";
import { BX } from "@/lib/rebuild/nba/types";
import { SIG_TRIPS } from "@/lib/rebuild/nba/play/career";
import { storyIn, withWatched } from "@/lib/career/nba/tale/floor";
import { meId } from "@/lib/career/nba/world/ratings";
import { asThemselves, theirWay } from "@/lib/career/tale/cast";
import type { Note } from "@/lib/career/nba/engine/grade";
import { CALLS, type HoopSim } from "@/lib/rebuild/nba/play/sim";
import { GameScreen, isPaused, usePause } from "@/components/rebuild/gameday/sideways";
import { hoopSfx, setGameSound, sfx } from "@/components/rebuild/gameday/sound";
import { soundKept } from "@/lib/buzz";
import { stretchEnd } from "./stretch-sound";
import type { CourtKit } from "@/components/rebuild/nba/gameday/court3d";
import { flowOn, guardOn, playsOn, readOn, stuntsOn } from "@/components/rebuild/nba/gameday/arcade-hud";
import { arcadeOn } from "@/lib/rebuild/arcade";
import { CT } from "@/lib/rebuild/nba/play/court";
import { NbaPractice, type OnlineGame, type Pad } from "@/components/rebuild/nba/gameday/practice";
import { LEVEL_EASE, readHoopPrefs } from "@/components/rebuild/nba/gameday/prefs";
import type { GameScreenProps } from "../../slots";
import { BenchOver, benchPlays, benchSeconds } from "./bench-over";
import { CutOver, type CutWords } from "./cut-over";
import { lastHorn, LOOK, looked, runOn, until } from "./last-look";
import { small } from "@/components/rebuild/gameday/small";
import { readFor, saidTwice, standing } from "@/components/rebuild/gameday/read-time";

const STEP = 1 / 60;
const Q = ["first", "second", "third", "fourth"];
const qName = (per: number) => (per >= 4 ? (per > 4 ? `overtime ${per - 3}` : "overtime") : `the ${Q[per]}`);
const clock = (s: number) => `${Math.floor(Math.ceil(s) / 60)}:${String(Math.ceil(s) % 60).padStart(2, "0")}`;

/** A thumb that was still on SHOOT as the horn went doesn't tap the end away (ms). */
const STILL_ON_IT = 400;
/** (Pause stays.) */
const SHUT = '.nbp-arcade button:not([aria-label="Pause"]) { opacity: .35; pointer-events: none }';
const OVER = '.nbp-arcade :is([aria-label="Call for the ball"], [aria-label="Set a screen"], .nbp-shoot, [aria-label="Switch player"], [aria-label="Dribble move"], .nbp-you) { visibility: hidden }';

/** "bench" = he is sitting and the game goes by; "ready" = he is about to play. */
/** "cut" = the ball is dead and there is something to see. */
/** "end" = it is over and in the books: seen for a moment before the card, unless he taps it away. */
type Stage = "bench" | "ready" | "play" | "cut" | "end" | "walk" | "final";

export function CareerHoopGame({ ask, onDone, onQuit }: GameScreenProps) {
  const ref = useRef<CareerGame | null>(null);
  const [stage, setStage] = useState<Stage | null>(null);
  const [n, setN] = useState(0);
  const [note, setNote] = useState<Note | null>(null);
  const [offense, setOffense] = useState(false);
  /** His stretch is over and the floor is still looked at: the buttons are dimmed. */
  const [shut, setShut] = useState(false);
  /** The coach has just left him in past his usual time. */
  const [word, setWord] = useState<{ n: number; text: string } | null>(null);
  // (Arcade: a word goes as soon as the ball crosses half court: it was about the end it was said at.)
  const saidAt = useRef({ n: NaN, far: false });
  const [left, setLeft] = useState(NaN);
  const [badge, setBadge] = useState<{ n: number; name: string; sig: boolean } | null>(null);
  /** The signature ability's charge (0…100), whether it is lit, and whether the defense is keying on him. */
  const [heat, setHeat] = useState({ v: 0, lit: false, keyed: false, ready: false, trips: 0, sig: ask.player.sig });
  /** His takeover as the screen draws it: its emblem, its name and what it does. */
  const own = useMemo(() => {
    const slices = CAREER_SLICES;
    const s = slices.find((x) => [x.main, x.alt?.main, x.alt?.pure].some((a) => a && a.id === heat.sig));
    const a = s && [s.main, s.alt?.main, s.alt?.pure].find((x) => x && x.id === heat.sig);
    return s && a ? { ...a, i: slices.indexOf(s) } : null;
  }, [heat.sig]);
  const ownNow = useRef(own);
  ownNow.current = own;
  const stretchN = useRef(0);
  /** A kept night being played again: how far along, in percent. */
  const [back, setBack] = useState<number | null>(null);
  const keptAt = useRef("");
  /** How far along the bench scene is, and whether the 3D bench is being drawn behind it (null: not known yet, so nothing has started). */
  const benchU = useRef(0);
  const [onBench, setOnBench] = useState<boolean | null>(null);
  const [result, setResult] = useState<GameResult | null>(null);
  const last = useRef<HoopSim | null>(null);
  const horn = useRef<(ReturnType<typeof lastHorn> & { sim: HoopSim; at: number }) | null>(null);
  const kits = useMemo<[CourtKit, CourtKit]>(() => {
    const kit = (s: typeof ask.us): CourtKit => ({ c: s.c, c2: s.c2, ab: s.ab, city: s.name, name: s.name });
    return ask.home ? [kit(ask.us), kit(ask.them)] : [kit(ask.them), kit(ask.us)];
  }, [ask]);

  // (Basketball's own Sound switch: no court may have been up yet to say it.)
  useEffect(() => setGameSound(soundKept("hoops")), []);
  useEffect(() => {
    if (ref.current) return;
    const lv = LEVEL_EASE[readHoopPrefs().level];
    const fresh = () => new CareerGame(arcadeOn() ? theirWay(asThemselves(ask)) : ask, { ease: lv.ease, cpu: lv.cpu, ...(arcadeOn() ? { arcade: true, byFt: true, sharp: true, gold: true, marks: 2 as const, shifts: true, trips: true, flow: flowOn(), plays: playsOn(), stunts: stuntsOn(), guard: guardOn(), read: readOn(), thief: 2 as const } : {}) });
    // This game was being played when the app closed (or was left): on with it, as it was asked for then.
    const show = (game: CareerGame) => {
      ref.current = game;
      const on = !!game.hoop;
      if (!on && game.eng.done) setResult(game.result());
      // (Reopened partway through a stretch: the bench he came from has been seen.)
      setStage(game.bench && !game.nowShows().midway ? "bench" : on ? "ready" : "final");
    };
    const start = () => {
      const game = fresh();
      game.carry();
      show(game);
    };
    const kept = keptNight(nightOf(ask));
    if (!kept) return start();
    // In slices, so a slow phone goes on drawing while the night is played again.
    const total = kept.log.reduce((a, e) => a + (e[0] === "steps" ? e[1] : 0), 0);
    const work = reopen(kept, () => new CareerGame(kept.ask, kept.tune));
    let timer = 0;
    const slice = () => {
      const t0 = performance.now();
      let r = work.next();
      while (!r.done && performance.now() - t0 < 30) r = work.next();
      if (!r.done) {
        setBack(Math.min(99, Math.round((100 * r.value) / Math.max(1, total))));
        timer = window.setTimeout(slice, 0);
        return;
      }
      setBack(null);
      if (!r.value) return void (dropNight(nightOf(ask)), start());
      if (kept.log.some((e) => e[0] !== "carry")) stretchN.current = Math.max(1, kept.log.filter((e) => e[0] === "settle").length);
      show(r.value);
    };
    setBack(0);
    timer = window.setTimeout(slice, 30);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const game = ref.current;
  if (game?.hoop) last.current = game.hoop;

  /** What is being shown while the ball is dead, and how far along it is (seconds). */
  const [cut, setCut] = useState<(CutWords & { n: number; other?: string }) | null>(null);
  const cutT = useRef(0);
  const cutN = useRef(0);
  const show = useCallback((s: Scene | { k: "break"; q: number }) => {
    const g = ref.current;
    if (!g) return;
    const words: CutWords & { other?: string } =
      s.k === "break"
        ? { k: "break", title: s.q > 4 ? "End of overtime" : s.q === 2 ? "Halftime" : `End of the ${Q[s.q - 1]}`, text: `${ask.us.ab} ${g.hoop?.score[g.side] ?? 0}, ${ask.them.ab} ${g.hoop?.score[1 - g.side] ?? 0}` }
        : s.k === "timeout"
          ? { k: "timeout", title: `Timeout, ${s.ours ? ask.us.name : ask.them.name}`, text: s.text, small: `Timeouts left: ${ask.us.ab} ${s.left[0]}, ${ask.them.ab} ${s.left[1]}` }
          : { k: s.k, title: s.k === "out" ? `${s.name} is in for you` : `You're in for ${s.name}`, text: s.k === "out" ? s.text : `${clock(g.now?.from ?? 0)} left in ${qName(g.now?.per ?? 0)}`, other: s.id };
    cutT.current = 0;
    setOnBench(null);
    setCut({ ...words, n: ++cutN.current });
    setStage("cut");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** His last home game (ask.lastHome): the walk off, once, before the last card. The object stays, so its last picture does behind the card. */
  const [leaves, setLeaves] = useState<OnlineGame["leaves"]>();
  const leftAt = useRef(0);
  const overNow = () => {
    const g = ref.current;
    if (!ask.lastHome || !arcadeOn() || leaves || !g || !last.current) return setStage("final");
    setLeaves({ id: g.id, him: () => (g.eng.sides[g.side].inp.pl.some((p) => p.id === g.id) ? g.playerOf(g.id) : undefined), done: () => setStage((s) => (s === "walk" ? "final" : s)) });
    leftAt.current = performance.now();
    setStage("walk");
  };

  const move = useCallback((on: boolean) => {
    const g = ref.current;
    if (!g) return;
    keepNight(nightOf(ask), g);
    if (!on) setResult(g.result());
    benchU.current = 0;
    setShut(false);
    setOnBench(null);
    // (The second trip of a pair follows straight on: no page between them.)
    const goesOn = on && !!g.now?.on;
    if (goesOn) (setNote(null), setBadge(null), setWord(g.word), stretchN.current++);
    setStage(g.bench ? "bench" : goesOn ? "play" : on ? "ready" : "final");
    setN((v) => v + 1);
  }, []);

  // The night is over and the last horn was never heard (it ended without him on the floor): it sounds with the result.
  useEffect(() => {
    if (stage === "final" && !horn.current && arcadeOn()) hoopSfx.horn();
  }, [stage]);

  /** The opening tip (arcade): its words are read while the floor stands ready, then the night begins by itself. */
  const goNow = useRef<(() => void) | null>(null);
  const said = useRef(new Map<string, number>());
  const read = useRef(0);
  /** What there is to say before the tip, and whether the scene before it has said it already: then the game goes straight on, without a card. */
  const tipWords = useRef("");
  const told = useRef(false);
  /** The floor has been drawn, and the scene before the game (if there is one) is over. */
  const [floor, setFloor] = useState(false);
  const shown = useMemo<OnlineGame | null>(() => {
    const sim = last.current;
    if (!game || !sim) return null;
    const team = game.side;
    const mine = () => {
      const me = sim.me();
      return { me, has: !!me && sim.ball.state === "held" && sim.ball.holder === me.i };
    };
    const pad: Pad = {
      stick: (dx, dy) => sim.stick(team, dx, dy),
      // Off the ball the big button sends him to set a screen; with it (or a loose ball) it shoots (or jumps).
      shootDown: () => (mine().has || sim.loose() || sim.phase === "ft" ? sim.shootDown(team) : sim.call(team, CALLS.pick)),
      shootUp: () => sim.shootUp(team),
      pass: (to = -1) => (mine().has ? sim.pass(team, to) : sim.call(team, CALLS.ball)),
      dribble: (kind, lr) => (mine().has ? sim.dribble(team, kind, lr) : sim.call(team, CALLS.cut)),
      callPlay: (p) => sim.callPlay(team, p),
      contest: () => sim.contest(team),
      steal: () => sim.steal(team),
      // (The arcade game: leave his man and take the one with the ball.)
      swap: () => (sim.arc ? sim.swap(team) : undefined),
      take: () => undefined,
      callCover: () => undefined,
    };
    let acc = 0;
    let after = -1;
    let more = false;
    /** The stretch is over: from here on his thumb does nothing. */
    let closed = false;
    let ended = 0;
    // (A trip that follows straight on: the men stand until the camera has come round to their basket.)
    let hold = game.now?.on ? COMES_ROUND : 0;
    let seen = game.grader.notes.length;
    let seenEv = sim.events.length;
    const hasSig = !!ask.player.sig;
    return {
      sim,
      team,
      pad: until(() => closed, pad),
      kits,
      quiet: true,
      alone: true,
      leaving: "You can leave. Play this game again and it goes on from here.",
      opening: ask.mode !== "moments" && game.carried && game.carried.from[0] + game.carried.from[1] === 0 ? { key: `${ask.seed}:${ask.us.ab}:${ask.them.ab}`, quarter: game.plen, words: { of: () => ({ id: game.id, text: tipWords.current, call: `${ask.player.num ? `#${ask.player.num} ` : ""}${ask.player.last}` }), said: () => void (told.current = true) } } : undefined,
      note: ask.stakes ?? (ask.mode === "moments" ? "Moments" : "Career game"),
      final: () => sim.final(),
      under: () => (ownNow.current && sim.n < sim.sigUntil ? (groundArt(ownNow.current.icon, ownNow.current.i) ?? null) : null),
      ending: () => (horn.current?.sim === sim ? horn.current : null),
      career: () => {
        const { me, has } = mine();
        if (!me || horn.current?.sim === sim) return { big: "", top: "", low: "", cards: false };
        if (me.side === 1) return { big: sim.arc ? "BLOCK" : "CONTEST", top: "STEAL", low: sim.arc && sim.handler()?.man !== me.i ? "TAKE" : "", cards: false };
        if (sim.phase === "ft") return { big: "SHOOT", top: "", low: "", cards: false };
        return has ? { big: "SHOOT", top: "PASS", low: "MOVE", cards: ask.trust >= 55 } : { big: "SCREEN", top: "CALL", low: "CUT", cards: false };
      },
      frame(dt, there) {
        if (there) setFloor(true);
        if (goNow.current && there && !isPaused() && (told.current || (read.current -= Math.min(dt, 0.1)) <= 0)) return goNow.current();
        if (stage === "end" && !isPaused()) {
          for (acc = Math.min(acc + dt, 6 * STEP); acc >= STEP; acc -= STEP) runOn(sim);
          if ((ended += dt) >= (horn.current?.secs ?? 0)) overNow();
          return;
        }
        if (stage !== "play" || isPaused()) return;
        if (after >= 0) {
          // The stretch is over and in the books: let the last play breathe, then hand the game back to the engine.
          after += dt;
          for (acc = Math.min(acc + dt, 6 * STEP); acc >= STEP; acc -= STEP) runOn(sim);
          if (!looked(sim, after)) return;
          after = -99;
          move(more);
          return;
        }
        if (game.hoop !== sim) return;
        if (after < -1) return;
        if (hold > 0) {
          setWord((was) => (was?.n === game.word?.n ? was : game.word));
          hold -= Math.min(dt, 0.1);
          return;
        }
        acc += dt;
        let k = 0;
        while (acc >= STEP && k++ < 6) {
          acc -= STEP;
          const over = game.tick();
          if (game.coach && game.scene) return show(game.scene);
          if (over) {
            // The end of a quarter is seen too, unless it is the end of the night.
            if (game.coach && sim.phase === "final" && !(sim.q >= 4 && sim.score[0] !== sim.score[1])) return show({ k: "break", q: sim.q });
            after = game.coach && !sim.me() ? LOOK : 0;
            closed = true;
            setShut(true);
            game.settle();
            more = game.carry();
            // (His trips are short and often end with nothing called: the referee's whistle hands the floor back.)
            if (stretchEnd(sim, more, !!game.now?.on)) sfx.whistle();
            if (!more && arcadeOn() && sim.me()) {
              // The last horn: the result first, then how they take it.
              const r = game.result();
              setResult(r);
              const best = Math.max(...game.eng.sides[game.side].st.map((l) => l[BX.pts] ?? 0));
              horn.current = { sim, at: performance.now(), ...lastHorn(sim, [game.eng.sides[0].score, game.eng.sides[1].score], !!ask.big, { id: game.id, led: (r.stats["pts"] ?? 0) >= best }) };
              after = -99;
              setStage("end");
              return;
            }
            break;
          }
        }
        if (acc > STEP) acc = 0;
        // Written down at every change of possession.
        if (game.hoop === sim && `${sim.trips}:${sim.offTeam}` !== keptAt.current) (keptAt.current = `${sim.trips}:${sim.offTeam}`), keepNight(nightOf(ask), game);
        setWord((was) => (was?.n === game.word?.n ? was : game.word));
        if (game.word) {
          const far = sim.ball.y > CT.half;
          if (saidAt.current.n !== game.word.n) saidAt.current = { n: game.word.n, far };
          // (The story's own line, n -1e6, is about nobody's end: it stays its few seconds.)
          else if (far !== saidAt.current.far && game.word.n !== -1e6) setLeft(game.word.n);
        }
        const me = sim.me();
        setOffense(!!me && me.side === 0 && sim.phase === "live");
        for (; seenEv < sim.events.length; seenEv++) {
          const ev = sim.events[seenEv]!;
          if (ev.k === "badge" && me && ev.e === me.i) setBadge({ n: ev.n, name: ABILITY_NAME.get(ev.id) ?? BADGE_BY_ID.get(ev.id)?.name ?? ev.id, sig: ev.id === me.pl.cx?.sig });
        }
        const lit = sim.n < sim.sigUntil;
        // (With the tap it lasts for trips, without it for seconds.)
        const trips = Math.ceil(sim.sigLeft / 2);
        const v = hasSig ? Math.round(lit ? (sim.sigLeft > 0 ? (sim.sigLeft / SIG_TRIPS) * 100 : ((sim.sigUntil - sim.n) / (25 * 60)) * 100) : sim.sigHeat) : 0;
        const ready = hasSig && sim.sigReady;
        // (He may have two, and they take turns.)
        const sig = me?.pl.cx?.sig;
        const keyed = sim.attention() > 0.45;
        setHeat((was) => (was.v === v && was.lit === lit && was.keyed === keyed && was.ready === ready && was.trips === trips && (!sig || was.sig === sig) ? was : { v, lit, keyed, ready, trips, sig: sig ?? was.sig }));
        const notes = game.grader.notes;
        if (notes.length > seen) {
          seen = notes.length;
          // (The same small word twice a game at most: the grade counts it either way.)
          const last = notes[notes.length - 1]!;
          if (saidTwice(said.current, last.t)) setNote(last);
        }
      },
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game, stage, n, kits]);

  // (Arcade: one box at a time, at the top beside the scoreboard, never across the floor. The newest has it.)
  const [newest, setNewest] = useState<"note" | "word" | "badge">("word");
  useEffect(() => void (note && setNewest("note")), [note?.n]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => void (word && setNewest("word")), [word?.n]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => void (badge && !badge.sig && setNewest("badge")), [badge?.n]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!game || !stage)
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-background text-sm font-semibold text-muted-foreground" role="status">
        {back === null ? null : `Getting your game back… ${back}%`}
      </div>
    );
  const {
    score: [us, them],
    line,
    midway,
    clock: floorLeft,
  } = game.nowShows();
  const w = game.now;
  const c = game.carried;
  const benchPts = c ? sinceWords(ask.us.ab, c.to[game.side] - c.from[game.side], ask.them.ab, c.to[1 - game.side]! - c.from[1 - game.side]!) : null;
  const go = () => {
    setNote(null);
    setBadge(null);
    setWord(null);
    stretchN.current++;
    setStage("play");
  };
  /** The scene is over, or he tapped it away: on with whatever comes next. */
  const cutDone = () => {
    const h = game.hoop;
    game.scene = null;
    setCut(null);
    if (h && (!h.me() || h.phase === "final")) {
      game.settle();
      move(game.carry());
    } else setStage("play");
  };
  const tip = stage === "ready" && !!w && arcadeOn() && stretchN.current === 0 && us + them === 0 && !!shown;
  const tipText = w ? `${w.note}${game.coach ? ` ${planLine(ask, game.coach.minutes())}` : ""}${game.coach && own ? ` The meter at the top right is your takeover, ${own.name}: tap it when it is full.` : ""}` : "";
  tipWords.current = tip ? tipText : "";
  if (tip && !goNow.current) read.current = Math.min(12, readFor(tipText));
  goNow.current = tip ? go : null;
  const checkIn = () => {
    go();
    if (game.scene?.k === "in") show(game.scene);
  };
  const simShift = () => {
    game.simShift();
    move(game.carry());
  };
  const stats = `${line.pts} pts · ${line.reb} reb · ${line.ast} ast · ${line.min} min${line.pf >= 3 ? ` · ${line.pf} fouls` : ""}`;
  const card =
    stage === "cut" && cut ? (
      <CutOver key={cut.n} cut={cut} live={onBench} tick={(t) => (cutT.current = t)} onDone={cutDone} />
    ) : stage === "bench" && game.bench ? (
      <BenchOver
        key={n}
        bench={game.bench}
        plen={game.plen}
        us={ask.us.ab}
        them={ask.them.ab}
        me={{ name: ask.player.last, line: `You: ${stats}`, next: w?.note ?? "" }}
        live={onBench}
        tick={(u) => (benchU.current = u)}
        onGo={() => (game.bench?.to ? checkIn() : overNow())}
        onSim={simShift}
        onLeave={onQuit}
      />
    ) : tip ? (!floor || told.current ? null : (
      <button type="button" onClick={go} className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-background/55 p-6 text-center" style={{ clipPath: "inset(56px 0 0 0)" }}>
        <span className="font-display text-6xl leading-none">{w!.title}</span>
        <span className="mt-3 block max-w-[46ch] text-[16px] font-semibold leading-snug">{tipText}</span>
      </button>
    )) : stage === "ready" && w && game.coach ? (
      <Card title={midway ? `${clock(floorLeft)} left in ${qName(w.per)}` : w.title} note={stretchN.current || !own ? w.note : `${w.note} The meter at the top right is your takeover, ${own.name}. It fills as you play well: tap it when it is full.`} us={ask.us.ab} them={ask.them.ab} score={[us, them]} line={stretchN.current ? stats : planLine(ask, game.coach.minutes())} go={stretchN.current ? "Keep playing" : "Take the floor"} onGo={go} alt="Sim my shift" onAlt={simShift} onLeave={onQuit} />
    ) : stage === "ready" && w ? (
      <Card
        title={midway ? `${clock(floorLeft)} left in ${qName(w.per)}` : w.title}
        note={[game.sat, stretchN.current > 0 && c && c.to[0] + c.to[1] > c.from[0] + c.from[1] ? benchPts : null, w.note].filter(Boolean).join(" ")}
        us={ask.us.ab}
        them={ask.them.ab}
        score={[us, them]}
        line={stats}
        go="Take the floor"
        onGo={go}
        alt="Sim the rest"
        onAlt={() => {
          game.simRest();
          move(false);
        }}
        onLeave={onQuit}
      />
    ) : stage === "end" ? (
      <>
        {/* (Nothing is left to press on the court.) */}
        <style>{OVER}</style>
        <button type="button" aria-label="Go on" onClick={() => performance.now() - (horn.current?.at ?? 0) > STILL_ON_IT && overNow()} className="absolute inset-0 z-20" />
      </>
    ) : stage === "walk" ? (
      <button type="button" aria-label="Go on" onClick={() => performance.now() - leftAt.current >= STILL && setStage("final")} className="absolute inset-0 z-20" />
    ) : stage === "final" && result ? (
      <AfterShow ms={leaves ? 60 : 1200} bare={!shown}><Final result={result} us={ask.us.ab} them={ask.them.ab} level={LEVEL_MINUTES[ask.level]} goals={ask.goals?.map((g) => g.t) ?? []} notes={game.grader.notes} sat={game.satPlain ? null : game.sat} onDone={() => (dropNight(nightOf(ask)), onDone({ ...withWatched(ask, game.eng, result), ...storyIn(ask, game.eng, meId(ask.player), result.story) }))} /></AfterShow>
    ) : null;
  const top = arcadeOn();
  const free = (k: "note" | "word" | "badge") => !top || (k === "word" ? newest === "word" || (newest === "badge" && !!badge?.sig) : newest === k);
  const at = (was: string) => `pointer-events-none absolute inset-x-0 ${top ? "top-[10px] flex justify-center text-center [text-wrap:balance]" : was}`;
  const fit = top ? { maxWidth: "min(240px, calc(100% - 500px))", lineHeight: 1.2 } : undefined;
  const hud = stage === "play" && shown && (
    <>
      {shut && <style>{SHUT}</style>}
      {note && free("note") && (
        <div key={`note${note.n}`} className={at("top-[58px] text-center")}>
          <span style={{ ...standing(note.t), ...fit }} className={`nbp-pop inline-block rounded-md bg-background/80 px-2.5 py-1 text-[12px] font-bold ${note.v > 0 ? "text-success" : "text-destructive"}`}>
            {note.v > 0 ? "+" : "−"} {note.t}
          </span>
        </div>
      )}
      {game.leaving && free("word") && (
        <div className={at("top-[58px] text-center")}>
          <span style={fit} className="inline-block rounded-md bg-background/85 px-2.5 py-1 text-[12px] font-semibold">{surname(game.leaving.name)} checking in for you at the next whistle</span>
        </div>
      )}
      {word && game.leaving === null && free("word") && !(top && left === word.n) && (
        <div key={`word${word.n}`} className={at("top-[118px] text-center")}>
          <span style={{ ...standing(word.text, 3.5), ...fit }} className="nbp-pop inline-block rounded-md bg-primary px-3 py-1.5 text-[13px] font-extrabold text-primary-foreground">{word.text}</span>
        </div>
      )}
      {/* (Over live play, so above the meter he just tapped: in the middle it stood on top of his own man.) */}
      {badge?.sig && own && (
        <div key={`badge${badge.n}`} className="pointer-events-none absolute top-[8px]" style={{ right: "calc(var(--side-r, 0px) + 8px)" }}>
          <TakeoverCall name={own.name} icon={own.icon} i={own.i} note={own.note} brief />
        </div>
      )}
      {badge && !(badge.sig && own) && free("badge") && (
        <div key={`badge${badge.n}`} className={at("top-[88px] flex justify-center")}>
          <span style={{ ...standing(badge.name), ...fit }} className={`nbp-pop inline-block rounded-md border border-primary bg-background/85 px-2.5 py-1 ${small("text-[11px]")} font-extrabold tracking-wide text-primary`}>{badge.name}</span>
        </div>
      )}
      {(own || heat.keyed) && (
        <div className="pointer-events-none absolute top-[58px] flex flex-col items-end gap-1" style={{ right: "calc(var(--side-r, 0px) + 8px)" }}>
          {/* (Not while the card that names it stands there: it lay over this.) */}
          {own && <div key={badge?.sig ? `on${badge.n}` : "meter"} className={badge?.sig ? "cr-meter-after" : undefined}><TakeoverMeter sport="hoops" name={own.name} icon={own.icon} i={own.i} fill={heat.v / 100} on={heat.lit} left={heat.trips ? `${heat.trips} ${heat.trips === 1 ? "trip" : "trips"}` : `${Math.ceil((heat.v / 100) * 25)} sec`} ready={heat.ready} onTap={() => shown.sim.takeOver()} /></div>}
          {heat.keyed && <div className={`rounded-md bg-background/80 px-1.5 py-1 ${small("text-[10px]")} font-bold text-warning`}>They're keying on you. Find the open man.</div>}
        </div>
      )}
      <button
        type="button"
        // (With swipes it is a thumb held still: thumb.ts.)
        hidden={!offense || (arcadeOn() && readHoopPrefs().moves === "swipe")}
        onPointerDown={() => shown.sim.call(game.side, CALLS.screen)}
        className={`absolute bottom-[196px] h-10 rounded-full border-2 border-foreground/60 bg-background/55 px-3 ${small("text-[11px]")} font-extrabold tracking-wide backdrop-blur active:bg-foreground active:text-background`}
        style={{ right: "calc(var(--side-r, 0px) + 30px)", touchAction: "none" }}
      >
        GET A SCREEN
      </button>
    </>
  );
  const b = stage === "bench" ? game.bench : null;
  const aside = b && {
    key: `${n}`,
    team: game.side,
    id: game.id,
    T: benchSeconds(b, game.plen),
    u: () => benchU.current,
    back: !!b.to,
    ...benchPlays(b, game.plen, game.side),
    seen: setOnBench,
  };
  const men = (id: string | undefined) => [...(last.current?.rosters[game.side] ?? [])].find((p) => p.id === id) ?? (game.eng.sides[game.side].inp.pl.some((p) => p.id === id) ? game.playerOf(id!) : undefined);
  const seenCut = cut && stage === "cut" ? { key: `cut${cut.n}`, k: cut.k, team: game.side, id: game.id, other: men(cut.other), t: () => cutT.current, seen: setOnBench } : null;
  if (!shown) return <GameScreen className="bg-background text-foreground">{card}</GameScreen>;
  return <NbaPractice onClose={onQuit} online={{ ...shown, ...(leaves ? { leaves } : {}), ...(aside ? { aside } : {}), ...(seenCut ? { cut: seenCut } : {}), waiting: () => (game.leaving && game.hoop ? { team: game.side, id: game.leaving.id } : null), over: card ?? hud ?? undefined, won: stage === "final" && !!result?.won }} />;
}

const surname = (n: string) => called(n, (x) => x.split(" ").slice(1).join(" ") || x);
/** What the coach has in mind for the night, for the first card. */
const planLine = (ask: GameScreenProps["ask"], plan: number) => `${ask.role.starter ? "Starting" : "Off the bench"}. The plan is about ${ask.role.mins ?? Math.round(plan)} minutes.`;

/** Seconds. */
const COMES_ROUND = 1.1;

function Card({ title, note, us, them, score, line, go, onGo, alt, onAlt, onLeave }: { title: string; note: string; us: string; them: string; score: [number, number]; line: string; go: string; onGo: () => void; alt: string; onAlt: () => void; onLeave: () => void }) {
  const pause = usePause(onLeave);
  return (
    <div className="absolute inset-0 z-20 flex items-center justify-center bg-background/70 p-3">
      <div className="w-[min(520px,94%)] border border-border bg-background p-4">
        <div className="text-center font-display text-2xl leading-none">{title}</div>
        <div className="mt-3 flex items-center justify-center gap-6">
          {[us, them].map((ab, t) => (
            <div key={ab + t} className="text-center">
              <div className="text-xs font-bold text-muted-foreground">{ab}</div>
              <div className={`font-display text-5xl leading-none tabular-nums ${score[t]! >= score[1 - t]! ? "" : "text-muted-foreground"}`}>{score[t]}</div>
            </div>
          ))}
        </div>
        <div className="mt-2 text-center text-[12px] font-semibold">{line}</div>
        {note && <p className="mt-2 text-center text-xs text-muted-foreground">{note}</p>}
        <div className="mt-3 flex gap-2">
          <button type="button" onClick={pause} className="h-11 border border-border px-3 text-sm font-semibold">
            Leave
          </button>
          <button type="button" onClick={onAlt} className="h-11 border border-border px-3 text-sm font-semibold">
            {alt}
          </button>
          <button type="button" onClick={onGo} className="h-11 flex-1 bg-primary text-sm font-semibold text-primary-foreground">
            {go}
          </button>
        </div>
      </div>
    </div>
  );
}

function Final({ result, us, them, level, goals, notes, sat, onDone }: { result: GameResult; us: string; them: string; level: number; goals: string[]; notes: Note[]; sat: string | null; onDone: () => void }) {
  const s = result.stats;
  // The three best and the two worst things he did, by what they were worth.
  const tally = new Map<string, { v: number; n: number }>();
  for (const x of notes) {
    const cur = tally.get(x.t) ?? { v: 0, n: 0 };
    tally.set(x.t, { v: cur.v + x.v, n: cur.n + 1 });
  }
  const rows = [...tally].map(([t, x]) => ({ t, ...x })).sort((a, b) => b.v - a.v);
  const good = rows.filter((r) => r.v > 0).slice(0, 3);
  const bad = rows.filter((r) => r.v < 0).slice(-2);
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-background/85 p-3 backdrop-blur-sm">
      <div className="max-h-full w-[min(540px,96%)] overflow-y-auto border border-border bg-background p-4" style={{ touchAction: "pan-y" }}>
        <div className="flex items-center justify-between gap-4">
          <div>
            <div className={`${small("text-[11px]")} font-semibold text-muted-foreground`}>{result.won ? "Win" : "Loss"} · Final</div>
            <div className="font-display text-4xl leading-none tabular-nums">
              <EndScore us={us} them={them} score={result.score} />
            </div>
          </div>
          <div className="text-center">
            <div className={`${small("text-[11px]")} font-semibold text-muted-foreground`}>Your grade</div>
            <div className="font-display text-5xl leading-none text-primary">{result.plays ? letter(result.grade) : "–"}</div>
          </div>
        </div>
        <div className="mt-3 grid grid-cols-6 gap-1 text-center">
          {[
            ["MIN", s["min"]],
            ["PTS", s["pts"]],
            ["REB", s["reb"]],
            ["AST", s["ast"]],
            ["STL", s["stl"]],
            ["BLK", s["blk"]],
          ].map(([k, v]) => (
            <div key={k as string} className="border border-border py-1.5">
              <div className="font-display text-2xl leading-none tabular-nums">{Math.round(Number(v ?? 0))}</div>
              <div className={`${small("text-[10px]")} font-semibold text-muted-foreground`}>{k}</div>
            </div>
          ))}
        </div>
        <div className={`mt-1.5 text-center ${small("text-[11px]")} text-muted-foreground`}>
          {s["fgm"]}/{s["fga"]} shots · {s["tpm"]}/{s["tpa"]} threes · {s["ftm"]}/{s["fta"]} free throws · {s["tov"]} {s["tov"] === 1 ? "turnover" : "turnovers"} · {s["pf"]} {s["pf"] === 1 ? "foul" : "fouls"} · of {level} minutes
        </div>
        {(good.length > 0 || bad.length > 0) && (
          <div className="mt-3 grid grid-cols-2 gap-3 text-[12px] leading-snug">
            <div>
              {good.map((r) => (
                <div key={r.t} className="truncate text-success">
                  + {r.t}
                  {r.n > 1 ? ` ×${r.n}` : ""}
                </div>
              ))}
            </div>
            <div>
              {bad.map((r) => (
                <div key={r.t} className="truncate text-destructive">
                  − {r.t}
                  {r.n > 1 ? ` ×${r.n}` : ""}
                </div>
              ))}
            </div>
          </div>
        )}
        {Object.keys(result.fired).length > 0 && (
          <div className="mt-2 text-[12px] text-muted-foreground">
            Badges that fired:{" "}
            {Object.entries(result.fired)
              .sort((a, b) => b[1] - a[1])
              .slice(0, 6)
              .map(([id, n]) => `${ABILITY_NAME.get(id) ?? BADGE_BY_ID.get(id)?.name ?? id}${n > 1 ? ` ×${n}` : ""}`)
              .join(" · ")}
          </div>
        )}
        {result.moments.length > 0 && <div className="mt-2 text-[12px] font-semibold">{result.moments.slice(0, 3).map((m) => m.text).join(" · ")}</div>}
        {goals.length > 0 && (
          <div className="mt-2 text-[12px]">
            {goals.map((g, i) => (
              <div key={g} className={result.goals?.[i] ? "text-success" : "text-muted-foreground"}>
                {result.goals?.[i] ? "Done" : "Missed"}: {g}
              </div>
            ))}
          </div>
        )}
        {sat && <div className="mt-2 text-[12px] text-muted-foreground">{sat}</div>}
        {/* (Always on the screen, however much there is to read above it.) */}
        <div className="sticky -bottom-4 -mx-4 -mb-4 mt-1 bg-background px-4 pb-4 pt-3">
          <button type="button" onClick={onDone} className="h-11 w-full bg-primary text-sm font-semibold text-primary-foreground">
            See what it earned you
          </button>
        </div>
      </div>
    </div>
  );
}
