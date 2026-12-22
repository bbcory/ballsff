/**
 * Jump In online — one head-to-head match on this phone.
 *
 * Seat 0 (the host) runs every down and owns the match state; seat 1 mirrors
 * it (lib/rebuild/play/net.ts). Each down has three parts on both phones:
 *   call   – offense picks one of its three plays, defense picks a coverage
 *            and a player; fourth down adds Punt / Field goal. 20 s, then
 *            whatever is selected goes.
 *   play   – the offense snaps it; the host sends the field 8 times a second and the
 *            other phone fills in between (and moves its own player at once).
 *   result – a couple of seconds, then the next call.
 * Nothing here reads or writes a Rebuild save.
 */
import { GameScreen } from "./sideways";
import { useEffect, useMemo, useRef, useState } from "react";

import { makeRng } from "@/lib/games/rng";
import type { Lineup } from "@/lib/rebuild/depth";
import { dealHand } from "@/lib/rebuild/play/ai";
import { ALL_PLAYS, MOTIONS, PASS_PLAYS, type DefLook, type Motion, type Play } from "@/lib/rebuild/play/design";
import type { KickInput } from "@/lib/rebuild/play/kick";
import { applyDown, applyFourth, DEFAULT_RULES, downSeed, driveLabel, fieldGoal, MATCH_KICKER, rulesLine, styleEase, type FourthChoice, type MatchState } from "@/lib/rebuild/play/match";
import { acceptInput, applySnapshot, makeMirror, snapshotOf, type NetInput, type Snapshot } from "@/lib/rebuild/play/net";
import { PlaySim, type PlayResult } from "@/lib/rebuild/play/sim";
import type { Team } from "@/lib/rebuild/types";

import { kitFor, kitForDefense } from "./draw";
import { ScoreBug } from "./hud";
import { KickMeter } from "./kick-meter";
import { PlayField, type FieldPhase } from "./play-field";
import { CycleButton, defJob, DefenseSheet, nextDefRole, PlayPicker, takeRole, type Call } from "./play-picker";
import { ResultBanner } from "./banner";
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
  play?: string;
  motion?: string;
  look?: DefLook;
  role?: string;
  fourth?: FourthChoice;
  /** The meter for a punt or field goal (the host works out what it does). */
  kick?: KickInput | null;
}
interface DownMsg {
  n: number;
  play: string;
  motion: string;
  look: DefLook;
  role: string;
}

const SNAP_SECONDS = 12;
const STICKS = new Set(["moveQb", "steerDir", "steerRun", "moveDef"]);
const ord = (n: number) => ["", "1st", "2nd", "3rd", "4th"][n] ?? `${n}th`;
const spot = (yl: number) => (yl === 50 ? "the 50" : yl < 50 ? `own ${yl}` : `opp ${100 - yl}`);
const motionOf = (id: string): Motion | undefined => MOTIONS.find((m) => m.id === id)?.motion ?? undefined;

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
  const [last, setLast] = useState<{ r: PlayResult; mine: boolean; def: boolean } | null>(null);
  const [phase, setPhase] = useState<FieldPhase>("pre");
  const [prefs, setPrefs] = useJumpPrefs();
  /** Who you play on defense: starts as your saved choice, and what you pick here carries from down to down. */
  const [role, setRole] = useState(prefs.defRole);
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
  const [pick, setPick] = useState<Call | null>(null);
  const [fourth, setFourth] = useState<FourthChoice>("go");
  const [look, setLook] = useState<DefLook>("zone");

  const calls = useRef<Partial<Record<0 | 1, CallMsg>>>({});
  const simRef = useRef<PlaySim | null>(null);
  const lastSnap = useRef(0);
  const pending = useRef<string[]>([]);
  const overSent = useRef(false);

  const onO = m.poss === seat;
  const off = lineups[m.poss];
  const def = lineups[m.poss === 0 ? 1 : 0];
  const hand = useMemo(() => dealHand(m.down, m.togo, m.yl, m.recent[m.poss], makeRng(downSeed(m, "hand"))), [m]);
  const call: Call = pick && hand.includes(pick.play) ? pick : { play: hand[0] as Play, motion: "none", hot: {} };

  // --- sending
  const stickBuf = useRef<Record<string, NetInput>>({});
  const sendInput = (i: NetInput) => {
    // Sticks are sent a few times a second (the newest wins); a stop and every button go right away.
    if (STICKS.has(i[0]) && i.slice(1).some((v) => v !== 0)) stickBuf.current[i[0]] = i;
    else {
      delete stickBuf.current[i[0]];
      transport.send("in", i);
    }
  };
  useEffect(() => {
    const t = setInterval(() => {
      for (const k of Object.keys(stickBuf.current)) {
        transport.send("in", stickBuf.current[k]);
        delete stickBuf.current[k];
      }
    }, 140);
    return () => clearInterval(t);
  }, [transport]);

  /** Host: both calls are in (or time is up): punt/kick, or line them up. */
  const resolve = () => {
    const cur = mRef.current;
    const oc = calls.current[cur.poss];
    const dc = calls.current[cur.poss === 0 ? 1 : 0];
    calls.current = {};
    if (cur.down === 4 && oc?.fourth && oc.fourth !== "go" && (cur.rules ?? DEFAULT_RULES).fourth !== "go") {
      const next = applyFourth(structuredClone(cur), oc.fourth, oc.kick ?? undefined);
      transport.send("state", { m: next, last: null });
      setM(next);
      return;
    }
    const h = dealHand(cur.down, cur.togo, cur.yl, cur.recent[cur.poss], makeRng(downSeed(cur, "hand")));
    const play = h.find((p) => p.id === oc?.play) ?? (h[0] as Play);
    const d: DownMsg = { n: cur.snap, play: play.id, motion: MOTIONS.some((x) => x.id === oc?.motion) ? (oc?.motion as string) : "none", look: dc?.look ?? "zone", role: dc?.role ?? "S1" };
    downRef.current = d;
    transport.send("down", forGuest(d, cur.poss));
    setDown(d);
    setStage("play");
  };
  /** What the other phone is told about the down: an offense gets its own call back; a defense never gets the play. */
  const forGuest = (d: DownMsg, poss: 0 | 1): DownMsg => (poss === 1 ? d : { ...d, play: "", motion: "none" });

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
        if (c.n === cur.snap && c.seat === 1) {
          calls.current[1] = c;
          if (calls.current[0]) resolve();
        }
      } else if (type === "down" && !host) {
        const d = payload as DownMsg;
        if (d.n === cur.snap && downRef.current?.n !== d.n) {
          downRef.current = d;
          baseM.current = cur;
          setDown(d);
          setStage("play");
        }
      } else if (type === "in" && host) {
        const s = simRef.current;
        if (s && !s.result) acceptInput(s, cur.poss === 1 ? "o" : "d", payload as NetInput);
      } else if (type === "snap" && !host) {
        const s = simRef.current;
        if (s) applySnapshot(s, payload as Snapshot);
      } else if (type === "state") {
        const p = payload as { m: MatchState; last: PlayResult | null };
        // The joining phone follows the host. A host that lost its place (reloaded) takes it back from the other phone.
        if (p.m.seed === cur.seed && (host ? p.m.snap > cur.snap : p.m.snap >= cur.snap)) {
          const e = expect.current;
          if (!host && e && e.snap === p.m.snap && (e.score[0] !== p.m.score[0] || e.score[1] !== p.m.score[1])) disputed.current = true;
          if (!host && p.last && p.m.snap > cur.snap) setLast((x) => x ?? { r: p.last as PlayResult, mine: false, def: cur.poss !== seat });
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
        transport.send("ping", 0);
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

  const lockIn = (kick?: KickInput | null) => {
    if (locked) return;
    const kicks = onO && m.down === 4 && fourth !== "go" && rules.fourth !== "go";
    // A punt or a field goal: take it on the meter first (kick === undefined means we haven't yet).
    if (kicks && kick === undefined && left > 1) return setKicking(true);
    setKicking(false);
    setLocked(true);
    const c: CallMsg = onO ? { n: m.snap, seat, play: call.play.id, motion: call.motion, fourth: m.down === 4 && rules.fourth !== "go" ? fourth : "go", kick: kicks ? (kick ?? null) : null } : { n: m.snap, seat, look, role };
    if (host) {
      calls.current[0] = c;
      if (calls.current[1]) resolve();
    } else transport.send("call", c);
  };
  const lockRef = useRef(lockIn);
  lockRef.current = lockIn;
  useEffect(() => {
    if (stage !== "call" || m.over) return;
    setLeft(CALL_SECONDS);
    const t0 = Date.now();
    const t = setInterval(() => {
      const s = CALL_SECONDS - Math.floor((Date.now() - t0) / 1000);
      setLeft(Math.max(0, s));
      if (s <= 0) lockRef.current(null);
      // The host doesn't wait forever on a phone that went quiet.
      if (host && s <= -4 && calls.current[0]) resolve();
    }, 500);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, m.snap, m.over]);

  // --- the down on this phone
  const sim = useMemo(() => {
    const kO = m.poss;
    if (stage === "play" && down) {
      // The defense's phone is never told the play: it lines up a plain formation and the first picture from the host puts everyone where they really are.
      const play = ALL_PLAYS.find((p) => p.id === down.play) ?? (PASS_PLAYS[0] as Play);
      const o = { off, def, play, look: down.look, los: m.yl, rng: makeRng(downSeed(m)), motion: motionOf(down.motion), ...simExtras };
      const s = host ? new PlaySim(o) : makeMirror(o, sendInput);
      if (host) takeRole(s, down.role);
      lastSnap.current = 0;
      pending.current = [];
      return s;
    }
    if (stage === "result" && simRef.current) return simRef.current;
    // Still choosing: a picture of the formation. The offense sees its own play against a plain look; the defense
    // sees a plain formation (never the real play) with its own coverage and player marked.
    const s = new PlaySim({ off, def, play: onO ? call.play : (PASS_PLAYS[0] as Play), look: onO ? "zone" : look, los: m.yl, rng: makeRng(downSeed(m, "pre")), motion: onO ? motionOf(call.motion) : undefined, ...simExtras });
    if (!onO) takeRole(s, role);
    void kO;
    return s;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, down, m.snap, m.poss, onO ? call.play.id : look, onO ? call.motion : role]);
  simRef.current = sim;

  // Host: send the field, and snap it if the offense sits on the ball.
  const onFrame = (s: PlaySim, events: string[]) => {
    if (!host || stage !== "play") return;
    pending.current.push(...events);
    const now = performance.now();
    if (now - lastSnap.current > 125 || s.result) {
      lastSnap.current = now;
      transport.send("snap", snapshotOf(s, mRef.current.poss === 1 ? "o" : "d", pending.current.splice(0)));
    }
  };
  useEffect(() => {
    if (!host || stage !== "play") return;
    const t = setTimeout(() => {
      const s = simRef.current;
      if (s && s.phase === "pre") s.snap();
    }, SNAP_SECONDS * 1000);
    return () => clearTimeout(t);
  }, [host, stage, down]);

  const onResult = (r: PlayResult, s: PlaySim) => {
    if (stage !== "play" && host) return;
    setLast({ r, mine: !onO && r.by === s.userDef && !r.td, def: !onO });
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
    <GameScreen className="flex select-none flex-col bg-background" style={{ touchAction: "none" }}>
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
        onPhase={setPhase}
        onResult={onResult}
        onFrame={onFrame}
        tap={prefs.tap}
        sound={prefs.sound}
        buzz={prefs.buzz}
        autoSwitch={prefs.autoSwitch}
        bug={<ScoreBug home={teams[0]} away={teams[1]} score={[m.score[0], m.score[1]]} q={1} clock={0} center={driveLabel(m)} down={m.down} togo={m.togo} yl={m.yl} onClose={onLeave} onSettings={() => setSettings((x) => !x)} />}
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
          ) : stage === "result" && last ? (
            <div className="mx-3 mt-3 flex flex-col items-center gap-1.5">
              <ResultBanner r={last.r} def={last.def} />
              {last.mine && <span className="rounded-full bg-primary px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider text-primary-foreground">Your play</span>}
              <span className="rounded-full bg-background/85 px-3 py-1 text-xs">{last.r.note}</span>
            </div>
          ) : (
            <div className="mt-2 flex flex-col items-center gap-1">
              <span className="rounded-full bg-background/85 px-3 py-1 text-xs font-semibold">
                {peer === "wait" ? `Waiting for ${names[seat === 0 ? 1 : 0]}…` : playing ? (iSnap ? "Tap the field to snap" : phase === "pre" ? "They're at the line" : onO ? "Your ball" : "Stop them") : onO ? `Your ball · ${ord(m.down)} & ${m.togo} on ${spot(m.yl)}` : `You're on defense · ${ord(m.down)} & ${m.togo}`}
              </span>
              {stage === "call" && peer !== "wait" && <span className="rounded-full bg-background/70 px-2 py-0.5 text-[11px] tabular-nums text-muted-foreground">{locked ? "Locked in. Waiting on them" : `Pick and lock in · ${left}s`}</span>}
              {stage === "call" && m.snap === 0 && rulesLine(rules) && <span className="rounded-full bg-primary px-2.5 py-0.5 text-[11px] font-semibold text-primary-foreground">House rules: {rulesLine(rules)}</span>}
              {m.log.length > 0 && stage === "call" && <span className="rounded-full bg-background/70 px-2 py-0.5 text-[11px] text-muted-foreground">Last: {m.log[m.log.length - 1]}</span>}
            </div>
          )
        }
        panel={
          stage !== "call" ? (
            playing && phase === "pre" && !onO ? (
              <div className="rounded-2xl border border-white/15 bg-background/85 p-3 text-center text-xs text-muted-foreground backdrop-blur-md">
                You are <span className="font-semibold text-foreground">{defJob(sim)?.who}</span> · {defJob(sim)?.job}. Tap another defender to take him, or drag to move yours.
              </div>
            ) : null
          ) : onO ? (
            <div className="flex flex-col gap-1.5">
              {m.down === 4 && rules.fourth !== "go" && (
                <div className="grid grid-cols-3 gap-1.5 rounded-2xl border border-white/15 bg-background/85 p-2 backdrop-blur-md">
                  {(
                    [
                      ["go", "Go for it"],
                      ["fg", `Kick · ${fg.dist} yd`],
                      ["punt", "Punt"],
                    ] as [FourthChoice, string][]
                  ).map(([k, label]) => (
                    <button key={k} type="button" disabled={locked || (k === "fg" && fg.dist > 62)} onClick={() => setFourth(k)} className={`h-10 rounded-xl text-[13px] font-bold disabled:opacity-40 ${fourth === k ? "bg-secondary ring-2 ring-primary" : "border border-border bg-surface"}`}>
                      {label}
                    </button>
                  ))}
                </div>
              )}
              {(m.down !== 4 || fourth === "go" || rules.fourth === "go") && (
                <PlayPicker
                  call={call}
                  setCall={(c) => !locked && setPick(c)}
                  picked={null}
                  clearPicked={() => undefined}
                  open={false}
                  setOpen={() => undefined}
                  hand={hand}
                  extra={<CycleButton label={locked ? "Locked in" : `${left}s`} value={locked ? "Waiting…" : "Lock in"} onNext={() => lockIn()} disabled={locked} primary />}
                />
              )}
              {m.down === 4 && fourth !== "go" && rules.fourth !== "go" && (
                <button type="button" disabled={locked} onClick={() => lockIn()} className="h-12 rounded-xl bg-primary text-sm font-semibold text-primary-foreground disabled:opacity-60">
                  {locked ? "Waiting…" : fourth === "fg" ? `Kick the ${fg.dist}-yarder` : "Punt it"}
                </button>
              )}
            </div>
          ) : (
            <DefenseSheet look={look} setLook={(l) => !locked && setLook(l)} ready={locked} onReady={() => lockIn()} who={defJob(sim)?.who} job={defJob(sim)?.job} onWho={() => setRole(nextDefRole(role))} />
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
