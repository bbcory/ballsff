/**
 * Jump In online — one head-to-head match on this phone.
 *
 * Seat 0 (the host) runs every down and owns the match state; seat 1 mirrors
 * it (lib/rebuild/play/net.ts). Each down has three parts on both phones:
 *   call   – both pick off their call sheet (one tap locks it in); fourth
 *            down adds Punt / Field goal. 20 s, then a suggested call goes.
 *   play   – at the line both can still change things (audibles, hot routes,
 *            motion, protection; the coverage), sent as ordinary inputs and
 *            applied by the host. Then the offense snaps it; the host sends the field 8 times a second and the
 *            other phone fills in between (and moves its own player at once).
 *   result – a couple of seconds, then the next call.
 * Nothing here reads or writes a Rebuild save.
 */
import { GameScreen } from "./sideways";
import { useEffect, useMemo, useRef, useState } from "react";

import { makeRng } from "@/lib/games/rng";
import type { Lineup } from "@/lib/rebuild/depth";
import { quickChecks, suggestLooks, suggestPlays } from "@/lib/rebuild/play/ai";
import { graceFor, hearLag, newLag, nextLate } from "@/lib/rebuild/play/arcade";
import { ALL_LOOKS, ALL_PLAYS, callCode, callFor, readCall, type Call, type DefLook, type Play, type Slot } from "@/lib/rebuild/play/design";
import type { KickInput } from "@/lib/rebuild/play/kick";
import { applyDown, applyFourth, applyTryKick, arcadeOf, DEFAULT_RULES, downSeed, driveLabel, fieldGoal, MATCH_KICKER, rulesLine, styleEase, TRY_AT, tryOptions, type FourthChoice, type MatchState } from "@/lib/rebuild/play/match";
import { acceptInput, applySnapshot, hostView, lateBy, makeMirror, pingFor, pingSnap, snapshotOf, STICK_EVERY, stickOut, type NetInput, type Snapshot } from "@/lib/rebuild/play/net";
import { PlaySim, type PlayResult } from "@/lib/rebuild/play/sim";
import { FIRST_DOWN, FirstDown, saysDark } from "@/lib/rebuild/play/first-down";
import { arcadeOn } from "@/lib/rebuild/arcade";
import type { Team } from "@/lib/rebuild/types";

import { kitFor, kitForDefense } from "./draw";
import { ScoreBug } from "./hud";
import { KickMeter } from "./kick-meter";
import { PlayField, type FieldPhase } from "./play-field";
import { CallSheet, DefenseSheet, LookStrip, PlayStrip, SUGGESTED } from "./call-sheet";
import { nextDefRole, takeRole } from "./calls";
import { DefenseBar, LineBar, MotionTell, type Tray } from "./line-bar";
import { ResultBanner, tryWord } from "./banner";
import { saidLow, TouchdownStrip } from "./td-strip";
import { winBurst } from "./final";
import { sfx } from "./sound";
import { TeamMark } from "@/components/rebuild/kit";
import { JumpSettings, starsIn, useJumpPrefs } from "./prefs";

/** How the two phones reach each other. The app uses a realtime broadcast channel; tests use the browser's own. */
export interface Transport {
  send: (type: string, payload: unknown) => void;
  on: (fn: (type: string, payload: unknown) => void) => void;
  close: () => void;
}

interface CallMsg {
  n: number;
  seat: 0 | 1;
  /** The whole call (design.ts callCode); a plain play id is a call too. */
  play?: string;
  look?: DefLook;
  role?: string;
  fourth?: FourthChoice;
  /** Arcade, after a touchdown: kick it for 1 (a play instead goes for 2). */
  one?: true;
  /** The meter for a punt or field goal (the host works out what it does). */
  kick?: KickInput | null;
}
interface DownMsg {
  n: number;
  /** callCode of the call; empty on the defense's phone, which is never told. */
  play: string;
  look: DefLook;
  role: string;
}

/** Time at the line before the ball is snapped for you. Long enough to read them and check to something else. */
const SNAP_SECONDS = 20;
const noKicks = (m: MatchState) => (m.rules ?? DEFAULT_RULES).fourth === "go";
const ord = (n: number) => ["", "1st", "2nd", "3rd", "4th"][n] ?? `${n}th`;
const spot = (yl: number) => (yl === 50 ? "the 50" : yl < 50 ? `own ${yl}` : `opp ${100 - yl}`);

export function OnlineMatch({
  seat,
  matchId,
  start,
  teams,
  lineups,
  names,
  transport,
  onOver,
  onScore,
  onLeave,
}: {
  seat: 0 | 1;
  /** Names this match on this phone, so a reload or a dropped connection picks it back up where it was. */
  matchId?: string | undefined;
  /** The match as it starts (same on both phones: it comes from the room's seed). */
  start: MatchState;
  /** By seat. */
  teams: [Team | undefined, Team | undefined];
  lineups: [Lineup, Lineup];
  names: [string, string];
  transport: Transport;
  /** The match ended on this phone: report the score. `left` = the other phone went away and this one took the win. */
  onOver: (score: [number, number], dispute?: boolean, left?: boolean) => void;
  /** The score as of the last finished down, whenever it changes. */
  onScore?: ((score: [number, number]) => void) | undefined;
  onLeave: () => void;
}) {
  const host = seat === 0;
  const saveKey = matchId ? `bb-jump-match-${matchId}` : "";
  const [m, setMRaw] = useState<MatchState>(() => {
    // Both phones keep the match as of the last finished down, so either one can drop out and come back.
    try {
      const raw = saveKey ? window.localStorage.getItem(saveKey) : null;
      const kept = raw ? (JSON.parse(raw) as MatchState) : null;
      if (kept && kept.seed === start.seed && kept.snap >= start.snap) return kept;
    } catch {
      /* private mode: nothing kept */
    }
    return start;
  });
  const setM = (next: MatchState) => {
    setMRaw(next);
    try {
      if (saveKey) window.localStorage.setItem(saveKey, JSON.stringify(next));
    } catch {
      /* nothing kept */
    }
  };
  const mRef = useRef(m);
  mRef.current = m;
  const downRef = useRef<DownMsg | null>(null);
  /** The joining phone's own count of the score, from the results it watched. If the host's ever differs, the match isn't rated. */
  const expect = useRef<{ snap: number; score: [number, number] } | null>(null);
  const disputed = useRef(false);
  /** The match as it stood when this down was lined up (what the joining phone books its own result onto). */
  const baseM = useRef<MatchState | null>(null);
  const goneAt = useRef(0);
  const [goneFor, setGoneFor] = useState(0);
  const [stage, setStage] = useState<"call" | "play" | "result">("call");
  const [down, setDown] = useState<DownMsg | null>(null);
  const [last, setLast] = useState<{ r: PlayResult; mine: boolean; def: boolean; two?: boolean | undefined } | null>(null);
  const [phase, setPhase] = useState<FieldPhase>("pre");
  const [prefs, setPrefs] = useJumpPrefs();
  /** Who you play on defense: starts as your saved choice, and what you pick here carries from down to down. */
  const role = useRef<string>(prefs.defRole);
  const [settings, setSettings] = useState(false);
  const rules = m.rules ?? DEFAULT_RULES;
  const CALL_SECONDS = rules.pick;
  const simExtras = { ease: styleEase(rules), speed: rules.turbo ? 1.12 : undefined };
  const [left, setLeft] = useState(CALL_SECONDS);
  const [kicking, setKicking] = useState(false);
  const [locked, setLocked] = useState(false);
  const [peer, setPeer] = useState<"wait" | "here" | "gone">("wait");
  const heard = useRef(0);
  // My call for this down.
  const [pick, setPick] = useState<Play | null>(null);
  const [tray, setTray] = useState<Tray>(null);
  /** The whole playbook, opened again from the line. */
  const [book, setBook] = useState(false);
  const [picked, setPicked] = useState<Slot | null>(null);
  const [lineN, setLineN] = useState(0);
  const bump = () => setLineN((n) => n + 1);
  const [snapLeft, setSnapLeft] = useState(SNAP_SECONDS);
  const [fourth, setFourth] = useState<FourthChoice>("go");
  const [look, setLook] = useState<DefLook>("zone");

  const calls = useRef<Partial<Record<0 | 1, CallMsg>>>({});
  /** The far phone: the call it last sent. */
  const sentCall = useRef<CallMsg | null>(null);
  /** The other phone knows what a call sent twice means. An older version would keep the second one for the next down. */
  const newer = useRef(false);
  const simRef = useRef<PlaySim | null>(null);
  /** Arcade, on the host: the down being run, when this phone is shown it a little late (net.ts hostView); and how late, in steps. */
  const realRef = useRef<PlaySim | null>(null);
  const late = useRef(0);
  /** The down `late` was last set for: once a down, however often React runs the memo below. */
  const lateFor = useRef(-1);
  const lastSnap = useRef(0);
  const pending = useRef<string[]>([]);
  const overSent = useRef(false);

  const onO = m.poss === seat;
  const off = lineups[m.poss];
  const def = lineups[m.poss === 0 ? 1 : 0];
  const sitOf = (x: MatchState) => ({ down: x.down, togo: x.togo, yl: x.yl, history: x.recent[x.poss], off: lineups[x.poss], def: lineups[x.poss === 0 ? 1 : 0] });
  const suggested = useMemo(() => suggestPlays(sitOf(m), makeRng(downSeed(m, "sheet")), SUGGESTED), [m]); // eslint-disable-line react-hooks/exhaustive-deps
  const looks = useMemo(() => suggestLooks({ down: m.down, togo: m.togo, yl: m.yl, recent: m.recent[m.poss].map((id) => ({ run: ALL_PLAYS.find((p) => p.id === id)?.kind === "run", yards: 0 })), off: lineups[m.poss] }), [m]); // eslint-disable-line react-hooks/exhaustive-deps
  const mine: Play = pick ?? (suggested[0]?.play as Play);

  // --- sending
  /** Arcade: how far behind the other phone's presses have been lately (seconds there and back), and what was last sent. */
  const farLag = useRef(newLag());
  const lastKey = useRef("");
  /** When the down being run ended (0 = it hasn't). */
  const whistle = useRef(0);
  const quick = !!m.heat;
  const sticks = useMemo(() => stickOut((i) => transport.send("in", i)), [transport]);
  const sendInput = (i: NetInput) => sticks.push(i, performance.now(), quick);
  useEffect(() => {
    const t = setInterval(() => sticks.tick(performance.now(), quick), quick ? 30 : STICK_EVERY);
    return () => clearInterval(t);
  }, [sticks, quick]);

  /** Host: both calls are in (or time is up): punt/kick, or line them up. */
  const resolve = () => {
    const cur = mRef.current;
    const oc = calls.current[cur.poss];
    const dc = calls.current[cur.poss === 0 ? 1 : 0];
    calls.current = {};
    if (cur.tryFor && oc?.one && !noKicks(cur)) {
      const next = applyTryKick(structuredClone(cur));
      transport.send("state", { m: next, last: null });
      setM(next);
      return;
    }
    if (cur.down === 4 && oc?.fourth && oc.fourth !== "go" && (cur.rules ?? DEFAULT_RULES).fourth !== "go") {
      const next = applyFourth(structuredClone(cur), oc.fourth, oc.kick ?? undefined);
      transport.send("state", { m: next, last: null });
      setM(next);
      return;
    }
    // Any real play is allowed now; if nothing usable came in, they get their first suggestion.
    const call: Call = (oc?.play ? readCall(oc.play) : null) ?? callFor(suggestPlays(sitOf(cur), makeRng(downSeed(cur, "sheet")), SUGGESTED)[0]?.play as Play);
    const d: DownMsg = { n: cur.snap, play: callCode(call), look: dc?.look && ALL_LOOKS.includes(dc.look) ? dc.look : "zone", role: dc?.role ?? "S1" };
    downRef.current = d;
    transport.send("down", forGuest(d, cur.poss));
    setDown(d);
    setStage("play");
  };
  /** What the other phone is told about the down: an offense gets its own call back; a defense never gets the play. */
  const forGuest = (d: DownMsg, poss: 0 | 1): DownMsg => (poss === 1 ? d : { ...d, play: "" });

  // --- receiving
  useEffect(() => {
    transport.on((type, payload) => {
      heard.current = Date.now();
      setPeer("here");
      const cur = mRef.current;
      if (type === "hello") {
        // Whoever just (re)joined gets everything: the match, and the down in progress if there is one.
        transport.send("state", { m: cur, last: null });
        if (host && downRef.current && downRef.current.n === cur.snap) transport.send("down", forGuest(downRef.current, cur.poss));
      } else if (type === "call" && host) {
        const c = payload as CallMsg;
        // A call that comes again means the answer to it was lost: the down if it's already lined up, or where the match is by now.
        if (c.seat === 1 && c.n < cur.snap) transport.send("state", { m: cur, last: null });
        else if (c.seat === 1 && c.n === cur.snap && downRef.current?.n === c.n) transport.send("down", forGuest(downRef.current, cur.poss));
        else if (c.n === cur.snap && c.seat === 1) {
          calls.current[1] = c;
          if (calls.current[0] || (c.one && cur.poss === 1)) resolve();
        }
      } else if (type === "dark") {
        firstDown.heard(Date.now());
      } else if (type === "ping") {
        // The other phone is a down ahead: the message that said so was lost. Ask where the match is.
        const at = pingSnap(payload);
        newer.current = at !== null;
        if (at !== null && at > cur.snap) transport.send("hello", { seat });
      } else if (type === "down" && !host) {
        const d = payload as DownMsg;
        if (d.n === cur.snap && downRef.current?.n !== d.n) {
          downRef.current = d;
          baseM.current = cur;
          setDown(d);
          setStage("play");
        }
      } else if (type === "in" && host) {
        const s = realRef.current ?? simRef.current;
        if (s && !s.result) acceptInput(s, cur.poss === 1 ? "o" : "d", payload as NetInput);
        if (s?.farLag != null) (farLag.current = hearLag(farLag.current, s.farLag)), (s.farLag = null);
        // One that came after the whistle still says how slow the line is.
        const since = s?.result && whistle.current ? (performance.now() - whistle.current) / 1000 : 9;
        const by = s && since < 1 ? lateBy(s, payload as NetInput, since) : null;
        if (by !== null) farLag.current = hearLag(farLag.current, by);
      } else if (type === "snap" && !host) {
        const s = simRef.current;
        if (s) applySnapshot(s, payload as Snapshot);
      } else if (type === "state") {
        const p = payload as { m: MatchState; last: PlayResult | null };
        // The joining phone follows the host. A host that lost its place (reloaded) takes it back from the other phone.
        if (p.m.seed === cur.seed && (host ? p.m.snap > cur.snap : p.m.snap >= cur.snap)) {
          const e = expect.current;
          if (!host && e && e.snap === p.m.snap && (e.score[0] !== p.m.score[0] || e.score[1] !== p.m.score[1])) disputed.current = true;
          if (!host && p.last && p.m.snap > cur.snap) setLast((x) => x ?? { r: p.last as PlayResult, mine: false, def: cur.poss !== seat, two: cur.tryFor });
          setM(p.m);
        }
      }
    });
    transport.send("hello", { seat });
    const t = setInterval(() => {
      if (!heard.current) transport.send("hello", { seat });
      else if (Date.now() - heard.current > 9000) {
        if (!goneAt.current) goneAt.current = Date.now();
        setGoneFor(Math.round((Date.now() - goneAt.current) / 1000));
        setPeer("gone");
        // Keep knocking: when they're back they answer with where the match is.
        transport.send("hello", { seat });
      } else {
        goneAt.current = 0;
        transport.send("ping", pingFor(mRef.current.snap));
      }
    }, 2500);
    // Coming back to the app: ask where the match is right away.
    const back = () => document.visibilityState === "visible" && transport.send("hello", { seat });
    document.addEventListener("visibilitychange", back);
    return () => (clearInterval(t), document.removeEventListener("visibilitychange", back));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [transport]);

  const scoreRef = useRef(onScore);
  scoreRef.current = onScore;
  useEffect(() => scoreRef.current?.([m.score[0], m.score[1]]), [m.score]);
  // --- a new down to call: reset, start the clock
  useEffect(() => {
    if (m.over) {
      if (!overSent.current) {
        overSent.current = true;
        onOver(m.score, disputed.current);
        try {
          if (saveKey) window.localStorage.removeItem(saveKey);
        } catch {
          /* nothing kept */
        }
      }
      return;
    }
    setStage((s) => (s === "play" ? "result" : s));
    setLocked(false);
    setKicking(false);
    setPick(null);
    setTray(null);
    setBook(false);
    setPicked(null);
    setFourth("go");
    setDown(null);
    downRef.current = null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m.snap, m.over]);
  useEffect(() => {
    if (stage !== "result") return;
    const t = setTimeout(() => (setStage("call"), setLast(null)), last ? 2600 : 900);
    return () => clearTimeout(t);
  }, [stage, last]);

  // A pick counts only once this phone's own first picture is there: the men's paints are built off the frame now, so he
  // can tap on a dark screen, and the other phone must not snap a down he can't see. He sees it locked; it is entered
  // (host) or sent (guest) when the field is up, 20 seconds at the most. With the classic look it is up at once.
  const up = useRef(false);
  /** Before the very first down the one who runs the match waits for a field that is still loading, a minute at the most (play/first-down.ts). */
  const [firstDown] = useState(() => new FirstDown());
  const held = useRef<CallMsg | null>(null);
  const enter = (c: CallMsg) => {
    if (host) {
      calls.current[0] = c;
      // (A kick for 1 doesn't wait for their coverage.)
      if (calls.current[1] || c.one) resolve();
    } else {
      transport.send("call", c);
      sentCall.current = c;
    }
  };
  const enterRef = useRef(enter);
  enterRef.current = enter;
  const nowUp = useRef(() => {
    if (up.current) return;
    up.current = true;
    const c = held.current;
    held.current = null;
    if (c && c.n === mRef.current.snap && !mRef.current.over) enterRef.current(c);
  }).current;
  useEffect(() => {
    const first = mRef.current.snap === 0, t0 = Date.now(), t = setTimeout(nowUp, first && arcadeOn() ? FIRST_DOWN.most : 20000);
    const say = setInterval(() => saysDark({ arcade: arcadeOn(), up: up.current, snap: mRef.current.snap, since: Date.now() - t0 }) && transport.send("dark", { seat }), FIRST_DOWN.says);
    return () => (clearTimeout(t), clearInterval(say));
  }, [nowUp, transport, seat]);
  const lockIn = (kick?: KickInput | null, with_: { play?: Play; look?: DefLook; fourth?: FourthChoice; one?: true } = {}) => {
    if (locked) return;
    const go4 = with_.fourth ?? fourth;
    const kicks = onO && m.down === 4 && go4 !== "go" && rules.fourth !== "go";
    // A punt or a field goal: take it on the meter first (kick === undefined means we haven't yet).
    if (kicks && kick === undefined && left > 1) return setKicking(true);
    setKicking(false);
    setLocked(true);
    const c: CallMsg = onO ? { n: m.snap, seat, play: (with_.play ?? mine).id, fourth: m.down === 4 && rules.fourth !== "go" ? go4 : "go", kick: kicks ? (kick ?? null) : null, ...(m.tryFor && with_.one && !noKicks(m) ? { one: true as const } : {}) } : { n: m.snap, seat, look: with_.look ?? look, role: role.current };
    if (up.current) enter(c);
    else held.current = c;
  };
  // The far phone's call is sent again every second until the host answers it: one lost message used to stop both phones for half a minute.
  useEffect(() => {
    if (host) return;
    const t = setInterval(() => {
      const c = sentCall.current;
      if (c && newer.current && c.n === mRef.current.snap && downRef.current?.n !== c.n && !mRef.current.over) transport.send("call", c);
    }, 1000);
    return () => clearInterval(t);
  }, [host, transport]);
  const lockRef = useRef(lockIn);
  lockRef.current = lockIn;
  useEffect(() => {
    if (stage !== "call" || m.over) return;
    setLeft(CALL_SECONDS);
    const t0 = Date.now();
    const t = setInterval(() => {
      const s = CALL_SECONDS - Math.floor((Date.now() - t0) / 1000);
      setLeft(Math.max(0, s));
      // (Out of time after a touchdown: take the one.)
      if (s <= 0) lockRef.current(null, { one: true });
      // The host doesn't wait forever on a phone that went quiet.
      if (host && firstDown.goesOn({ left: s, called: !!calls.current[0], snap: mRef.current.snap }, Date.now())) resolve();
    }, 500);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, m.snap, m.over]);

  // --- the down on this phone
  // (Both are made together and handed back together: React may run this twice and keep only one, and they have to match.)
  const made = useMemo((): { sim: PlaySim; real: PlaySim | null } => {
    const kO = m.poss;
    if (stage === "play" && down) {
      // The defense's phone is never told the play: it lines up a plain formation and the first picture from the host puts everyone where they really are.
      const call = readCall(down.play) ?? callFor(ALL_PLAYS[0] as Play);
      // (Between downs is the only time this changes.)
      if (host && m.heat && lateFor.current !== m.snap) {
        late.current = nextLate(late.current, farLag.current.avg);
        lateFor.current = m.snap;
      }
      const o = { off, def, play: call.play, call, look: down.look, los: m.yl, rng: makeRng(downSeed(m)), seen: m.recent[m.poss], ...tryOptions(m), ...simExtras, ...(m.heat ? { arcade: { ...arcadeOf(m), grace: graceFor(farLag.current.avg, farLag.current.dev), near: late.current / 60, far: m.poss === 1 ? ("o" as const) : ("d" as const) } } : {}) };
      const s = host ? new PlaySim(o) : makeMirror(o, sendInput);
      if (host) takeRole(s, down.role);
      lastSnap.current = 0;
      pending.current = [];
      if (host && m.heat && late.current > 0) return { sim: hostView(s, onO ? "o" : "d", late.current, (events) => pending.current.push(...events)), real: s };
      return { sim: s, real: null };
    }
    if (stage === "result" && simRef.current) return { sim: simRef.current, real: realRef.current };
    // Still choosing: a picture of the formation. The offense sees its own play against a plain look; the defense
    // sees a plain formation (never the real play) with its own coverage and player marked.
    const s = new PlaySim({ off, def, play: onO ? mine : (ALL_PLAYS[0] as Play), look: onO ? "zone" : look, los: m.yl, rng: makeRng(downSeed(m, "pre")), ...simExtras });
    if (!onO) takeRole(s, role.current);
    void kO;
    return { sim: s, real: null };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, down, m.snap, m.poss, onO ? mine.id : look]);
  const sim = made.sim;
  simRef.current = sim;
  realRef.current = made.real;
  const checks = useMemo(() => (stage === "play" && onO ? quickChecks(sitOf(m), sim.call.play, makeRng(downSeed(m, "checks"))) : []), [stage, sim, lineN]); // eslint-disable-line react-hooks/exhaustive-deps
  // The clock at the line, on both phones (the host's own timer below is the one that snaps it).
  useEffect(() => {
    if (stage !== "play") return;
    setSnapLeft(SNAP_SECONDS);
    const t0 = Date.now();
    const t = setInterval(() => setSnapLeft(Math.max(0, SNAP_SECONDS - Math.floor((Date.now() - t0) / 1000))), 500);
    return () => clearInterval(t);
  }, [stage, down]);

  // Host: send the field, and snap it if the offense sits on the ball.
  const onFrame = (s: PlaySim, events: string[]) => {
    if (!host || stage !== "play") return;
    // (Shown late, the events come from the down itself: hostView hands them over as they happen.)
    if (realRef.current) s = realRef.current;
    else pending.current.push(...events);
    const now = performance.now();
    if (!s.result) whistle.current = 0;
    else if (!whistle.current) whistle.current = now;
    // Arcade: a new cue goes at once, not with the next picture (at most twenty a second).
    const key = s.arc ? `${s.phase}|${s.duel?.id}|${s.duel?.how}|${s.cue}|${s.eyes}|${s.lockedBy?.id}|${!!s.rusher}` : "";
    // (The ball leaving a hand doesn't wait even for that: a short throw is only up for a third of a second.)
    const thrown = !!s.arc && s.phase === "air" && !lastKey.current.startsWith("air|");
    const news = key !== lastKey.current && (thrown || now - lastSnap.current > 50);
    if (now - lastSnap.current > 125 || s.result || news) {
      lastKey.current = key;
      lastSnap.current = now;
      transport.send("snap", snapshotOf(s, mRef.current.poss === 1 ? "o" : "d", pending.current.splice(0)));
    }
  };
  useEffect(() => {
    if (!host || stage !== "play") return;
    const t = setTimeout(() => {
      const s = realRef.current ?? simRef.current;
      if (s && (s.phase === "pre" || s.phase === "motion")) s.snap();
    }, SNAP_SECONDS * 1000);
    return () => clearTimeout(t);
  }, [host, stage, down]);

  const onResult = (r: PlayResult, s: PlaySim) => {
    if (stage !== "play" && host) return;
    if (host && realRef.current) s = realRef.current;
    setLast({ r, mine: !onO && r.by === s.userDef && !r.td, def: !onO, two: (host ? mRef.current : (baseM.current ?? mRef.current)).tryFor });
    if (!host && baseM.current) {
      const mine = applyDown(structuredClone(baseM.current), r);
      expect.current = { snap: mine.snap, score: mine.score };
      const now = mRef.current;
      if (now.snap === mine.snap && (now.score[0] !== mine.score[0] || now.score[1] !== mine.score[1])) disputed.current = true;
    }
    if (host) {
      const next = applyDown(structuredClone(mRef.current), r, s.o.play.id);
      // The last picture of the down goes first so the other phone sees how it ended.
      transport.send("snap", snapshotOf(s, mRef.current.poss === 1 ? "o" : "d", pending.current.splice(0)));
      transport.send("state", { m: next, last: r });
      setM(next);
    }
    setStage("result");
  };

  const mineT = teams[seat];
  const theirT = teams[seat === 0 ? 1 : 0];
  const kit = useMemo(() => (onO ? kitFor(mineT, theirT, teams[0]) : kitForDefense(mineT, theirT, teams[0])), [onO, mineT, theirT, teams]);
  const fg = fieldGoal(m.yl);
  const playing = stage === "play";
  const iSnap = playing && onO && phase === "pre";
  /** Both phones are choosing: the strip of suggestions is up (or the whole book over it). */
  const calling = stage === "call" && !locked && !settings && peer === "here";
  const callPlay = (p: Play) => {
    setPick(p);
    setFourth("go");
    setBook(false);
    lockIn(null, { play: p, fourth: "go" });
  };
  const callLook = (l: DefLook) => {
    setLook(l);
    setBook(false);
    lockIn(null, { look: l });
  };
  const kick = (k: "fg" | "punt") => {
    setFourth(k);
    lockIn(undefined, { fourth: k });
  };

  if (m.over) {
    const mine = m.score[seat];
    const theirs = m.score[seat === 0 ? 1 : 0];
    return (
      <OnlineFinal
        mine={mine}
        theirs={theirs}
        me={mineT}
        them={theirT}
        theirName={names[seat === 0 ? 1 : 0]}
        log={m.log}
        sound={prefs.sound}
        onDone={onLeave}
      />
    );
  }

  return (
    <GameScreen live team={mineT} className="flex select-none flex-col bg-background" style={{ touchAction: "none" }}>
      {kicking && stage === "call" && !locked && (
        <KickMeter kind={fourth === "fg" ? "fg" : "punt"} dist={fg.dist} kpw={MATCH_KICKER.kpw} kac={MATCH_KICKER.kac} seconds={Math.max(4, Math.min(12, left))} onCancel={() => setKicking(false)} onDone={(k) => lockIn(k)} />
      )}
      <PlayField
        sim={sim}
        kit={kit}
        side={onO ? "o" : "d"}
        human
        locked={!playing}
        toGo={stage === "result" ? 0 : m.togo}
        board={stage === "result" ? undefined : [m.score[0], m.score[1], m.down, m.togo]}
        onPhase={setPhase}
        onResult={onResult}
        onFrame={onFrame}
        onShown={nowUp}
        tap={prefs.tap}
        sound={prefs.sound}
        buzz={prefs.buzz}
        autoSwitch={prefs.autoSwitch}
        shownN={lineN}
        onLine={bump}
        busy={!!tray}
        onPick={
          playing && onO
            ? (slot) => {
                if (!slot || sim.o.play.kind === "run") return setTray(null);
                setPicked(slot);
                setTray("hot");
              }
            : undefined
        }
        calling={calling}
        sheet={
          !book || !(calling || (playing && onO && phase === "pre")) ? undefined : onO ? (
            <CallSheet
              down={m.down}
              togo={m.togo}
              yl={m.yl}
              history={m.recent[m.poss]}
              current={playing ? sim.call.play : undefined}
              info={<b className="tabular-nums">{playing ? `Snap clock: ${snapLeft}s` : `${left}s to call it`}</b>}
              onBack={() => setBook(false)}
              backLabel={playing ? undefined : "Suggestions"}
              onPick={(p) => {
                if (!playing) return callPlay(p);
                sim.audible(callCode(callFor(p)));
                setBook(false);
                setTray(null);
                bump();
              }}
            />
          ) : (
            <DefenseSheet down={m.down} togo={m.togo} yl={m.yl} info={<b className="tabular-nums">{left}s to call it</b>} onPick={callLook} onBack={() => setBook(false)} backLabel="Suggestions" />
          )
        }
        bug={<ScoreBug bare={book && calling} home={teams[0]} away={teams[1]} score={[m.score[0], m.score[1]]} q={1} clock={0} center={m.tryFor ? "Try for 2" : driveLabel(m)} down={m.down} togo={m.togo} yl={m.yl} onClose={onLeave} onSettings={() => setSettings((x) => !x)} />}
        top={
          settings ? (
            <JumpSettings prefs={prefs} update={setPrefs} onClose={() => setSettings(false)} stars={starsIn(sim, onO ? "o" : "d")} />
          ) : peer === "gone" ? (
            <div className="mx-3 mt-3 rounded-xl bg-background/92 p-3 text-center text-sm">
              <div className="font-semibold">Lost the other phone</div>
              <div className="mt-0.5 text-xs text-muted-foreground">
                Waiting for {names[seat === 0 ? 1 : 0]} to come back. The match picks up where it was.
                {goneFor < 40 ? ` You can take the win in ${40 - goneFor}s.` : ""}
              </div>
              {goneFor >= 40 && (
                <button
                  type="button"
                  onClick={() => {
                    // They left: you win it. If you were behind, the score becomes a one-point win.
                    const mine = Math.max(m.score[seat], m.score[seat === 0 ? 1 : 0] + 1);
                    const score: [number, number] = seat === 0 ? [mine, m.score[1]] : [m.score[0], mine];
                    overSent.current = true;
                    onOver(score, false, true);
                    setM({ ...m, score, over: true });
                  }}
                  className="mt-2 h-10 rounded-lg bg-primary px-4 text-xs font-semibold text-primary-foreground"
                >
                  Take the win
                </button>
              )}
            </div>
          ) : stage === "result" && last && saidLow(last.r) ? (
            <TouchdownStrip r={last.r} def={last.def} word={last.two ? tryWord(last.r) : undefined}>
              {last.mine && <span className="jp-first-down">Your play</span>}
              {!last.two && <span className="jp-chip">{last.r.note}</span>}
            </TouchdownStrip>
          ) : stage === "result" && last ? (
            <div className="mx-3 mt-3 flex flex-col items-center gap-1.5">
              <ResultBanner r={last.r} def={last.def} two={last.two} tail={[last.mine ? "Your play" : "", last.two && last.r.td ? "" : last.r.note].filter(Boolean).join(" · ")} />
              {!arcadeOn() && last.mine && <span className="jp-first-down">Your play</span>}
              {!arcadeOn() && !(last.two && last.r.td) && <span className="jp-chip">{last.r.note}</span>}
            </div>
          ) : (
            <div className="mt-2 flex flex-col items-center gap-1">
              <span className="jp-chip">
                {peer === "wait" ? `Waiting for ${names[seat === 0 ? 1 : 0]}…` : playing ? (iSnap ? "Your ball" : phase === "pre" ? "They're at the line" : onO ? "Your ball" : "Stop them") : m.tryFor ? (onO ? (noKicks(m) ? `Touchdown · go for 2 from the ${100 - TRY_AT}` : `Touchdown · kick for 1, or call a play for 2 from the ${100 - TRY_AT}`) : "They scored · call a coverage in case they go for 2") : onO ? `Your ball · ${ord(m.down)} & ${m.togo} on ${spot(m.yl)}` : `You're on defense · ${ord(m.down)} & ${m.togo}`}
              </span>
              {stage === "call" && peer !== "wait" && <span className="jp-chip tabular-nums">{locked ? "Called. Waiting on them" : `${left}s to call it`}</span>}
              {playing && phase === "pre" && onO && <MotionTell sim={sim} />}
              {stage === "call" && m.snap === 0 && rulesLine(rules) && <span className="rounded-full bg-primary px-2.5 py-0.5 text-[11px] font-semibold text-primary-foreground">House rules: {rulesLine(rules)}</span>}
              {m.log.length > 0 && stage === "call" && <span className="jp-chip tabular-nums">Last: {m.log[m.log.length - 1]}</span>}
            </div>
          )
        }
        panel={
          calling ? (
            onO ? (
              <PlayStrip
                suggested={suggested}
                history={m.recent[m.poss]}
                onPick={callPlay}
                onBook={() => setBook(true)}
                side={
                  m.tryFor && !noKicks(m) ? (
                    <button type="button" onClick={() => lockIn(null, { one: true })}>
                      Kick for 1
                    </button>
                  ) : m.down === 4 && rules.fourth !== "go" ? (
                    <>
                      <button type="button" disabled={fg.dist > 62} onClick={() => kick("fg")}>
                        Kick, {fg.dist} yd
                      </button>
                      <button type="button" onClick={() => kick("punt")}>
                        Punt
                      </button>
                    </>
                  ) : undefined
                }
              />
            ) : (
              <LookStrip suggested={looks} onPick={callLook} onBook={() => setBook(true)} />
            )
          ) : !playing || phase !== "pre" ? null : onO ? (
            <LineBar
              sim={sim}
              checks={checks}
              history={m.recent[m.poss]}
              tray={tray}
              setTray={setTray}
              picked={picked}
              setPicked={setPicked}
              onChange={bump}
              onBook={() => setBook(true)}
              onSnap={() => {
                setTray(null);
                sim.snap();
              }}
              clock={snapLeft}
            />
          ) : (
            <DefenseBar
              sim={sim}
              tray={tray === "audible"}
              setTray={(o) => setTray(o ? "audible" : null)}
              onChange={bump}
              onWho={() => {
                role.current = nextDefRole(sim.userDef ? (sim.byId.get(sim.userDef)?.role ?? role.current) : role.current);
                takeRole(sim, role.current);
                bump();
              }}
            />
          )
        }
      />
    </GameScreen>
  );
}

/** The final whistle of an online match: both teams and players, the score, the last plays, a win in your colors. */
export function OnlineFinal({
  mine,
  theirs,
  me,
  them,
  theirName,
  log,
  sound,
  onDone,
}: {
  mine: number;
  theirs: number;
  me: Team | undefined;
  them: Team | undefined;
  theirName: string;
  log: string[];
  sound: boolean;
  onDone: () => void;
}) {
  const won = mine > theirs;
  useEffect(() => {
    if (won) {
      if (sound) sfx.cheer(true);
      winBurst([me?.c, me?.c2, "#ffffff", "#ffd21f"]);
    } else if (mine < theirs && sound) sfx.groan();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const side = (t: Team | undefined, pts: number, who: string, lead: boolean) => (
    <div className="flex min-w-0 flex-1 flex-col items-center gap-1.5 text-center">
      <TeamMark team={t} size={60} />
      <div className="w-full truncate text-xs font-semibold text-muted-foreground">{who}</div>
      <div className={`font-display text-6xl leading-none tabular-nums ${lead ? "" : "text-muted-foreground"}`}>{pts}</div>
    </div>
  );
  return (
    <div className="fixed inset-0 z-50 flex flex-col overflow-y-auto bg-background" style={{ backgroundImage: `radial-gradient(120% 60% at 50% 0%, ${me?.c ?? "#1b5e31"}55, transparent 70%)` }}>
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col px-4 pb-[calc(1rem+var(--safe-bottom,0px))] pt-[calc(1.5rem+var(--safe-top,0px))]">
        <div className="text-center text-[11px] font-bold uppercase tracking-[0.3em] text-muted-foreground">Final · online</div>
        <div className="mt-1 animate-in zoom-in-75 fade-in text-center font-display text-[3.4rem] uppercase leading-none duration-300">{won ? "You win" : mine < theirs ? "You lose" : "A tie"}</div>
        <div className="mt-6 flex items-start gap-3">
          {side(me, mine, `You · ${me?.nick ?? ""}`, mine >= theirs)}
          <div className="pt-5 font-display text-2xl text-muted-foreground">vs</div>
          {side(them, theirs, `${theirName} · ${them?.nick ?? ""}`, theirs >= mine)}
        </div>
        {log.length > 0 && (
          <div className="mt-6 rounded-xl border border-border bg-surface p-3">
            <div className="mb-1 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">How it ended</div>
            {log.slice(-4).map((l, i) => (
              <div key={i} className="text-xs leading-5">
                {l}
              </div>
            ))}
          </div>
        )}
        <button type="button" onClick={onDone} className="mt-auto h-12 w-full rounded-xl bg-primary font-semibold text-primary-foreground">
          Done
        </button>
      </div>
    </div>
  );
}
