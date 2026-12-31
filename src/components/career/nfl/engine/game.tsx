/**
 * Career · Football · the game screen. One game as one player, Full or Moments (lib/career/nfl/engine/session.ts
 * keeps the game; this draws it). It is the Jump In field (rebuild/gameday PlayField) with its `career` add-on
 * switched on: the camera and the controls belong to one man, the coach calls the plays, and each down ends with a
 * line about HIS job, not the team's. Snaps he isn't part of come back as one line each.
 */
import { asksForTwo } from "@/lib/rebuild/coach-clock";
import { TwoChoice } from "@/components/rebuild/gameday/two-choice";
import { kicksSaid, onlyTold, special } from "@/lib/career/nfl/engine/kicks";
import { WET_WORD } from "@/lib/rebuild/play/weather";
import { TwoMinute } from "@/components/rebuild/gameday/two-minute";
import type { Press } from "@/lib/career/nfl/engine/session";
import { takeLine } from "@/lib/rebuild/play/takes";
import { yds } from "@/lib/rebuild/yards";
import { letter } from "../../bits";
import { heroLook } from "@/lib/career/hero-look";
import { looksOf, theirWay } from "@/lib/career/tale/cast";
import { dropNight, nightOf } from "@/lib/career/nfl/engine/night";
import { keepSession, openSession } from "@/lib/career/nfl/engine/open";
import { useEffect, useMemo, useRef, useState } from "react";
import { ScoreBug } from "@/components/rebuild/gameday/hud";
import { ResultBanner, tryWord } from "@/components/rebuild/gameday/banner";
import { saidLow, TouchdownStrip } from "@/components/rebuild/gameday/td-strip";
import { kitFor, kitForDefense, PERK_TAGS } from "@/components/rebuild/gameday/draw";
import { LineBar, MotionTell, type Tray } from "@/components/rebuild/gameday/line-bar";
import { gearComing } from "@/components/rebuild/gameday/gear3d";
import { PlayField, type FieldPhase } from "@/components/rebuild/gameday/play-field";
import { TakeoverOn } from "./takeover-on";
import { TakeoverLine } from "@/components/rebuild/gameday/first-line";
import type { Kick } from "@/lib/career/nfl/engine/kicks";
import { FieldAhead } from "@/components/rebuild/gameday/field-ahead";
import { KickWatch } from "./kick-watch";
import { MyKick } from "./my-kick";
import type { KickAsk } from "@/lib/career/nfl/engine/my-kick";
import { KICK_HAND } from "@/lib/rebuild/play/kick-hand";
import { type KickKind, kickPrefs, shows, takes } from "@/lib/rebuild/play/kick-prefs";
import { Sideline } from "./sideline";
import { DANCE, MovesPicker, useJumpPrefs } from "@/components/rebuild/gameday/prefs";
import { VolumeSliders } from "@/components/rebuild/gameday/audio/volume-sliders";
import { thumbPicked } from "@/lib/rebuild/thumb-pref";
import { GameScreen as Screen, isCovered, isPaused } from "@/components/rebuild/gameday/sideways";
import { LEARN, startsSeen } from "@/components/rebuild/start/plan";
import { POS_LABEL } from "@/lib/rebuild/positions";
import { LOOK_NAME, type Slot } from "@/lib/rebuild/play/design";
import { arcadeOn } from "@/lib/rebuild/arcade";
import type { PlayResult, PlaySim } from "@/lib/rebuild/play/sim";
import type { Team } from "@/lib/rebuild/types";
import type { FootballPos, GameResult, Side } from "@/lib/career/contract";
import { alwaysOn, badgeName, badgeOfPerk, PERKS } from "@/lib/career/nfl/engine/badges";
import type { DownReport } from "@/lib/career/nfl/engine/down";
import { CareerSession, gradeOf, type Beat } from "@/lib/career/nfl/engine/session";
import { DUELS } from "@/lib/rebuild/play/duel";
import { SKILL } from "@/lib/career/nfl/engine/slices";
import { comesOn } from "@/components/rebuild/gameday/comes-on";
import type { GameScreenProps } from "../../slots";
import { groundArt, sliceIndex, TakeoverCall, TakeoverMeter } from "../../takeover";
import { small } from "@/components/rebuild/gameday/small";
import { want } from "@/components/rebuild/athlete/packs";
import { readFor, standsFor, saidTwice } from "@/components/rebuild/gameday/read-time";
import { decided, gather, SEEN, seenFor, type LastWhistle } from "@/components/rebuild/gameday/last-whistle";
import { PATIENCE, STILL, walksOff } from "@/components/rebuild/gameday/pregame/leaves";

const asTeam = (s: Side): Team => ({ name: s.name, nick: s.name, ab: s.ab, c: s.c, c2: s.c2 }) as unknown as Team;
const ord = (d: number) => (d === 1 ? "1st" : d === 2 ? "2nd" : d === 3 ? "3rd" : "4th");
const spot = (yl: number) => (yl === 50 ? "the 50" : yl < 50 ? `own ${yl}` : `opp ${100 - yl}`);
// (One scale for his grade: the page after the game says the same letter.)
export { letter };
/** The running grade from the downs played so far (the same sum session.ts finishes with). */
const gradeSoFar = (pos: FootballPos, reports: DownReport[]) => (reports.length >= 3 ? gradeOf(pos, reports.reduce((t, r) => t + r.score, 0) / reports.length) : null);

/** The new look: a half of the screen for each of the passer's thumbs (rebuild/gameday/passer-thumbs.ts). */
const QB_THUMBS = "Tap the field to snap. Left thumb, anywhere on the left half: move in the pocket. Right thumb, on the right half: pull back and let go to throw.";
/** How to play each position: what you do, in the order it comes up. */
const HOW: Record<FootballPos, string[]> = {
  QB: ["Tap the field to snap. Pull back and let go to throw; the stick moves you in the pocket.", "On runs, watch the ringed end. If he crashes down on the back, tap KEEP and run. If he stays home, let it go."],
  RB: ["With the ball, steer with the stick: JUKE before he's there, SPIN when he's on you, TRUCK through him.", "On passes, run your route and tap CALL when you're open. If you stay in, BLOCK the ringed man."],
  WR: ["Run any route you want. The dotted line is what coach drew, not a rule. Fake early, right off the line: farther up the field he has help. On coach's marks, tap CUT as you turn.", "Tap CALL when you have a step and it comes your way. Call it with a man all over you and it can get picked. When it's coming: CATCH to be safe, GO UP in a crowd, RUN if you're clear.", "On runs, get to the ringed man and tap BLOCK as he reaches you, then DRIVE."],
  TE: ["On runs, get to the ringed man and tap BLOCK as he reaches you, then DRIVE. LOW takes his legs out, and you with him.", "On passes, run any route you want. Fake early, right off the line. On coach's marks, tap CUT as you turn, and CALL when you have a step."],
  EDGE: ["When a blocker has you, read how he's set. Back on his heels: BULL. Overset outside: INSIDE. Square and leaning: SPEED.", "Once you're free, steer to the ball and tap HIT."],
  LB: ["The gold line is where the quarterback is looking. Tap JUMP to break on it before he throws. Guess wrong and you've left somebody open.", "If a blocker grabs you, beat him with the right move, then run to the ball and HIT."],
  CB: ["Tap JUMP just as your man is about to break and you're sitting on the route. Too early and he runs right by you.", "Ball in the air: SWAT to be safe, PICK to go get it."],
  S: ["The gold line is where the quarterback is looking. Tap JUMP to break on it before he throws. Guess wrong and nobody is behind you.", "On runs, take an angle to the ball and tap HIT when you get there."],
};

/** The arcade way to play adds these (docs/arcade-gameplay-football.md). */
/** Arcade with swipes: a blocked man has no BULL, INSIDE or SPEED button; he swipes on the right half. What the first line says instead. */
const HOW_SWIPE: Partial<Record<FootballPos, [was: string, now: string]>> = {
  EDGE: ["When a blocker has you", "When a blocker has you, read how he's set, then swipe on the right half. Back on his heels: swipe up. Too wide: swipe toward the ball. Leaning in: swipe away from it."],
  LB: ["If a blocker grabs you", "If a blocker grabs you, swipe on the right half (heels: up, too wide: toward the ball, leaning in: away from it), then run to the ball; on a runner, tap HIT."],
};
const HOW_ARCADE: Record<"ball" | "buttons" | "asked" | "def", string> = {
  ball: "With the ball, the left thumb steers and the right thumb moves him: swipe sideways to juke, up to hurdle, down to brake, circle to spin, tap for power. The tackler shows which one beats him. Go just before he gets there.",
  buttons: "With the ball, the left thumb steers and every move has its own button. The tackler shows which one beats him. Go just before he gets there.",
  // (The picker above it has just said which.)
  asked: "With the ball, the tackler shows which move beats him. Go just before he gets there.",
  def: "A runner shows what he'll do next. CUT: WRAP him. POWER: HIT him.",
};

/** Arcade, on defense: what nothing said. His two thumbs, and for a rusher the words that are on his buttons. */
const HOW_DEF_THUMBS = "Once it's snapped, drag your left thumb to run him. Your right thumb does the rest: the buttons, or a tap anywhere on the right half.";
const HOW_EDGE_BUTTONS: [was: string, now: string] = ["When a blocker has you", "When a blocker has you, look at him. Off balance: BULL. Too wide: INSIDE. Leaning in: SPEED."];

/** The new look has no HIT while the passer has the ball: he is sacked by running into him. */
const SACK = "Once you're free, run into the quarterback for the sack. On a runner, tap HIT.";
/** Arcade: the two meters that look alike until somebody says which is which, and who kicks. */
const STOPPED = "Stopped on fourth down. Their ball";
const HOW_TWO = ["Your takeover is the ring in the corner: yours alone. FIRE, over the stick, is your whole team's, for one play.", KICK_HAND.on ? "Coach picks punt or field goal. You kick your team's punts, field goals and extra points, unless you give them to the kicker in Gameday's football Controls. Sim it hands him one." : "Coach calls the punts and field goals. You see how they come out."];

/** Arcade, a receiver or tight end: he against the man on him (rebuild/play/duel.ts), instead of the route by hand. */
const HOW_DUEL: string[] = [
  "At the line: look which side he's on. Flick the other way with your right thumb.",
  "On your route: watch his hips. Fake him one way, then flick the other. The ring turns green when you're open.",
  "Ball coming: tap for a safe catch, flick up to go over him, down to catch it on the run, sideways for your toes at the line.",
  "Runs: get to the ringed man and tap BLOCK as he reaches you.",
];
/** The same from the corner. */
const HOW_GUARD: string[] = [
  "Before the snap: flick your right thumb to pick your side of him. Up is right in his face, down gives ground.",
  "Off the line: flick with him as he goes.",
  "On his route: only his head moves? A fake, leave it. His hips go too? Flick with him.",
  "Ball coming: tap to swat it, up for the pick, down to hit him as it gets there.",
];
/** Arcade, a back: he against the man in the hole (rebuild/play/hole.ts). */
const HOW_BACK: string[] = [
  "You have the ball behind your line. One man waits in the hole, and nobody blocks him: he's yours.",
  "He shows a side. Only his shoulders? A fake, wait. His hips too? Flick the other way with your right thumb.",
  "Through it: the next one shows how he comes. Low: up. Square: sideways. From the side: tap. Just before he gets there, and he can't stop you.",
  "On passes, run your route and tap CALL when you're open. If you stay in, BLOCK the ringed man.",
];
const duels = (pos: FootballPos) => DUELS.on && (pos === "WR" || pos === "TE" || pos === "CB");
const howDuel = (pos: FootballPos) => (pos === "CB" ? HOW_GUARD : pos === "RB" ? HOW_BACK : HOW_DUEL);

/** How long the first field takes, from Kick off (scripts/gameday/load-time.ts reads it): "kickoff", then "field". */
function clockIt(what: "kickoff" | "field") {
  try {
    if (what === "kickoff") return void performance.mark("bb:career:kickoff");
    if (performance.getEntriesByName("bb:career:kickoff").length && !performance.getEntriesByName("bb:career:field").length) performance.measure("bb:career:field", "bb:career:kickoff");
  } catch {
    // (A phone without it loses nothing.)
  }
}
const BLOCKED = "bb-career-blocked";
const blockTold = () => {
  try {
    localStorage.setItem(BLOCKED, "1");
  } catch {
    // (Told again next time.)
  }
};
/** The kicks there is a screen for by hand (my-kick.tsx). The rest are the kicker's until there is one. */
const ON_SCREEN: ReadonlySet<KickKind> = new Set(["fg", "xp", "punt"]);
/** The rest of a game after his last kick, in a line. */
export const ranOut = (x: { left: number; more: boolean }) => {
  const m = Math.floor(x.left / 60), t = m ? `${m}:${String(x.left % 60).padStart(2, "0")}` : `${x.left} seconds`;
  return x.more ? `There were ${t} left after the kick, and it wasn't the last score.` : `The last ${t} ran out after the kick. Nobody scored again.`;
};

/** A play that can move the chains. */
const moved = (r: PlayResult) => !r.td && (r.kind === "pass" || r.kind === "run");

/** The stat line a person reads after a game, from the contract's stat keys. */
export function lineText(pos: FootballPos, s: Record<string, number>): string {
  const g = (k: string) => s[k] ?? 0;
  const parts: string[] = [];
  if (g("att")) parts.push(`${g("cmp")}/${g("att")}, ${yds(g("pyd"))}${g("ptd") ? `, ${g("ptd")} TD` : ""}${g("int") ? `, ${g("int")} INT` : ""}`);
  if (g("car")) parts.push(`${g("car")} car, ${yds(g("ryd"))}${g("rtd") ? `, ${g("rtd")} TD` : ""}`);
  if (g("tgt")) parts.push(`${g("rec")} rec on ${g("tgt")} targets, ${yds(g("recyd"))}${g("rectd") ? `, ${g("rectd")} TD` : ""}`);
  if (pos === "EDGE" || pos === "LB" || pos === "CB" || pos === "S") {
    const d = [g("tkl") ? `${g("tkl")} tkl` : "", g("sack") ? `${g("sack")} sack` : "", g("dint") ? `${g("dint")} INT` : "", g("pd") ? `${g("pd")} PD` : "", g("ff") ? `${g("ff")} FF` : "", g("allow") ? `${g("allow")} catches allowed` : ""].filter(Boolean);
    parts.push(d.length ? d.join(", ") : "No stats");
  }
  return parts.join(" · ") || `${g("snaps")} snaps`;
}

export default function CareerGame({ ask, onDone, onQuit, resume }: GameScreenProps) {
  // (A game he left in the middle goes on: the downs already played are booked again, open.ts.)
  const [book] = useState(() => ({ ask: arcadeOn() ? theirWay(ask) : ask, o: { arcade: arcadeOn(), rotate: arcadeOn() } }));
  const [sess] = useState(() => openSession(book.ask, book.o));
  const [beat, setBeat] = useState<Beat | null>(null);
  const [stage, setStage] = useState<"intro" | "kick" | "mykick" | "two" | "sideline" | "takeover" | "huddle" | "play" | "after" | "end" | "walk" | "final">("intro");
  const [rep, setRep] = useState<DownReport | null>(null);
  const [ready, setReady] = useState(false);
  const [phase, setPhase] = useState<FieldPhase>("pre");
  // At the line (a quarterback his coach trusts): the open tray, and whose route is being changed.
  const [tray, setTray] = useState<Tray>(null);
  const [gone, setGone] = useState(false);
  /** The kicks since his last down that he hasn't watched yet, the next one first. */
  const [kicks, setKicks] = useState<Kick[]>([]);
  const kick = kicks[0] ?? null;
  /** A kick of his team's that he takes himself (lib/career/nfl/engine/my-kick.ts). */
  const [mine1, setMine1] = useState<KickAsk | null>(null);
  /** The last kick he was shown, by its place in the game's list. */
  const seenTo = useRef(-1);
  /** Those he hasn't been shown, as far as he wants to see them. */
  const unseen = (all: readonly Kick[]): Kick[] => {
    const p = kickPrefs(), out = all.filter((k) => (k.at ?? 0) > seenTo.current);
    if (out.length) seenTo.current = out[out.length - 1]!.at ?? seenTo.current;
    const seen = out.filter((k) => shows({ kind: k.kind, q: k.q, left: k.left, far: k.far, decides: !!k.forWhat, onside: !!k.onside, td: !!k.td || !!k.blocked }, p));
    if (!sess.arcade) return seen;
    skipped.current.push(...seen.filter(onlyTold));
    return seen.filter((k) => !onlyTold(k));
  };
  const [shown, setShown] = useState(false);
  const [picked, setPicked] = useState<Slot | null>(null);
  const [, bump] = useState(0);
  const [prefs, setPrefs] = useJumpPrefs();
  // Swipes or buttons is asked before his first game only; after that it is in the pause menu.
  const [askThumb] = useState(() => !!sess.arcade && sess.job !== "def" && !thumbPicked());
  const picker = sess.arcade && sess.job !== "def" ? <MovesPicker value={prefs.moves ?? "swipe"} onChange={(moves) => setPrefs({ moves })} /> : undefined;
  // (Receiver against corner: everything the right thumb does, where he can read it with the game stopped.)
  const moves = sess.arcade && (duels(sess.pos) || (DUELS.on && sess.pos === "RB")) ? (
    <>
      <ul className="space-y-1 text-left text-[13px] leading-snug">
        {howDuel(sess.pos).map((x) => (
          <li key={x}>{x}</li>
        ))}
      </ul>
      {picker}
    </>
  ) : picker;
  // (Arcade: sound and how loud, in the pause menu as basketball has them.)
  const thumb = sess.arcade ? (
    <>
      <div>
        <div className={`${small("text-[11px]")} font-semibold text-muted-foreground`}>Sound</div>
        <div className="mt-1 flex gap-1.5">
          {([true, false] as const).map((on) => (
            <button key={String(on)} type="button" aria-pressed={prefs.sound === on} onClick={() => setPrefs({ sound: on })} className={`h-11 min-w-0 flex-1 px-1 text-xs font-semibold ${prefs.sound === on ? "bg-foreground text-background" : "border border-border bg-surface-2"}`}>
              {on ? "On" : "Off"}
            </button>
          ))}
        </div>
        {prefs.sound && <VolumeSliders />}
      </div>
      {arcadeOn() && (
        <div>
          <div className={`${small("text-[11px]")} font-semibold text-muted-foreground`}>Vibration</div>
          <div className="mt-1 flex gap-1.5">
            {([true, false] as const).map((on) => (
              <button key={String(on)} type="button" aria-pressed={prefs.buzz === on} onClick={() => setPrefs({ buzz: on })} className={`h-11 min-w-0 flex-1 px-1 text-xs font-semibold ${prefs.buzz === on ? "bg-foreground text-background" : "border border-border bg-surface-2"}`}>
                {on ? "On" : "Off"}
              </button>
            ))}
          </div>
        </div>
      )}
      {moves}
    </>
  ) : undefined;
  /** The last play he was on the field for. */
  const left = useRef<{ down: Beat["down"]; career: React.ComponentProps<typeof PlayField>["career"]; score: [number, number]; q: number; clock: number } | null>(null);
  const final = useRef<GameResult | null>(null);
  /** Arcade: it is over and in the books, and one sees how they take it before the card (rebuild/gameday/last-whistle.ts). */
  const [last, setLast] = useState<LastWhistle | null>(null);
  const seen = useRef(0);
  /** The field it ended on, where that wasn't the last down he played himself. */
  const [field, setField] = useState<PlaySim | null>(null);
  const job = sess.job;
  const pos = sess.pos;
  const onD = job === "def";
  const [home, away] = ask.home ? [ask.us, ask.them] : [ask.them, ask.us];
  const us = useMemo(() => asTeam(ask.us), [ask.us]);
  const kit = useMemo(() => (onD ? kitForDefense : kitFor)({ c: ask.us.c, c2: ask.us.c2, nick: ask.us.name, ab: ask.us.ab }, { c: ask.them.c, c2: ask.them.c2, nick: ask.them.name, ab: ask.them.ab }, { c: home.c, ab: home.ab }), [ask, onD, home]);
  /** The same with the other team in front: for the kick at the end of a series. */
  const kickKit = useMemo(() => (onD ? kitFor : kitForDefense)({ c: ask.us.c, c2: ask.us.c2, nick: ask.us.name, ab: ask.us.ab }, { c: ask.them.c, c2: ask.them.c2, nick: ask.them.name, ab: ask.them.ab }, { c: home.c, ab: home.ab }), [ask, onD, home]);

  // The words that flash over him when one of his own badges fires.
  useEffect(() => {
    const worn = ask.player.loadouts[ask.player.loadout] ?? [];
    const { from } = alwaysOn(ask.player);
    for (const k of Object.keys(PERKS)) {
      const id = badgeOfPerk(k, pos, worn);
      const name = id && worn.includes(id) ? badgeName(id) : (from[k] ?? (sess.sig?.hot?.[k] ? sess.sig.name : undefined));
      if (name) PERK_TAGS[`${k}:${sess.me.id}`] = name.toUpperCase();
    }
    return () => {
      for (const k of Object.keys(PERK_TAGS)) delete PERK_TAGS[k];
    };
  }, [ask, pos, sess]);

  /** One tap on the result, or on a kick, goes to the next thing he has a say in: the kicks between are told in a line, only a special one is seen (kicks.ts `special`). */
  const hurry = useRef(false), skipped = useRef<Kick[]>([]);
  const inHurry = (all: Kick[]) => {
    if (!hurry.current) return all;
    skipped.current.push(...all.filter((k) => !special(k)));
    return all.filter(special);
  };
  const toNext = () => {
    sess.help = !!prefs.routeHelp;
    // (His own kick comes first, and before it the ones he watches.)
    sess.wants = (k) => ON_SCREEN.has(k) && takes(k, kickPrefs());
    const ask2 = sess.asksTwo;
    if (ask2 && !asksForTwo(ask2.lead, ask2.q, ask2.left)) {
      sess.press("one");
      keepSession(book.ask, book.o, sess);
    } else if (ask2) {
      setBeat(null);
      setRep(null);
      return setStage("two");
    }
    sess.settle();
    const foot = sess.myKick;
    setMine1(foot);
    if (foot) {
      const seen = sess.arcade ? inHurry(unseen(sess.kicksNow)) : [];
      setKicks(seen);
      setBeat(null);
      setRep(null);
      setStage(seen.length ? "kick" : "mykick");
      return;
    }
    const b = sess.next();
    setRep(null);
    setReady(false);
    setTray(null);
    setPicked(null);
    // (Arcade: the kicks since then, his team's and theirs: lib/career/nfl/engine/kicks.ts.)
    const seen = inHurry(unseen(b ? (b.kicks ?? []) : sess.lastKicks)), end = seen.length > 0;
    setKicks(seen);
    if (!b) {
      final.current = sess.result();
      if (!end || !sess.arcade) return toEnd();
      setBeat(null);
      setStage("kick");
    } else {
      setBeat(b);
      if (end && sess.arcade) setStage("kick");
      else goOn(b);
    }
  };
  const goOn = (b: Beat) => {
    // (Arcade: he came off for a few snaps. A moment on the sideline before he goes back in.)
    if (b.sat && b.sat.snaps > 0 && b.sat.lines.length > 0) setStage("sideline");
    else toCard(b);
  };
  /** The down is over: booked, and on to the next one. After the last of them, if he was out there to the end, the end is seen first. */
  const booked = (tapped = false) => {
    const d = beat?.down, r = rep;
    if (!r) return;
    hurry.current = tapped && !!sess.arcade;
    skipped.current = [];
    sess.done(r);
    keepSession(book.ask, book.o, sess);
    const how = arcadeOn() ? sess.outThere : null, later = how === "later" ? sess.lastDown() : null;
    if (!d || !how || (how === "later" && !later)) {
      if (!d || !sess.over || !ask.lastHome || !arcadeOn()) return toNext();
      // (His last home game, and it ended without him out there: the walk off all the same, from the field he last stood on.)
      sess.next();
      final.current = sess.result();
      setField(null);
      setRep(null);
      return card();
    }
    sess.next();
    setField(later);
    const s = later ?? d.sim, scorer = sess.lateScorer;
    const f = (final.current = sess.result()), mine = onD ? "d" : "o", [us0, them0] = f.score;
    const won = us0 === them0 ? null : us0 > them0 ? mine : mine === "o" ? "d" : "o", x = r.result;
    const forO = !!x.td && !x.defTd ? true : x.td || /^(int|fum|sack|inc|away)$/.test(x.kind) ? false : x.yards > 1;
    const by = forO ? (x.target ?? null) : (x.by ?? null);
    const men = s.ents.map((e) => ({ id: e.id, side: e.side, role: e.role, ovr: e.p.ovr }));
    seen.current = 0;
    const end: LastWhistle = { won, me: sess.me.id, hero: won ? decided(men, won, later ? { by: scorer, good: won === mine } : { by, good: (won === "o") === forO && (forO ? !!x.td || x.yards >= 10 : x.kind !== "inc" || !!x.by) }, { id: sess.me.id, good: f.grade >= 72 }) : sess.me.id, big: !!ask.big || Math.abs(us0 - them0) <= 3 };
    if (later) gather(later.ents, end, onD ? -1 : 1);
    setLast(end);
    setRep(null);
    setStage("end");
  };
  /** His last home game (ask.lastHome): the walk off, once, before the last card. (A thumb still tapping from the play doesn't skip it.) */
  const [leaves, setLeaves] = useState<{ at: number; done: () => void } | undefined>();
  /** The last down of his that was on the field: the game may end on a kick, with none up. */
  const stood = useRef<Beat | null>(null);
  if (beat?.down) stood.current = beat;
  /** It is over with no down on the field (a kick was the last of it, or he was off it): his last home game has its walk off all the same. */
  const toEnd = () => {
    if (walksOff({ lastHome: ask.lastHome, arcade: arcadeOn(), seen: !!leaves, stood: !!stood.current })) {
      setBeat(stood.current);
      setField(null);
      return card();
    }
    setBeat(null);
    setStage("final");
  };
  const card = () => {
    if (walksOff({ lastHome: ask.lastHome, arcade: arcadeOn(), seen: !!leaves, stood: true })) {
      setLeaves({ at: performance.now(), done: () => (setBeat(null), setStage((s) => (s === "walk" ? "final" : s))) });
      return setStage("walk");
    }
    setBeat(null);
    setStage("final");
  };
  // (The walk off says itself when it has been seen; where it can't be drawn nothing would.)
  useEffect(() => {
    if (stage !== "walk") return;
    let gone = 0, was = performance.now();
    const t = setInterval(() => {
      const now = performance.now();
      if (!isPaused()) gone += Math.min(0.5, (now - was) / 1000);
      was = now;
      if (gone >= PATIENCE) leaves?.done();
    }, 250);
    return () => clearInterval(t);
  }, [stage, leaves]);
  useEffect(() => {
    if (stage !== "end" || !last) return;
    const all = seenFor(last, onD ? "d" : "o");
    // (Its time stands still while the game does.)
    let was = performance.now();
    const t = setInterval(() => {
      const now = performance.now(), dt = (now - was) / 1000;
      was = now;
      if (!isPaused() && (seen.current += Math.min(0.2, dt)) >= all) card();
    }, 50);
    return () => clearInterval(t);
  }, [stage, last, onD]);
  /** The down whose takeover has had its moment (downs played before it): it never gets a second one, even if the beat is made again. */
  const starred = useRef(-1);
  // (Arcade: a takeover he has just earned is seen before the play card covers him.)
  const toCard = (b: Beat | null) => {
    const show = !!b?.lit && arcadeOn() && !!sess.sig?.icon && starred.current !== sess.reports.length;
    if (show) starred.current = sess.reports.length;
    setStage(show ? "takeover" : "huddle");
  };
  // He turns his takeover on, on the play card. The same down comes back with it on, after its moment.
  const turnOn = () => {
    if (!sess.takeOver()) return;
    const b = sess.next();
    if (!b) return;
    setBeat(b);
    toCard(b);
  };
  // What he wears today, for the gear's owner to draw (rebuild/gameday/gear3d.ts). The world side registers its
  // dresser when its own module loads, so load it before the first snap.
  const gear = useMemo(() => {
    const outfit = ask.player.gear?.[ask.home ? "home" : "away"] ?? ask.player.gear?.["home"];
    return outfit ? { [sess.me.id]: outfit } : undefined;
  }, [ask, sess]);
  // (The arcade look's field waits for it before it makes a man: without that he had none of it on in the first game on a phone.)
  const [world] = useState(() => {
    const w = import("../world").then((m) => (arcadeOn() ? m.gearReady() : null));
    if (arcadeOn()) gearComing(w);
    return w.catch(() => null);
  });
  useEffect(() => () => void world.then((off) => off?.()), [world]);
  // (While he reads the card before kick-off: the field's own code and the men come down, about 2.6 MB the first time, so "Taking the field…" doesn't wait for them.)
  useEffect(() => {
    void import("@/components/rebuild/gameday/stage3d").then((m) => m.stageReady()).catch(() => undefined);
    void import("@/components/rebuild/gameday/overlay3d").catch(() => undefined);
  }, []);
  // (How they take the end of it: those moves come once he has played a down, so that they are here by then and in nobody's way before.)
  const played = sess.reports.length > 0;
  useEffect(() => {
    if (played && arcadeOn()) void want("nfl-cheer"), void want("nfl-after");
  }, [played]);
  const looks = useMemo(() => ({ ...(arcadeOn() ? looksOf(ask) : {}), [sess.me.id]: { skin: ask.player.look.skin, hair: ask.player.look.hair, hero: heroLook(ask.player.look) } }), [ask, sess]);
  const down = beat?.down ?? null;
  /** The two teams lined up, for the field that is built behind the card before kick-off. */
  const [lined] = useState(() => (sess.arcade ? sess.lineUp() : null));
  // A receiver's or tight end's first run play on this phone: what a block is for. (Told once.)
  const blocks = sess.arcade && (pos === "WR" || pos === "TE") && !!down && down.sim.o.play.kind === "run" && down.sim.o.play.run?.carrier !== down.me.role;
  const [toldBlock, setToldBlock] = useState(() => {
    try {
      return !!localStorage.getItem(BLOCKED);
    } catch {
      return true;
    }
  });
  const firstBlock = blocks && !toldBlock;
  const own = sess.sig?.icon ? { name: sess.sig.name, icon: sess.sig.icon, i: sliceIndex(SKILL[pos], sess.sig.slice), note: takeLine(pos, sess.sig.id, sess.sig.note) } : null;
  const lit = !!beat?.hot;
  const under = useMemo(() => (lit && own ? groundArt(own.icon, own.i) : undefined), [lit, own?.icon, own?.i]);
  const comes = beat?.lit ? comesOn(pos, sess.sig?.slice) : undefined;
  const career = useMemo(() => (down ? { me: sess.me.id, under, comes, star: stage === "takeover", job, step: () => ((stage === "end" || stage === "walk") && field ? undefined : down.step()), last: stage === "end" ? last : null, leaves: stage === "walk" ? leaves : undefined, idle: () => down.idle, anims: sess.anims, gear, looks } : undefined), [down, sess, job, gear, looks, under, comes, stage, last, field, leaves]);
  // (A line he has been told twice today isn't told again: the banner says what happened.)
  const said = useRef(new Map<string, number>());
  const newLine = useMemo(() => !!rep && saidTwice(said.current, rep.line), [rep]);
  const graded = rep && !beat?.q.two && rep.score !== 0 && (
    <span className={`rounded px-2 py-0.5 ${small("text-[11px]")} font-black uppercase tracking-wider ${rep.score > 0 ? "bg-primary text-primary-foreground" : "bg-destructive text-destructive-foreground"}`}>
      Your grade {rep.score > 0 ? "up" : "down"}
    </span>
  );
  const [replaying, setReplaying] = useState(false);
  /** Fourth down, and he didn't get there: said in words of its own over the field. */
  const stopped = !!rep && beat?.q.down === 4 && !rep.result.td && !/^(int|fum)$/.test(rep.result.kind) && rep.result.yards < beat.q.togo;
  // After a down, move on by itself if the person doesn't.
  useEffect(() => {
    // (A replay is watched to its end, or tapped away.)
    if (stage !== "after" || !rep || replaying) return;
    const big = rep.result.td || rep.result.kind === "int" || Math.abs(rep.score) >= 1.5;
    // (Arcade: never gone before the line and "Your grade up" can be read, and no longer for a line that isn't there: one told twice isn't told again.)
    const t = setTimeout(() => booked(), sess.arcade ? Math.max(rep.result.td && onD === !!rep.result.defTd ? DANCE : big ? 2800 : 1700, standsFor(`${newLine ? rep.line : ""} ${stopped ? STOPPED : ""}`.trim(), !!graded) * 1000) : big ? 5200 : 3400);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, rep, replaying]);

  const onResult = (_r: PlayResult) => {
    if (!down || stage === "after" || stage === "end" || stage === "walk") return;
    const report = down.report();
    // (Written down the moment it is over: leaving now doesn't give him the down again.)
    keepSession(book.ask, book.o, sess, sess.keptDown(report));
    setRep(report);
    setStage("after");
  };
  const g = sess.game;
  const q = beat?.q;
  const grade = gradeSoFar(pos, sess.reports);
  const over = stage === "final" || stage === "end" || stage === "walk";
  const forTwo = !!q?.two || stage === "two";
  const late2 = (stage === "huddle" || stage === "play") && (phase === "pre" || stage === "huddle") ? sess.twoMinute : null;
  const press = (p: Press) => {
    if (!sess.press(p)) return;
    keepSession(book.ask, book.o, sess);
    if (p === "spike") toNext();
    else bump((n) => n + 1);
  };
  const header = (
    <ScoreBug late={late2 && (late2.left || late2.spike) ? <TwoMinute left={late2.left} spike={late2.spike} onTimeout={() => press("timeout")} onSpike={() => press("spike")} /> : undefined} home={asTeam(home)} away={asTeam(away)} score={g.score} q={g.q} clock={g.clock} down={over || forTwo ? undefined : q?.down} togo={over || forTwo ? undefined : q?.togo} yl={over || stage === "two" ? undefined : q?.yl} note={over ? "Final" : forTwo ? (q?.two ? "For two" : "Touchdown") : (ask.stakes ?? "")} onClose={onQuit} />
  );
  const leaveNote = "You can leave. Play this game again and it goes on from here.";

  // Back into a game that was cut off: he has read what comes before the first down. (Once; nothing kept, and the card is there.)
  const wentBack = useRef(false);
  useEffect(() => {
    if (!resume || wentBack.current || stage !== "intro" || !sess.downs.length) return;
    wentBack.current = true;
    toNext();
  });

  // Behind the scene a game starts with, by somebody who has seen it a few times and has said how he plays: straight to the first down.
  const behind = useRef(isCovered() && startsSeen() >= LEARN);
  useEffect(() => {
    if (!behind.current || stage !== "intro" || !lined || sess.downs.length) return;
    behind.current = false;
    if (!askThumb) toNext();
  });

  // ---- before kick-off
  if (stage === "intro") {
    return (
      <Screen team={us} leaveNote={leaveNote} className="flex flex-col bg-background">
        {lined && <FieldAhead sim={lined} kit={kit} gear={gear} looks={looks} />}
        <div className="relative">{header}</div>
        <div className="relative [container-type:size] flex min-h-0 flex-1 items-center justify-center px-6 pb-2">
          {/* (Kick off is always on the screen: what doesn't fit scrolls under it.) */}
          <div className="max-h-full w-full max-w-lg overflow-y-auto overscroll-contain rounded-2xl border border-border bg-surface p-4 [@container(max-height:420px)]:max-w-3xl [@container(max-height:420px)]:py-2" style={{ touchAction: "pan-y" }}>
            {/* (A phone held sideways: who it is on the left, how to play on the right, so that every line is there above Kick off.) */}
            <div className="[@container(max-height:420px)]:grid [@container(max-height:420px)]:grid-cols-[2fr_3fr] [@container(max-height:420px)]:gap-x-5">
            <div>
            <div className={`${small("text-[11px]")} font-bold uppercase tracking-widest text-muted-foreground`}>
              {ask.mode === "moments" ? "Moments" : "Full game"} · {POS_LABEL[pos]}
            </div>
            <div className="mt-1 font-display text-3xl [@container(max-height:420px)]:mt-0 [@container(max-height:420px)]:text-2xl leading-none">
              {ask.home ? "vs" : "at"} {ask.them.name}
            </div>
            {ask.stakes && <div className="mt-1 text-sm font-semibold text-[var(--tm-ink)]">{ask.stakes}</div>}
            {sess.downs.length > 0 && (
              <div className="mt-1 text-sm font-semibold">
                Where you left it: {ask.us.ab} {sess.score[0]}, {ask.them.ab} {sess.score[1]}.
              </div>
            )}
            {/* (Sideways, and asked for his thumb as well: there is no room for all of it, and this he sees again before every other game.) */}
            <p className={`mt-2 text-[13px] leading-snug text-muted-foreground ${askThumb ? "[@container(max-height:420px)]:hidden" : ""}`}>
              {ask.mode === "moments" ? "You play the snaps that decide it. The rest runs with you in the lineup." : ask.role.share >= 0.95 ? "You play every snap you're on the field for. The rest fast-forwards." : sess.arcade && pos !== "QB" ? "You play the snaps the coach gives you. The rest fast-forwards." : "You play the drives the coach gives you. The rest fast-forwards."}
            </p>
            {/* (Asked this once, so above the reading: under it nobody would see it before Kick off.) */}
            {askThumb && <MovesPicker value={prefs.moves ?? "swipe"} onChange={(moves) => setPrefs({ moves })} />}
            {job === "skill" && !(sess.arcade && duels(pos)) && (
              <button type="button" role="switch" aria-checked={!!prefs.routeHelp} onClick={() => setPrefs({ routeHelp: !prefs.routeHelp })} className="mt-3 flex min-h-11 w-full items-center justify-between gap-3 rounded-lg bg-secondary px-3 py-2 text-left [@container(max-height:420px)]:mt-1 [@container(max-height:420px)]:py-0">
                <span>
                  <span className="block text-[13px] font-bold">Route help</span>
                  <span className={`block text-[12px] leading-snug text-muted-foreground ${askThumb ? "[@container(max-height:420px)]:hidden" : ""}`}>{prefs.routeHelp ? "Let go of the stick and he runs the route himself." : "Every step is yours. The drawn route is only a suggestion."}</span>
                </span>
                <span className={`shrink-0 rounded px-2 py-1 text-xs font-black ${prefs.routeHelp ? "bg-primary text-primary-foreground" : "bg-background"}`}>{prefs.routeHelp ? "On" : "Off"}</span>
              </button>
            )}
            </div>
            <div>
            <ul className="mt-2 space-y-1.5 text-[13px] leading-snug">
              {[...(sess.arcade && (duels(pos) || (DUELS.on && pos === "RB")) ? howDuel(pos) : HOW[pos]).filter((x) => !sess.arcade || !x.startsWith("With the ball")).map((x) => (sess.arcade && x === HOW.QB[0] ? QB_THUMBS : sess.arcade && prefs.moves !== "buttons" && HOW_SWIPE[pos] && x.startsWith(HOW_SWIPE[pos]![0]) ? HOW_SWIPE[pos]![1] : sess.arcade && pos === "EDGE" && x.startsWith(HOW_EDGE_BUTTONS[0]) ? HOW_EDGE_BUTTONS[1] : sess.arcade && x.startsWith("Once you're free") ? SACK : x)), ...(sess.arcade ? [...(onD ? [HOW_DEF_THUMBS] : []), onD ? HOW_ARCADE.def : askThumb ? HOW_ARCADE.asked : prefs.moves === "buttons" ? HOW_ARCADE.buttons : HOW_ARCADE.ball, ...(pos === "QB" ? ["A free rusher about to hit you: DODGE as he arrives."] : []), ...HOW_TWO] : [])].map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
            {!!ask.goals?.length && (
              <ul className="mt-2 text-[13px] leading-snug">
                {ask.goals.map((x) => (
                  <li key={x.k + x.v}>Goal: {x.t}</li>
                ))}
              </ul>
            )}
            </div>
            </div>
            <div className="sticky -bottom-4 -mx-4 -mb-4 bg-surface px-4 pb-4 pt-3 [@container(max-height:420px)]:-bottom-2 [@container(max-height:420px)]:-mb-2 [@container(max-height:420px)]:pb-2 [@container(max-height:420px)]:pt-1.5">
              <button type="button" onClick={() => (askThumb && setPrefs({ moves: prefs.moves ?? "swipe" }), clockIt("kickoff"), toNext())} className="rb-cta w-full">
                {sess.downs.length ? "Go on" : "Kick off"}
              </button>
            </div>
          </div>
        </div>
      </Screen>
    );
  }

  // ---- the final whistle
  if (stage === "final" && final.current) {
    const r = final.current;
    return (
      <Screen team={us} leaveNote={leaveNote} className="flex flex-col bg-background">
        {header}
        <div className="flex min-h-0 flex-1 items-center justify-center px-6">
          <div className="flex max-h-full w-full max-w-2xl items-stretch gap-3">
            <div className="flex w-[150px] shrink-0 flex-col items-center justify-center rounded-2xl border border-border bg-surface p-3 text-center">
              <div className={`${small("text-[11px]")} font-bold uppercase tracking-widest text-muted-foreground`}>Your grade</div>
              <div className="font-display text-6xl leading-none text-[var(--tm-ink)]">{letter(r.grade)}</div>
              <div className="mt-1 text-xs tabular-nums text-muted-foreground">{r.grade} of 100</div>
              <div className={`mt-2 rounded px-2 py-0.5 text-xs font-bold ${r.won ? "bg-primary text-primary-foreground" : "bg-secondary"}`}>
                {r.won ? "Won" : r.score[0] === r.score[1] ? "Tied" : "Lost"} {r.score[0]}-{r.score[1]}
              </div>
            </div>
            <div className="min-w-0 flex-1 overflow-y-auto overscroll-contain rounded-2xl border border-border bg-surface p-3" style={{ touchAction: "pan-y" }}>
              <div className={`${small("text-[11px]")} font-bold uppercase tracking-widest text-muted-foreground`}>Your line</div>
              <div className="mt-0.5 text-sm font-semibold leading-snug">{lineText(pos, r.stats)}</div>
              {sess.arcade && sess.afterKick && <div className="mt-1 text-[13px] leading-snug">{ranOut(sess.afterKick)}</div>}
              {r.moments.length > 0 && (
                <ul className="mt-2 text-[13px] leading-snug">
                  {r.moments.slice(0, 3).map((m, i) => (
                    <li key={i}>{m.text}</li>
                  ))}
                </ul>
              )}
              {r.goals && ask.goals && (
                <ul className="mt-2 text-[13px] leading-snug">
                  {ask.goals.map((x, i) => (
                    <li key={x.k + x.v} className={r.goals?.[i] ? "" : "text-muted-foreground"}>
                      {r.goals?.[i] ? "Done" : "Missed"}: {x.t}
                    </li>
                  ))}
                </ul>
              )}
              {Object.keys(r.fired).length > 0 && (
                <div className="mt-2 text-[13px] leading-snug">
                  <span className="text-muted-foreground">What made the difference: </span>
                  {Object.entries(r.fired)
                    .sort((x, y) => y[1] - x[1])
                    .slice(0, 4)
                    .map(([id, n]) => `${badgeName(id)}${n > 1 ? ` x${n}` : ""}`)
                    .join(", ")}
                </div>
              )}
              {r.injury && <div className="mt-2 text-[13px] font-semibold text-destructive">{r.injury.what}. {arcadeOn() && book.ask.level === "hs" ? "You'll play through it." : `Out about ${r.injury.weeks} ${r.injury.weeks === 1 ? "week" : "weeks"}.`}</div>}
              <div className="sticky -bottom-3 -mx-3 -mb-3 bg-surface px-3 pb-3 pt-3">
                <button type="button" onClick={() => (dropNight(nightOf(book.ask)), onDone(r))} className="rb-cta w-full">
                  Done
                </button>
              </div>
            </div>
          </div>
        </div>
      </Screen>
    );
  }
  const two = stage === "two" ? sess.asksTwo : null;
  if (two) {
    const say = (p: Press) => {
      if (!sess.press(p)) return;
      keepSession(book.ask, book.o, sess);
      toNext();
    };
    return (
      <Screen team={us} leaveNote={leaveNote} className="flex flex-col bg-background">
        <TwoChoice kit={kit} who={{ off: sess.game.L[ask.home ? 0 : 1], def: sess.game.L[ask.home ? 1 : 0] }} {...two} header={header} onKick={() => say("one")} onGo={() => say("two")} />
      </Screen>
    );
  }
  if (stage === "mykick" && mine1) {
    const [ours, theirs] = [sess.game.L[ask.home ? 0 : 1], sess.game.L[ask.home ? 1 : 0]];
    return (
      <Screen team={us} leaveNote={leaveNote} className="bg-background">
        <MyKick
          key={`mine:${sess.shots.length}`}
          ask={mine1}
          kit={onD ? kickKit : kit}
          who={{ off: ours, def: theirs }}
          onDone={(word) => {
            sess.kicked(word);
            keepSession(book.ask, book.o, sess);
            toNext();
          }}
        />
      </Screen>
    );
  }
  if (stage === "kick" && kick) {
    const [mine, theirs] = [sess.game.L[ask.home ? 0 : 1], sess.game.L[ask.home ? 1 : 0]], k = kick;
    return (
      <Screen team={us} leaveNote={leaveNote} className="bg-background">
        <KickWatch key={`${sess.reports.length}:${kicks.length}`} kick={k} kit={k.ours === onD ? kickKit : kit} who={k.ours ? { off: mine, def: theirs } : { off: theirs, def: mine }} onDone={(tapped) => {
          if (tapped && sess.arcade) (hurry.current = true), special(k) || skipped.current.push(k);
          const rest = inHurry(kicks.slice(1));
          if (rest.length) setKicks(rest);
          else if (mine1) setStage("mykick");
          else if (beat) goOn(beat);
          else toEnd();
        }} />
      </Screen>
    );
  }
  if (!beat || !down || !q) return <Screen team={us} className="bg-background">{header}</Screen>;
  if (stage === "play" || stage === "after") left.current = { down, career, score: [g.score[0], g.score[1]], q: q.q, clock: q.clock };
  // On the sideline the field behind is the play he just came off, never the next one with him already lined up in it.
  const was = stage === "sideline" ? left.current : null;
  // Coming off: the next snap's line-up, with the man replacing him running on.
  const walk = stage === "sideline" ? (beat.sat?.walk ?? null) : null;

  const sim = (stage === "end" || stage === "walk") && field ? field : walk ? walk.sim : was ? was.down.sim : down.sim;
  const r = rep?.result ?? null;
  const play = sim.o.play;
  const tools = sess.tools;
  const atLine = job === "qb" && stage === "play" && !sim.result && (sim.phase === "pre" || sim.phase === "motion");
  const redraw = () => bump((n) => n + 1);
  // (Arcade: before the snap one box at a time, the takeover's meter small in a corner; in play only the first read, until the ball leaves.)
  const arc = arcadeOn();
  const corner = (meter: React.ReactNode) => (arc ? <div className="relative h-0 w-full"><div className="absolute right-2 top-0 origin-top-right scale-75">{meter}</div></div> : meter);
  return (
    <Screen team={us} leaveNote={leaveNote} extra={thumb} className="flex select-none flex-col bg-background" style={{ touchAction: "none" }}>
      <PlayField
        sim={sim}
        onShown={arc ? () => (clockIt("field"), setShown(true)) : undefined}
        onFrame={arc ? (s) => setGone(s.phase === "air" || s.phase === "run" || s.phase === "ret" || s.phase === "done") : undefined}
        kit={kit}
        side={onD ? "d" : "o"}
        locked={stage === "huddle" || stage === "sideline" || stage === "takeover" || (stage === "after" && !sim.result)}
        ready={ready}
        toGo={stage === "after" || over ? 0 : q.togo}
        board={stage === "after" || over ? undefined : [q.score[0], q.score[1], q.down, q.togo]}
        opening={sess.reports.length === 0 && g.q === 1 && stage === "huddle" ? `${ask.seed}:${ask.us.ab}:${ask.them.ab}` : undefined}
        onReplay={setReplaying}
        onPhase={setPhase}
        onResult={onResult}
        tap={prefs.tap}
        sound={prefs.sound}
        buzz={prefs.buzz}
        bug={stage === "sideline" || stage === "takeover" ? null : header}
        calling={!!walk || stage === "takeover"}
        career={walk ? { me: sess.me.id, job, step: () => walk.step(), idle: () => false, anims: sess.anims, gear, looks } : was ? was.career : career}
        busy={atLine && !!tray}
        onLine={redraw}
        onPick={
          atLine && tools.includes("hot")
            ? (s) => {
                if (!s) return setTray(null);
                setPicked(s);
                setTray("hot");
              }
            : atLine && tray
              ? () => setTray(null)
              : undefined
        }
        top={
          stage === "sideline" || stage === "takeover" || stage === "end" || stage === "walk" ? null : stage === "after" && r && rep && saidLow(r) ? (
            <TouchdownStrip r={r} def={onD} word={q.two ? tryWord(r) : undefined}>
              {!!sess.arcade && !onD && !q.two && moved(r) && r.yards >= q.togo && <span className="jp-first-down">First down</span>}
              {sess.arcade && q.down === 4 && !r.td && r.kind !== "int" && r.kind !== "fum" && r.yards < q.togo && <span className="jp-chip">{onD ? "Stopped on fourth down. Your ball" : "Stopped on fourth down. Their ball"}</span>}
              {graded}
              {newLine && <span className="jp-chip">{rep.line}</span>}
            </TouchdownStrip>
          ) : stage === "after" && r && rep ? (
            <div className="mx-3 mt-3 flex flex-col items-center gap-1.5">
              {/* (Said nowhere before: a man who had never seen the game didn't know why the ball was suddenly theirs.) */}
              <ResultBanner r={r} def={onD} two={!!q.two} first={!!sess.arcade && !onD && !q.two && moved(r) && r.yards >= q.togo} />
              {sess.arcade && q.down === 4 && !r.td && r.kind !== "int" && r.kind !== "fum" && r.yards < q.togo && <span className="jp-chip">{onD ? "Stopped on fourth down. Your ball" : "Stopped on fourth down. Their ball"}</span>}
              {newLine && <span className="jp-chip">{rep.line}</span>}
              {graded}
            </div>
          ) : stage === "huddle" ? (
            (() => {
              const meter = own && !beat.ready ? (beat.lit && starred.current !== sess.reports.length ? <TakeoverCall mine={arc} {...own} /> : <TakeoverMeter mine={arc} {...own} fill={beat.hot ? beat.hotLeft / sess.lasts : beat.heat} on={beat.hot} left={sess.waitsOn ? "Still on" : `${beat.hotLeft} ${beat.hotLeft === 1 ? "snap" : "snaps"}`} />) : null;
              const called = !!own && beat.lit && starred.current !== sess.reports.length;
              const since = beat.since.length > 0 && !beat.sat && (
                <div className="max-w-md border-l-4 border-[var(--tm-ink)] bg-background/90 px-3 py-1.5 text-left text-xs leading-5">
                  {beat.since.map((l, i) => (
                    <div key={i}>{l}</div>
                  ))}
                </div>
              );
              const why = beat.why && <span className="jp-first-down">{beat.why}</span>;
              const note = own?.note && starred.current === sess.reports.length && <span className="jp-chip">{own.note}</span>;
              const wrap = `mt-2 flex flex-col gap-1 ${sim.oo ? "items-start pl-3" : "items-center"}`;
              if (!arc)
                return (
                  <div className={wrap}>
                    {meter}
                    {note}
                    {why}
                    {since}
                  </div>
                );
              // (The last drive's line first, then the next.)
              const turns: Turn[] = [];
              const told = kicksSaid(skipped.current);
              if (told) turns.push({ words: told, box: <span className="jp-chip">{told}</span> });
              if (since) turns.push({ words: beat.since.join(" "), box: since });
              if (why) turns.push({ words: beat.why!, box: why });
              if (note) turns.push({ words: own!.note!, box: note });
              return (
                <div className={wrap}>
                  {!called && meter && corner(meter)}
                  {called ? meter : <InTurn key={sess.reports.length} turns={turns} shown={shown} />}
                </div>
              );
            })()
          ) : (sim?.oo || sim?.gap) && stage === "play" && phase !== "pre" ? null : (
            <div className="mt-2 flex flex-col items-center gap-1">
              {atLine && <MotionTell sim={sim} />}
              {/* (The story's own line: at the line for his first snap, gone with the snap. Not in the huddle, where the run-out covers it.) */}
              {arc && sess.reports.length === 0 && phase === "pre" && sess.wet && <span className="jp-first-down">{WET_WORD[sess.wet]}</span>}
              {arc && sess.reports.length === 0 && phase === "pre" && ask.note && <span className="jp-chip">{ask.note}</span>}
              {!tray && !(arc && gone && !atLine) && <span className="jp-chip">{down.task}</span>}
              {!arc && atLine && tools.length === 0 && <span className="jp-chip">Tap the field to snap</span>}
              {!arc && atLine && !tray && tools.length > 0 && <span className="jp-chip">They&apos;re showing {LOOK_NAME[sim.o.look].toLowerCase()}</span>}
              {own ? beat.hot && phase === "pre" && corner(<TakeoverMeter mine={arc} {...own} fill={beat.hotLeft / sess.lasts} on left={sess.waitsOn ? "Still on" : `${beat.hotLeft} ${beat.hotLeft === 1 ? "snap" : "snaps"}`} />) : beat.hot && sess.sig && <span className="jp-first-down">{sess.sig.name} is on</span>}
            </div>
          )
        }
        panel={
          stage === "sideline" || stage === "takeover" || stage === "end" || stage === "walk" ? null : stage === "after" ? (
            <button type="button" onClick={() => booked(true)} className="rb-cta w-full">
              Next snap
            </button>
          ) : stage === "huddle" ? (
            <div className="flex items-stretch gap-2 rounded-xl border border-white/15 bg-background/85 p-2 backdrop-blur-md">
              <div className="min-w-0 flex-1 px-1">
                <div className={`${small("text-[10px]")} font-bold uppercase tracking-widest text-muted-foreground`}>
                  {q.two ? "For two, from the 5" : <>{ord(q.down)} &amp; {q.togo} on {spot(q.yl)}</>} · {onD ? sim.oo?.guard ? "You and him" : `Coach calls ${LOOK_NAME[sim.o.look].toLowerCase()}` : `Coach calls ${play.name}`}
                  {grade != null && <span className="ml-2 text-foreground">Grade {letter(grade)}</span>}
                  {job === "skill" && <span className="ml-2 text-foreground">QB trust {Math.round(sess.trustNow)}</span>}
                  {sess.sig && !own && <span className="ml-2 text-[var(--tm-ink)]">{beat.hot ? `${sess.sig.name} is on` : `${sess.sig.name} ${Math.round(beat.heat * 100)}%`}</span>}
                </div>
                <div className="mt-0.5 text-[15px] font-semibold leading-snug">{down.task}</div>
                {arc && own && beat.ready && <TakeoverLine />}
                {firstBlock && <div className="mt-0.5 text-[13px] leading-snug">Most plays go somewhere else. On this one you clear the way: run to the ringed man and tap BLOCK as he reaches you. A good block lifts your grade.</div>}
                {sim?.oo?.guard && <div className="text-xs text-muted-foreground">Flick the field to pick your side of him. Up: right in his face. Down: give ground.</div>}
                {beat.options.length > 1 && (
                  <div className="mt-1.5 flex gap-1.5">
                    {beat.options.map((o, i) => (
                      <button
                        key={o.play.id}
                        type="button"
                        aria-pressed={o.play.id === play.id}
                        onClick={() => (sess.choose(i), bump((n) => n + 1))}
                        className={`min-w-0 flex-1 rounded-lg px-2 py-1.5 text-left ${o.play.id === play.id ? "bg-primary text-primary-foreground" : "bg-secondary"}`}
                      >
                        <div className="truncate text-[13px] font-bold leading-tight">{o.play.name}</div>
                        <div className={`line-clamp-2 ${small("text-[10px]")} leading-tight opacity-80`}>{i === 0 ? "Coach's call" : o.why}</div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
              {own && beat.ready && (
                <div className="flex shrink-0 items-center">
                  <TakeoverMeter mine={arc} {...own} fill={1} on={false} ready onTap={turnOn} />
                </div>
              )}
              <button type="button" onClick={() => (firstBlock && (setToldBlock(true), blockTold()), setStage("play"), job === "qb" ? undefined : setReady(true))} className="jp-snap !ml-0">
                {job === "qb" ? "BREAK" : "READY"}
                <span>{job === "qb" ? "then tap to snap" : "the ball is snapped for you"}</span>
              </button>
            </div>
          ) : atLine && tools.length > 0 ? (
            <LineBar
              sim={sim}
              checks={tray === "audible" ? sess.checks() : []}
              history={sess.history}
              tray={tray}
              setTray={setTray}
              picked={picked}
              setPicked={setPicked}
              onChange={redraw}
              tools={tools}
              onSnap={() => {
                setTray(null);
                sim.snap();
              }}
            />
          ) : null
        }
      />
      {stage === "walk" && <button type="button" aria-label="Go on" onClick={() => performance.now() - (leaves?.at ?? 0) >= STILL && card()} className="absolute inset-0 z-20" />}
      {stage === "end" && <button type="button" aria-label="Go on" onClick={() => seen.current >= SEEN.still && card()} className="absolute inset-0 z-20" />}
      {stage === "takeover" && own && <TakeoverOn key={sess.reports.length} own={own} who={ask.player.last} onDone={() => setStage("huddle")} />}
      {stage === "sideline" && beat.sat && <Sideline
          key={sess.reports.length}
          sat={beat.sat}
          first={sess.reports.length === 0}
          empty={!was && !walk}
          bug={(at) => {
            const s: [number, number] = at ? (ask.home ? [at.us, at.them] : [at.them, at.us]) : (was?.score ?? [0, 0]);
            return <ScoreBug home={asTeam(home)} away={asTeam(away)} score={s} q={at?.q ?? was?.q ?? 1} clock={at?.left ?? was?.clock ?? 900} onClose={onQuit} />;
          }}
          onBack={() => toCard(beat)}
        />}
    </Screen>
  );
}

type Turn = { words: string; box: React.ReactNode };
/** One box after another, each for as long as it takes to read, then none. */
function InTurn({ turns, shown }: { turns: Turn[]; shown: boolean }) {
  const [n, setN] = useState(0);
  const at = useRef<HTMLDivElement>(null);
  const words = turns[n]?.words;
  useEffect(() => {
    if (words === undefined || !shown) return;
    // (Its time only runs while it can be seen: not behind the loading screen or the game's opening.)
    let left = Math.max(1.8, readFor(words)) * 1000;
    const t = setInterval(() => {
      if (at.current?.closest("[data-opening]")) return;
      left -= 200;
      if (left <= 0) setN((v) => v + 1);
    }, 200);
    return () => clearInterval(t);
  }, [n, words, shown]);
  return <div ref={at}>{turns[n]?.box}</div>;
}
