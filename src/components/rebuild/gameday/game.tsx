/**
 * Jump In — a real game (site-admin testing, like the rest of Rebuild). You
 * play every offensive snap yourself on the field; fourth downs are your
 * decision; your coordinator runs the defense; the other team's drives come
 * back as one line each.
 *
 * The season engine stays the keeper of the game: each down you play is handed
 * to it as the offense's answer (sim.ts Played) and saved with the game before
 * anything else happens, so the clock, downs, score, stats, box score and
 * play list are exactly what a simulated game writes — and a game can't be
 * replayed. Leaving hands the rest to your coordinators.
 */
import { traded } from "@/lib/rebuild/play/shadow";
import { planOf } from "@/lib/rebuild/gameplan";
import { footHalf } from "./half";
import { HalfCard } from "./half-card";
import { drillLine } from "@/lib/rebuild/drill";
import { DrillEnd } from "./drill-end";
import { called as shownName, theTeams } from "@/lib/rebuild/called";
import { FourthBackdrop } from "./fourth-backdrop";
import { GameScreen } from "./sideways";
import { useEffect, useMemo, useRef, useState } from "react";
import { makeRng, mixSeed } from "@/lib/games/rng";
import { type Lineup } from "@/lib/rebuild/depth";
import { gameLineup } from "@/lib/rebuild/game-lineup";
import { spotlightMoment, spotlit } from "@/lib/rebuild/spotlight";
import type { Player } from "@/lib/rebuild/types";
import { answerCall, asks, completeCall, drives, finishCall, startCall, timeoutCall, twoMinute, type CallSession } from "@/lib/rebuild/live";
import { ALL_PLAYS, callFor, LOOK_NAME, type DefLook, type Play, type Slot } from "@/lib/rebuild/play/design";
import { COACH_CLOCK, asksForTwo } from "@/lib/rebuild/coach-clock";
import { getsOut, onTheClock } from "@/lib/rebuild/play/clock-coach";
import { pickOffPlay, quickChecks, suggestLooks, suggestPlays, type Situation } from "@/lib/rebuild/play/ai";
import { bookHeat, cleanHeat, startOf } from "@/lib/rebuild/play/arcade";
import { arcadeOn } from "@/lib/rebuild/arcade";
import { coachFront, frontWith } from "@/lib/rebuild/play/fronts";
import { formationsOn, menOf, runsForms } from "@/lib/rebuild/play/men";
import { onsideGood, puntNet } from "@/lib/rebuild/play/kick";
import { PlaySim, type PlayResult } from "@/lib/rebuild/play/sim";
import { depthOf, rosterOf, ROUND_NAME, weekLabel, type RebuildSave } from "@/lib/rebuild/season";
import { encodeOff, encodePlayed, type Answer, type DefPlay, type PlayLog } from "@/lib/rebuild/sim";
import { GRIP, WET_WORD } from "@/lib/rebuild/play/weather";
import { offStyle } from "@/lib/rebuild/play/style";
import { TwoChoice } from "./two-choice";
import { TwoMinute } from "./two-minute";
import { kitFor, kitForDefense } from "./draw";
import { PlayField, type FieldPhase } from "./play-field";
import { easeFor, JumpSettings, moveOn, sidesMode, starsIn, startRole, useJumpPrefs } from "./prefs";
import { KickMeter } from "./kick-meter";
import { KickoffByHand } from "./kickoff-by-hand";
import { ReturnByHand } from "./return-by-hand";
import { RETURN_HAND } from "@/lib/rebuild/play/return-hand";
import { kickPrefs, takes } from "@/lib/rebuild/play/kick-prefs";
import { fieldGoal, KICK_HAND, KICKOFF_HAND, punt, XP_YARDS } from "@/lib/rebuild/play/kick-hand";
import { fgWord, puntWord, xpWord } from "@/lib/career/nfl/engine/my-kick";
import { ScoreBug } from "./hud";
import { CallSheet, DefenseSheet, LookStrip, PlayStrip, SUGGESTED, type Calling } from "./call-sheet";
import { nextDefRole, takeRole } from "./calls";
import { DefenseBar, LineBar, MotionTell, type Tray } from "./line-bar";
import { ResultBanner, tryWord } from "./banner";
import { TouchdownStrip } from "./td-strip";
import { FinalScreen } from "./final";

type Update = (fn: (s: RebuildSave) => void) => void;

const clockText = (t: number) => `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
/** A lineup as it plays in a Spotlight moment (lib/rebuild/spotlight.ts): the same players, the ones who have earned it lifted. */
function litLineup(l: Lineup): Lineup {
  const out: Record<string, unknown> = { ...l };
  for (const [k, v] of Object.entries(l)) {
    if (Array.isArray(v)) out[k] = v.map((p: Player) => spotlit(p));
    else if (v && typeof v === "object" && "a" in v && "n" in v) out[k] = spotlit(v as Player);
  }
  return out as unknown as Lineup;
}

const qText = (q: number) => (q >= 5 ? "OT" : `Q${q}`);
const ord = (d: number) => (d === 1 ? "1st" : d === 2 ? "2nd" : d === 3 ? "3rd" : "4th");
const spot = (yl: number) => (yl === 50 ? "the 50" : yl < 50 ? `own ${yl}` : `opp ${100 - yl}`);
const lastName = (n: string) => shownName(n, (x) => x.split(" ").slice(1).join(" ") || x);
const lookOf = (d: DefPlay | null | undefined): DefLook => (!d ? "zone" : d.pres === "blitz" ? "blitz" : d.cov);


/** What happened between two of your snaps, one line each. */
function sideline(save: RebuildSave, s: CallSession, plays: PlayLog[]): string[] {
  const them = save.teams[s.side === 0 ? s.g.a : s.g.h];
  const out: string[] = [];
  plays.forEach((p, i) => {
    if (p.o !== s.side || !["fg", "fgx", "punt", "xp", "xpx", "two", "twox", "safety", "turnover"].includes(p.k)) return;
    // (New look: a try after a score nobody else mentions says whose it was. Two kickers' lines alike read as one said twice.)
    const before = arcadeOn() && (p.k === "xp" || p.k === "xpx" || p.k === "two" || p.k === "twox") ? plays[i - 1] : undefined;
    const how = !before ? "" : before.k === "ko" || before.k === "punt" ? "Return touchdown. " : before.o !== s.side ? "Your defense scored. " : "";
    out.push(how + p.txt);
  });
  const all = drives(plays);
  // Their drive isn't over when the next thing you do is play defense on it.
  const going = s.game.waiting?.kind === "def";
  all.forEach((d, i) => {
    if (d.o === s.side || d.plays <= 0) return;
    const n = `${d.plays} ${d.plays === 1 ? "play" : "plays"}, ${d.yards} yards`;
    out.push(going && i === all.length - 1 && d.result === "End of half" ? `${them?.ab} drive so far: ${n}.` : `${them?.ab} drive: ${n}. ${d.result}.`);
  });
  return out;
}

export function JumpInGame({
  save,
  update,
  onClose,
  openBox,
  exhibition,
}: {
  save: RebuildSave;
  update: Update;
  onClose: () => void;
  openBox: (id: string) => void;
  /** A one-off game with no franchise behind it: nothing is saved, and the end screen offers another one. */
  exhibition?: { onAgain: () => void; /** The game reached its final whistle (not left early). */ onFinished?: () => void } | undefined;
}) {
  const ref = useRef<CallSession | null>(null);
  const finished = useRef(false);
  const [, setTick] = useState(0);
  const [done, setDone] = useState(false);
  /** The play called for this down (changes at the line happen on the field itself, see line-bar.tsx). */
  const [play, setPlay] = useState<Play>(ALL_PLAYS[0] as Play);
  /** Every down starts on the strip of suggested plays; the whole book opens from it. */
  const [sheet, setSheet] = useState<Calling>("strip");
  /** What's open above the bar at the line, and whose route is being changed. */
  const [tray, setTray] = useState<Tray>(null);
  const [picked, setPicked] = useState<Slot | null>(null);
  /** Counts changes at the line, so the bar and the drawings follow. */
  const [lineN, setLineN] = useState(0);
  /** Fourth down: the kick you're taking on the meter. */
  const [kicking, setKicking] = useState<"fg" | "punt" | "onside" | null>(null);
  /** On defense: the coverage you called, and whether you've said you're ready. */
  const [dLook, setDLook] = useState<DefLook>("zone");
  const [dReady, setDReady] = useState(false);
  /** Who you play on defense; kept from down to down. */

  const [prefs, setPrefs] = useJumpPrefs();
  /** Who you play on defense: starts as your saved choice, and what you pick here carries from down to down. */
  /** The arcade way to play, asked once when the game opens. */
  const [arcade] = useState(arcadeOn);
  const [replaying, setReplaying] = useState(false);
  const dRole = useRef<string>(startRole(prefs.defRole, arcade));
  const [settings, setSettings] = useState(false);
  const [phase, setPhase] = useState<FieldPhase>("pre");
  /** After a down: the result banner and what happened before your next snap. */
  const [after, setAfter] = useState<{ r: PlayResult | null; who?: string | undefined; lines: string[]; def?: boolean; mine?: boolean; two?: boolean } | null>(null);
  /** After a kick of his own no card: he has seen how it came out. The next call is there at once, and what came since is a note over it. */
  const [note, setNote] = useState<string[] | null>(null);
  useEffect(() => {
    if (!note) return;
    const t = setTimeout(() => setNote(null), 2200 + note.length * 700);
    return () => clearTimeout(t);
  }, [note]);
  const shownSim = useRef<PlaySim | null>(null);
  // (Halftime: its card, once a game, over the first call of the third quarter.)
  const [halfSeen, setHalfSeen] = useState("");

  // Start (or resume) once.
  useEffect(() => {
    update((s) => {
      // Which side you play is fixed when the game starts (it's saved with the game, so a reload asks on the same downs).
      ref.current = startCall(s, sidesMode(prefs.sides), arcade && KICK_HAND.on, arcade && COACH_CLOCK.on, arcade && KICK_HAND.on && KICKOFF_HAND.on, arcade && RETURN_HAND.on);
      const sess = ref.current;
      if (sess?.game.over) {
        completeCall(s, sess);
        finished.current = true;
        setDone(true);
      }
    });
    // No game left to call (this week's is already over): back to the franchise, not an empty screen.
    if (!ref.current) {
      finished.current = true;
      return onClose();
    }
    setTick((x) => x + 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const sess = ref.current;
  const game = sess?.game;
  const w = game?.waiting ?? null;
  const snapNo = save.call?.answers.length ?? 0;
  const myTeam = sess ? (sess.side === 0 ? sess.g.h : sess.g.a) : save.team;
  const foe = sess ? (sess.side === 0 ? sess.g.a : sess.g.h) : save.team;
  // (Before anybody is dressed: two of a team with one surname wear an initial.)
  useMemo(() => theTeams(rosterOf(save, myTeam).map((x) => x.n), rosterOf(save, foe).map((x) => x.n)), [save, foe, myTeam]);
  const off0 = useMemo(() => gameLineup(save, myTeam), [save, myTeam]);
  const def0 = useMemo(() => gameLineup(save, foe), [save, foe]);
  const off = off0;
  const def = def0;
  // I-form, two tight ends and his own men per formation: this game only, never one between two people.
  const [forms] = useState(formationsOn);
  const theyRun = forms && runsForms(save.staff?.[foe]?.off);
  const styled = !!save.call?.st, theirStyle = useMemo(() => (styled ? offStyle(def0, save.staff?.[foe]?.off, save.staff?.[foe]?.book.off) : undefined), [styled, def0, foe, save.staff]);
  // What the call sheet knows: the down, what you've called so far (kept in the game's own play list, so a reload
  // remembers it), what they're showing, and the clock.
  const plays = game?.plays;
  const called = useMemo(() => (plays ?? []).filter((p) => p.o === sess?.side && p.pid).map((p) => p.pid as string).reverse(), [plays, plays?.length, sess?.side]);
  const theirs = useMemo(() => (plays ?? []).filter((p) => p.o !== sess?.side && ["run", "pass", "inc", "sack", "int"].includes(p.k)).map((p) => ({ run: p.k === "run", yards: p.y })).reverse(), [plays, plays?.length, sess?.side]);
  const margin = game && sess ? (game.score[sess.side] ?? 0) - (game.score[sess.side === 0 ? 1 : 0] ?? 0) : 0;
  const halfSecs = game && (game.q === 2 || game.q >= 4) ? game.clock : undefined;
  const shown = w?.look ? lookOf(w.look) : null;
  const sit: Situation | null = w ? { down: w.down, togo: w.togo, yl: w.yl, history: called, look: shown, off: off0, def: def0, margin, secs: halfSecs, forms } : null;
  const downKey = sess && w ? `${sess.g.id}:${snapNo}:${w.kind}:${w.down}:${w.togo}:${w.yl}` : "";
  const suggested = useMemo(() => (sit && w?.kind === "off" ? suggestPlays(sit, makeRng(mixSeed(save.seed, `${downKey}:sheet`)), SUGGESTED) : []), [downKey, save.seed]); // eslint-disable-line react-hooks/exhaustive-deps
  const looks = useMemo(() => (w?.kind === "def" ? suggestLooks({ down: w.down, togo: w.togo, yl: w.yl, recent: theirs, off: def0, margin, secs: halfSecs }) : []), [downKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const kit = useMemo(() => kitFor(save.teams[myTeam], save.teams[foe], sess ? save.teams[sess.g.h] : undefined), [save.teams, myTeam, foe, sess]);

  // The down on the field: this snap, this play, against the defense the engine already picked.
  const real = lookOf(game?.snapDef);
  const onDefense = w?.kind === "def";
  const kitD = useMemo(() => kitForDefense(save.teams[myTeam], save.teams[foe], sess ? save.teams[sess.g.h] : undefined), [save.teams, myTeam, foe, sess]);
  const sim = useMemo(() => {
    if (!sess || !w || (w.kind !== "off" && w.kind !== "def") || after) return shownSim.current;
    let s: PlaySim;
    // Spotlight: in the big moments (late and close, or deep in a playoff game) the players who have earned it play above their ratings.
    const spot = !!game && spotlightMoment({ q: game.q, margin: game.score[0] - game.score[1], playoff: save.week >= 19 && save.week <= 22 });
    const off = spot ? litLineup(off0) : off0;
    const def = spot ? litLineup(def0) : def0;
    const arc = arcade ? { ...(save.call?.ln ? { guess: true as const } : {}), ...(save.call?.wet ? { grip: GRIP[save.call.wet] } : {}), arcade: startOf(cleanHeat(save.call?.heat), w.kind === "off" ? 0 : 1, 1, w.down, w.yl) } : {};
    // Who they are on defense: their coach, or your own call when it's your defense.
    const frontOn = (p: Play) => {
      if (!forms) return {};
      const t = w.kind === "off" ? foe : myTeam, front = frontWith((w.kind === "def" && save.front) || coachFront(save.staff?.[t]?.def, p, w.down, w.togo), w.kind === "off" ? real : dLook, w.kind === "off" ? def : off, depthOf(save, t), rosterOf(save, t));
      return front ? { front } : {};
    };
    if (w.kind === "off") s = new PlaySim({ ...arc, ...(w.two ? { dug: 1 } : {}), ...frontOn(play), ...(forms ? { men: menOf(off, rosterOf(save, myTeam), save.men, save.fullback) } : {}), off, def, play, call: callFor(play), look: real, los: w.yl, rng: makeRng(mixSeed(save.seed, `${sess.g.id}:jump:${snapNo}:${play.id}`)), seen: called, ease: easeFor(prefs.level, true) });
    else {
      // Their offense against your defense. Their play comes from the situation (seeded by the snap, so changing
      // your coverage doesn't change what they run); you start as the free safety until you tap someone else.
      const called = pickOffPlay(w.down, w.togo, w.yl, makeRng(mixSeed(save.seed, `${sess.g.id}:jumpd:${snapNo}`)), theyRun, theirStyle);
      // (Late in a half their coach knows the clock and the score, in a game begun since: coach-clock.ts.)
      const moment = { ...w, margin: w.score[w.off] - w.score[w.off === 0 ? 1 : 0] };
      const their = save.call?.w ? onTheClock(called, moment, makeRng(mixSeed(save.seed, `${sess.g.id}:clock:${snapNo}`)), { forms: !!theyRun }) : called;
      s = new PlaySim({ ...arc, ...(save.call?.sh && planOf(save).shadow ? { shadow: true as const } : {}), ...(save.call?.w && getsOut(moment) ? { out: true } : {}), ...frontOn(their), ...(theyRun ? { men: menOf(def, rosterOf(save, foe)) } : {}), off: def, def: off, play: their, look: dLook, los: w.yl, rng: makeRng(mixSeed(save.seed, `${sess.g.id}:jumpd:${snapNo}:${dLook}`)), ease: easeFor(prefs.level, false) });
      takeRole(s, traded(s.follows, dRole.current));
    }
    return s;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sess, w?.kind, w?.yl, snapNo, play, dLook, after === null, off, def, real, save.front]);
  // (Kept out here: React may run the memo twice and keep only one.)
  shownSim.current = sim;
  // Something else on the field: nobody's ready yet, and nothing is open at the line.
  useEffect(() => (setDReady(false), setTray(null), setPicked(null)), [sim]);
  // A new down starts on the strip.
  useEffect(() => setSheet("strip"), [downKey, after === null]);
  // The snap is written down as it happens: a down that is going badly can't be had again by closing the app.
  useEffect(() => {
    if ((phase === "live" || phase === "run") && !after && !done && w)
      update((s) => void (s.call && s.call.snapped !== snapNo && (s.call.snapped = snapNo)));
  }, [phase]); // eslint-disable-line react-hooks/exhaustive-deps
  const checks = useMemo(() => (sit && sim && !sheet && w?.kind === "off" ? quickChecks(sit, sim.call.play, makeRng(mixSeed(save.seed, `${downKey}:checks`))) : []), [downKey, sheet, sim, lineN]); // eslint-disable-line react-hooks/exhaustive-deps
  const bump = () => setLineN((n) => n + 1);
  // Arcade: the result stays up for a beat, then the next call comes by itself. (A replay is watched to the end.)
  useEffect(() => {
    if (!arcade || !after || replaying || settings || done) return;
    const r = after.r;
    const t = setTimeout(() => setAfter(null), moveOn(!!r && (r.td || r.kind === "int" || r.kind === "fum"), after.lines.length, !!r?.td && !!after.def === !!r.defTd));
    return () => clearTimeout(t);
  }, [arcade, after, replaying, settings, done]);
  // (Behind and late, deep or onside stays his call, also where the kicker takes them.)
  const choice = w?.kind === "kick" && asks("jump", w, 0, false, true);
  // (Extra points left to the kicker, by his own setting: kicked without a word, and it goes on.)
  const leaves = !after && !done && ((w?.kind === "xp" && !takes("xp", kickPrefs())) || (w?.kind === "fg" && !takes("fg", kickPrefs())) || (w?.kind === "kick" && !!save.call?.ko && (!!save.call.kr || !takes("kickoff", kickPrefs())) && !choice) || (w?.kind === "ret" && (!arcade || !!save.call?.rr || kickPrefs().who === "kicker")));
  const leave0 = useRef<(() => void) | null>(null);
  useEffect(() => {
    if (leaves) leave0.current?.();
  }, [leaves, snapNo]);
  // (One or two, with nothing to decide: kicked, and the kick is his as ever.)
  const plain = !after && !done && w?.kind === "two" && !!game && !!sess && !asksForTwo(game.score[sess.side] - game.score[1 - sess.side as 0 | 1], w.q, w.clock);
  const plain0 = useRef<(() => void) | null>(null);
  useEffect(() => {
    if (plain) plain0.current?.();
  }, [plain, snapNo]);
  /** The down a play was last called on. */
  const [made, setMade] = useState("");

  if (!sess || !game) return <div className="fixed inset-0 z-50 bg-background" />;
  const g = sess.g;
  const mySide = sess.side;

  /** Give the engine an answer (saved first), and collect what happened before the next question. */
  const answer = (a: Answer | null, shown: { r: PlayResult | null; who?: string | undefined; def?: boolean; mine?: boolean } | null, wholeDrive = false) => {
    const heat = shown?.r?.heat;
    const from = game.plays.length;
    const driveSide = game.off;
    const wasDef = game.waiting?.kind === "def", wasTwo = !!game.waiting?.two;
    update((s) => {
      if (heat && s.call) s.call.heat = bookHeat(shown?.def ? 1 : 0, heat, cleanHeat(s.call.heat));
      let over = answerCall(s, sess, a);
      // "Sim the drive": the coordinator keeps calling until the ball changes hands (a turnover counts: the next
      // thing asked is for the other unit, and that one is yours to play).
      for (let i = 0; wholeDrive && !over && i < 40 && game.waiting && (game.waiting.kind === "def") === wasDef && !game.plays.slice(from).some((p) => p.o !== driveSide || p.td || p.k === "punt" || p.k === "fg" || p.k === "fgx"); i++) over = answerCall(s, sess, null);
      // (He let the coaches play it: the kick after it is theirs too.)
      while (a === null && !shown && !over && (game.waiting?.kind === "xp" || game.waiting?.kind === "fg" || game.waiting?.kind === "two")) over = answerCall(s, sess, null);
      if (over) {
        completeCall(s, sess);
        finished.current = true;
        setDone(true);
        exhibition?.onFinished?.();
      }
    });
    const since = game.plays.slice(from);
    // Downs the coordinator called for you are listed play by play; the other team's drives are one line each.
    const mine = shown?.r ? [] : since.filter((p) => p.o === mySide && ["run", "pass", "inc", "sack", "int", "fum", "pen"].includes(p.k)).map((p) => p.txt);
    const lines = [...mine, ...sideline(save, sess, shown?.r ? since.slice(1) : since)];
    const kick = arcade && KICK_HAND.on && typeof a === "string" && /^(xp|fg|punt|ko:|onside)/.test(a);
    if (kick) {
      const own = since.find((p) => p.o === mySide && ["xp", "xpx", "fg", "fgx", "punt", "ko"].includes(p.k))?.txt, news = lines.filter((l) => l !== own).slice(-3);
      setNote(news.length ? news : null);
    } else if (shown?.r || lines.length) setAfter({ r: shown?.r ?? null, who: shown?.who, lines, def: !!shown?.def, mine: !!shown?.mine, ...(wasTwo ? { two: true } : {}) });
    setTick((x) => x + 1);
  };

  const onResult = (r: PlayResult, s: PlaySim) => {
    const a = encodePlayed({ k: r.kind, y: r.yards, air: r.air, who: r.kind === "sack" || r.kind === "away" ? undefined : r.target, by: r.by, td: r.td, oob: r.note === "Out of bounds", pid: s.o.play.id, ret: r.kind === "int" ? (r.defTd ? 100 : (r.ret ?? 0)) : undefined });
    answer(a, { r, who: r.target ? s.byId.get(r.target)?.p.n : undefined, def: s.userDef !== null, mine: s.userDef !== null && r.by === s.userDef && !r.td });
  };

  leave0.current = () => answer(null, null);
  plain0.current = () => answer("kick", null);

  const halfKey = `${save.seed}:${g.id}`;
  const atHalf = arcade && !done && !after && game.q === 3 && halfSeen !== halfKey && localStorage.getItem("bb-half-seen") !== halfKey;
  const halfGo = () => {
    try {
      localStorage.setItem("bb-half-seen", halfKey);
    } catch {
      // (Private browsing: it is remembered while this screen is open.)
    }
    setHalfSeen(halfKey);
  };
  // (On every screen the third quarter can open on: the kickoff comes up before the field does.)
  const halfCard = atHalf && <HalfCard half={footHalf(game, mySide, [save.teams[g.h]?.ab ?? "", save.teams[g.a]?.ab ?? ""], [save.teams[g.h]?.c ?? "#888", save.teams[g.a]?.c ?? "#888"], (id) => save.players.find((x) => String(x.id) === id)?.n)} onGo={halfGo} />;

  /** From the pause menu, which has already said what leaving means. */
  const leave = () => {
    if (!done) {
      finished.current = true;
      update((s) => void finishCall(s));
    }
    onClose();
  };
  const leaveNote = exhibition ? (arcade ? "Leaving ends this game." : "This game isn't saved. Leaving ends it.") : "Your coordinators play the rest. The downs you played stand, so it can't be replayed.";

  const home = save.teams[g.h];
  const away = save.teams[g.a];
  const two = !after && !done && phase === "pre" ? twoMinute(save, sess) : null;
  // (Said before the first down he is asked about, and not again.)
  const wetWord = arcade && snapNo === 0 && save.call?.wet ? <span className="jp-first-down mx-auto mt-2 block w-fit">{WET_WORD[save.call.wet]}</span> : null;
  const forTwo = !!w?.two || w?.kind === "two";
  const header = <ScoreBug late={two && (two.left || two.spike) ? <TwoMinute left={two.left} spike={two.spike} onTimeout={() => (update((s) => void timeoutCall(s, sess)), setTick((x) => x + 1))} onSpike={() => answer(encodeOff({ c: "inside", spike: true }), null)} /> : undefined} home={home} away={away} score={game.score} q={game.q} clock={game.clock} down={done || forTwo ? undefined : w?.down} togo={done || forTwo ? undefined : w?.togo} yl={done || w?.kind === "two" ? undefined : w?.yl} timeouts={done ? undefined : (w?.to ?? undefined)} bare={sheet === "book" && !after && !done && (w?.kind === "off" || w?.kind === "def")} note={forTwo ? (w?.two ? "For two" : "Touchdown") : (done ? "Final" : g.po ? ROUND_NAME[g.po] : weekLabel(g.week))} onClose={leave} onSettings={() => setSettings((x) => !x)} />;

  // ---- the game is over
  if (done) {
    if (g.drill && exhibition)
      return (
        <DrillEnd
          won={game.score[mySide] > game.score[mySide === 0 ? 1 : 0]}
          line={drillLine(game, mySide)}
          res={game.result()}
          plays={game.plays}
          clock={game.clock}
          mySide={mySide}
          me={save.teams[myTeam]}
          players={save.players}
          sound={prefs.sound}
          onAgain={exhibition.onAgain}
          onDone={onClose}
        />
      );
    return (
      <FinalScreen
        res={game.result()}
        home={home}
        away={away}
        mySide={mySide}
        players={save.players}
        sound={prefs.sound}
        actions={
          exhibition
            ? [
                { label: "Play again", onClick: exhibition.onAgain, primary: true },
                { label: "Done", onClick: onClose },
              ]
            : [
                { label: "Box score", onClick: () => openBox(g.id), primary: true },
                { label: "Done", onClick: onClose },
              ]
        }
      />
    );
  }

  // ---- his extra point, or a field goal with the half running out: straight to the kick
  if (leaves || plain) return <div className="fixed inset-0 z-50 bg-background" />;
  if (w?.kind === "two" && !after) {
    return (
      <GameScreen team={save.teams[myTeam]} leaveNote={leaveNote} className="flex flex-col bg-background">
        <TwoChoice kit={kit} who={{ off, def }} lead={margin} q={w.q} left={w.clock} header={header} onKick={() => answer("kick", null)} onGo={() => answer("go", null)} />
      </GameScreen>
    );
  }
  if ((w?.kind === "xp" || w?.kind === "fg") && !after) {
    const xp = w.kind === "xp", far = xp ? XP_YARDS : 117 - w.yl, [kpw, kac] = [Number(off.K?.a?.["kpw"] ?? 80), Number(off.K?.a?.["kac"] ?? 80)];
    return (
      <GameScreen team={save.teams[myTeam]} leaveNote={leaveNote} className="flex flex-col bg-background">
        {halfCard}
        <KickMeter
          key={snapNo}
          kind="fg"
          hand
          xp={xp}
          title={xp ? "Extra point" : `${far}-yard field goal`}
          dist={far}
          kpw={kpw}
          kac={kac}
          blocked={game.blockOf(xp ? "xp" : "fg")?.by}
          scene={{ kit, yl: 117 - far, who: { off, def } }}
          onDone={(k) => answer(k ? (xp ? xpWord : fgWord)(fieldGoal(true)(far, kpw, kac, k).good) : null, null)}
        />
      </GameScreen>
    );
  }
  // ---- a kick coming to him: he runs it back
  if (w?.kind === "ret" && w.back && !after && !leaves)
    return (
      <GameScreen team={save.teams[myTeam]} leaveNote={leaveNote} className="flex flex-col bg-background">
        {halfCard}
        <ReturnByHand key={snapNo} kit={kitFor(save.teams[foe], save.teams[myTeam], save.teams[g.h])} who={{ off: def0, def: off0 }} back={w.back} from={w.yl} onDone={(word) => answer(word, null)} onCatch={() => update((s) => void (s.call && (s.call.snapped = snapNo)))} onRest={() => (update((s) => void (s.call && (s.call.rr = 1))), answer(null, null))} />
      </GameScreen>
    );
  // ---- fourth down, or the sideline report with no field to show yet
  if (w?.kind === "kick" && !after && save.call?.ko && takes("kickoff", kickPrefs()) && (!save.call.kr || choice))
    return (
      <GameScreen team={save.teams[myTeam]} leaveNote={leaveNote} className="flex flex-col bg-background">
        {halfCard}
        <KickoffByHand key={snapNo} kit={kit} who={{ off, def }} kpw={Number(off.K?.a?.["kpw"] ?? 80)} onDone={(word) => answer(word, null)} onRest={save.call.kr ? undefined : () => (update((s) => void (s.call && (s.call.kr = 1))), answer(null, null))} />
      </GameScreen>
    );
  if (w?.kind === "kick" && !after) {
    return (
      <GameScreen team={save.teams[myTeam]} leaveNote={leaveNote} className="flex flex-col bg-background">
        {halfCard}
        {kicking === "onside" && (
          <KickMeter
            kind="onside"
            alone={arcade}
            dist={0}
            kpw={80}
            kac={80}
            onCancel={() => setKicking(null)}
            onDone={(k) => {
              setKicking(null);
              // No taps in time: the kicker tries it himself (the engine's own roll).
              answer(k ? (onsideGood(k) ? "onside+" : "onside-") : null, null);
            }}
          />
        )}
        {!kicking && <FourthBackdrop kit={kit} yl={35} who={arcade ? { off, def } : undefined} />}
        <div className="relative z-10">{header}</div>
        <div className="relative z-10 flex flex-1 flex-col items-center justify-center px-6 text-center">
          <div className="flex w-full max-w-sm flex-col items-center gap-3 rounded-2xl border border-white/15 bg-background/80 p-4 backdrop-blur-md">
            <div className="font-display text-3xl">Kickoff</div>
            <div className="text-sm text-muted-foreground">You're behind and the clock is running. Your call.</div>
            <div className="mt-2 grid w-full gap-2">
              <button type="button" onClick={() => answer("deep", null)} className="h-12 rounded-xl bg-primary text-sm font-semibold text-primary-foreground">
                Kick it deep
              </button>
              <button type="button" onClick={() => setKicking("onside")} className="h-12 rounded-xl border border-border bg-surface text-sm font-semibold">
                Onside kick · hard to get, you kick it yourself
              </button>
            </div>
          </div>
        </div>
      </GameScreen>
    );
  }
  if ((w?.kind === "fourth" && !after) || (!sim && !after)) {
    const fg = w ? 100 - w.yl + 17 : 0;
    const [kpw, kac] = kicking === "punt" ? [off.P?.a?.["kpw"] ?? 80, 80] : [off.K?.a?.["kpw"] ?? 80, off.K?.a?.["kac"] ?? 80];
    return (
      <GameScreen team={save.teams[myTeam]} leaveNote={leaveNote} className="flex flex-col bg-background">
        {halfCard}
        {kicking && w?.kind === "fourth" && (
          <KickMeter
            kind={kicking}
            hand={KICK_HAND.on && arcade}
            blocked={KICK_HAND.on && arcade ? game.blockOf(kicking === "punt" ? "punt" : "fg")?.by : undefined}
            alone={arcade}
            dist={fg}
            kpw={Number(kpw)}
            kac={Number(kac)}
            scene={{ kit, yl: w.yl, ...(arcade ? { who: { off, def } } : {}) }}
            onCancel={() => setKicking(null)}
            onDone={(k, way) => {
              const kind = kicking;
              setKicking(null);
              // No taps in time: the kicker does it himself (the engine's own roll).
              if (!k) return answer(kind, null);
              if (kind === "fg") answer(fieldGoal(KICK_HAND.on && arcade)(fg, Number(kpw), Number(kac), k).good ? "fg+" : "fg-", null);
              else if (way) answer(puntWord(punt(way, Number(kpw), 100 - w.yl, k)), null);
              else answer(`punt:${Math.max(5, Math.min(75, puntNet(Number(kpw), k) + 5))}`, null);
            }}
          />
        )}
        {w?.kind === "fourth" && !kicking && <FourthBackdrop kit={kit} yl={w.yl} who={arcade ? { off, def } : undefined} />}
        <div className="relative z-10">{header}</div>
        <div className="relative z-10 flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
          {w?.kind === "fourth" ? (
            <div className="flex w-full max-w-sm flex-col items-center gap-3 rounded-2xl border border-white/15 bg-background/80 p-4 backdrop-blur-md">
              <div className="font-display text-3xl">4th & {w.togo}</div>
              <div className="text-sm text-muted-foreground">Ball on {spot(w.yl)}. Your call.</div>
              <div className="mt-2 grid w-full max-w-sm gap-2">
                <button type="button" onClick={() => answer("go", null)} className="h-12 rounded-xl bg-primary text-sm font-semibold text-primary-foreground">
                  Go for it
                </button>
                <button type="button" disabled={fg > 66} onClick={() => setKicking("fg")} className="h-12 rounded-xl border border-border bg-surface text-sm font-semibold disabled:opacity-40">
                  Field goal · {fg} yards
                </button>
                <button type="button" onClick={() => setKicking("punt")} className="h-12 rounded-xl border border-border bg-surface text-sm font-semibold">
                  Punt
                </button>
              </div>
            </div>
          ) : (
            <div className="text-sm text-muted-foreground">Getting the next snap ready…</div>
          )}
        </div>
      </GameScreen>
    );
  }

  const r = after?.r ?? null;
  const fieldDef = sim ? sim.userDef !== null : onDefense;
  const sims = (
    <>
      <button type="button" onClick={() => answer(null, null)}>
        {arcade ? "Skip play" : "Sim play"}
      </button>
      <button type="button" onClick={() => answer(null, null, true)}>
        {arcade ? "Skip drive" : "Sim drive"}
      </button>
    </>
  );
  const calling = !after && !settings && !!w ? sheet : null;
  const callPlay = (p: Play) => {
    if (p === play) sim?.audible(p.id);
    else setPlay(p);
    setSheet(null);
    setMade(downKey);
    setTray(null);
    bump();
  };
  const callLook = (l: DefLook) => {
    if (sim && l !== sim.o.look) setDLook(l);
    setSheet(null);
    setMade(downKey);
  };
  /** The book was opened from the line (a play is already called), so its way back is the line. */
  const fromLine = made === downKey;
  const back = () => setSheet(fromLine ? null : "strip");
  return (
    <GameScreen team={save.teams[myTeam]} leaveNote={leaveNote} className="flex select-none flex-col bg-background" style={{ touchAction: "none" }}>
      {halfCard}
      {note && !after && (
        <div role="status" className="pointer-events-none absolute inset-x-0 top-[calc(4.25rem+var(--safe-top,0px))] z-[65] flex justify-center px-6">
          <div className="max-w-md border-l-4 border-[var(--tm-ink)] bg-background/90 px-3 py-2 text-left text-[13px] leading-5">
            {note.map((l) => (
              <div key={l}>{l}</div>
            ))}
          </div>
        </div>
      )}
      <PlayField
        sim={sim}
        // Which side you are comes from the play on the field, not the result card: after a simmed defensive down the
        // field still holds their un-snapped play, and it must never be handed to you as the offense.
        kit={fieldDef ? kitD : kit}
        side={fieldDef ? "d" : "o"}
        // Between plays (a result or sim summary is up) the field is look-only until you tap Next.
        locked={!!after && !sim?.result}
        ready={dReady}
        toGo={after ? 0 : (w?.togo ?? 0)}
        board={w && !after ? [game.score[0], game.score[1], w.down, w.togo] : undefined}
        opening={snapNo === 0 && game.q === 1 && !after ? `${save.seed}:${g.id}` : undefined}
        onPhase={setPhase}
        onResult={onResult}
        tap={prefs.tap}
        sound={prefs.sound}
        buzz={prefs.buzz}
        autoSwitch={prefs.autoSwitch}
        onReplay={setReplaying}
        bug={header}
        shownN={lineN}
        onLine={bump}
        busy={!!tray}
        onPick={
          after || onDefense
            ? undefined
            : (slot) => {
                if (!slot || sim?.o.play.kind === "run") return setTray(null);
                setPicked(slot);
                setTray("hot");
              }
        }
        sheet={
          calling !== "book" || !w ? undefined : onDefense ? (
            <DefenseSheet front={forms ? { now: save.front, set: (f) => update((s) => void (f ? (s.front = f) : delete s.front)) } : undefined} key={downKey} down={w.down} togo={w.togo} yl={w.yl} onPick={callLook} onBack={back} backLabel="Suggestions" />
          ) : (
            <CallSheet extra={forms} key={downKey} down={w.down} togo={w.togo} yl={w.yl} history={called} look={shown} current={fromLine ? sim?.call.play : undefined} onPick={callPlay} onBack={back} backLabel={fromLine ? undefined : "Suggestions"} />
          )
        }
        calling={!!calling}
        top={
          settings ? (
            <JumpSettings prefs={prefs} update={setPrefs} onClose={() => setSettings(false)} stars={starsIn(sim, (onDefense ? "d" : "o"))} />
          ) : after && arcade ? (
            <TouchdownStrip r={r} def={after.def} word={after.two && r ? tryWord(r) : undefined}>
              {r && !after.def && !r.td && (r.kind === "pass" || r.kind === "run") && r.yards > 0 && !after.two && w?.kind === "off" && w.down === 1 && <span className="jp-first-down">First down</span>}
              {after.mine && <span className="jp-first-down">Your play</span>}
              {r && (
                <span className="jp-chip">
                  {after.who ? `${lastName(after.who)} · ` : ""}
                  {r.note}
                </span>
              )}
              {after.lines.length > 0 && (
                <div className="border-l-4 border-[var(--tm-ink)] bg-background/90 px-2.5 py-1.5 text-xs leading-[1.35]">
                  {after.lines.slice(-3).map((l, i) => (
                    <div key={i}>{l}</div>
                  ))}
                </div>
              )}
            </TouchdownStrip>
          ) : after ? (
            <div className="mx-3 mt-3 flex flex-col items-center gap-1.5">
              {r && <ResultBanner r={r} def={after.def} two={after.two} first={!after.def && !r.td && (r.kind === "pass" || r.kind === "run") && r.yards > 0 && !after.two && w?.kind === "off" && w.down === 1} />}
              {after.mine && <span className="jp-first-down">Your play</span>}
              {r && (
                <span className="jp-chip">
                  {after.who ? `${shownName(after.who, lastName)} · ` : ""}
                  {r.note}
                </span>
              )}
              {after.lines.length > 0 && (
                <div className="w-full max-w-md border-l-4 border-[var(--tm-ink)] bg-background/90 p-3 text-left text-xs leading-5">
                  {after.lines.slice(-6).map((l, i) => (
                    <div key={i}>{l}</div>
                  ))}
                </div>
              )}
            </div>
          ) : phase === "pre" && onDefense ? calling ? wetWord : (
            <div className="mt-2 flex flex-col items-center gap-1">
              {wetWord}
              <span className="jp-chip">Tap a defender to take him, drag to move him, then READY</span>
            </div>
          ) : phase === "pre" ? (
            <div className="mt-2 flex flex-col items-center gap-1">
              {wetWord}
              <MotionTell sim={sim} />
              {!tray && shown && <span className="jp-chip">They&apos;re showing {LOOK_NAME[shown].toLowerCase()}</span>}
            </div>
          ) : null
        }
        panel={
          after ? (
            <div className="flex flex-col">
              <button type="button" onClick={() => setAfter(null)} className="rb-cta">
                {w?.kind === "fourth" ? "4th down" : w?.kind === "kick" ? "Kickoff" : w?.kind === "ret" ? "Kick coming to you" : `Next: ${w ? `${ord(w.down)} & ${w.togo} on ${spot(w.yl)}` : "continue"}`}
              </button>
            </div>
          ) : !sim || settings ? null : calling ? (
            onDefense ? (
              <LookStrip front={sim?.o.front?.id} suggested={looks} onPick={callLook} onBook={() => setSheet("book")} side={sims} />
            ) : (
              <PlayStrip suggested={suggested} history={called} onPick={callPlay} onBook={() => setSheet("book")} side={sims} />
            )
          ) : onDefense ? (
            <DefenseBar
              sim={sim}
              tray={tray === "audible"}
              setTray={(o) => setTray(o ? "audible" : null)}
              onChange={bump}
              onWho={() => {
                const next = nextDefRole(sim.userDef ? (sim.byId.get(sim.userDef)?.role ?? traded(sim.follows, dRole.current)) : traded(sim.follows, dRole.current));
                dRole.current = traded(sim.follows, next);
                takeRole(sim, next);
                bump();
              }}
              ready={dReady}
              onReady={() => (setTray(null), setDReady(true))}
            />
          ) : (
            <LineBar
              sim={sim}
              checks={checks}
              history={called}
              tray={tray}
              setTray={setTray}
              picked={picked}
              setPicked={setPicked}
              onChange={bump}
              onBook={() => setSheet("book")}
              onSnap={() => {
                setTray(null);
                sim.snap();
              }}
            />
          )
        }
      />
    </GameScreen>
  );
}
