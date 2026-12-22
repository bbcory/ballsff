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
import { FourthBackdrop } from "./fourth-backdrop";
import { GameScreen, isSideways } from "./sideways";
import { useEffect, useMemo, useRef, useState } from "react";
import { askConfirm } from "@/components/confirm-host";
import { makeRng, mixSeed } from "@/lib/games/rng";
import { lineupFrom, type Lineup } from "@/lib/rebuild/depth";
import { spotlightMoment, spotlit } from "@/lib/rebuild/spotlight";
import type { Player } from "@/lib/rebuild/types";
import { answerCall, completeCall, drives, finishCall, startCall, type CallSession } from "@/lib/rebuild/live";
import { LOOK_NAME, type DefLook, type Play, type Slot } from "@/lib/rebuild/play/design";
import { dealHand, pickOffPlay } from "@/lib/rebuild/play/ai";
import { fgGood, onsideGood, puntNet } from "@/lib/rebuild/play/kick";
import { PlaySim, type PlayResult } from "@/lib/rebuild/play/sim";
import { depthOf, rosterOf, ROUND_NAME, weekLabel, type RebuildSave } from "@/lib/rebuild/season";
import { encodePlayed, type Answer, type DefPlay, type PlayLog } from "@/lib/rebuild/sim";
import { kitFor, kitForDefense } from "./draw";
import { PlayField, type FieldPhase } from "./play-field";
import { easeFor, JumpSettings, sidesMode, starsIn, useJumpPrefs } from "./prefs";
import { KickMeter } from "./kick-meter";
import { ScoreBug } from "./hud";
import { CycleButton, defJob, DefenseSheet, firstCall, motionOf, nextDefRole, PlayPicker, takeRole, type Call } from "./play-picker";
import { ResultBanner } from "./banner";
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
const lastName = (n: string) => n.split(" ").slice(1).join(" ") || n;
const lookOf = (d: DefPlay | null | undefined): DefLook => (!d ? "zone" : d.pres === "blitz" ? "blitz" : d.cov);

let mounts = 0;

/** What happened between two of your snaps, one line each. */
function sideline(save: RebuildSave, s: CallSession, plays: PlayLog[]): string[] {
  const them = save.teams[s.side === 0 ? s.g.a : s.g.h];
  const out: string[] = [];
  for (const p of plays) if (p.o === s.side && ["fg", "fgx", "punt", "xp", "xpx", "two", "twox", "safety", "turnover"].includes(p.k)) out.push(p.txt);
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
  const [rawCall, setCall] = useState<Call>(firstCall);
  /** The last couple of plays you called: they can't be dealt again right away. */
  const [recent, setRecent] = useState<string[]>([]);
  const lastHand = useRef<string[]>([]);
  const [picked, setPicked] = useState<{ slot: Slot; name: string } | null>(null);
  const [sheet, setSheet] = useState(true);
  /** Fourth down: the kick you're taking on the meter. */
  const [kicking, setKicking] = useState<"fg" | "punt" | "onside" | null>(null);
  /** On defense: the coverage you called, and whether you've said you're ready. */
  const [dLook, setDLook] = useState<DefLook>("zone");
  const [dReady, setDReady] = useState(false);
  /** Who you play on defense; kept from down to down. */

  const [prefs, setPrefs] = useJumpPrefs();
  /** Who you play on defense: starts as your saved choice, and what you pick here carries from down to down. */
  const [dRole, setDRole] = useState(prefs.defRole);
  const [settings, setSettings] = useState(false);
  const [phase, setPhase] = useState<FieldPhase>("pre");
  /** After a down: the result banner and what happened before your next snap. */
  const [after, setAfter] = useState<{ r: PlayResult | null; who?: string | undefined; lines: string[]; def?: boolean; mine?: boolean } | null>(null);
  const shownSim = useRef<PlaySim | null>(null);

  // Start (or resume) once.
  useEffect(() => {
    const me = ++mounts;
    update((s) => {
      // Which side you play is fixed when the game starts (it's saved with the game, so a reload asks on the same downs).
      ref.current = startCall(s, sidesMode(prefs.sides));
      const sess = ref.current;
      if (sess?.game.over) {
        completeCall(s, sess);
        finished.current = true;
        setDone(true);
      }
    });
    setTick((x) => x + 1);
    return () => {
      // Leaving mid-game: the coordinators finish it (the downs you played stand).
      setTimeout(() => {
        if (mounts === me && !finished.current) update((s) => void finishCall(s));
      }, 60);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const sess = ref.current;
  const game = sess?.game;
  const w = game?.waiting ?? null;
  const snapNo = save.call?.answers.length ?? 0;
  // This down's call sheet: three plays dealt for the situation (seeded by the snap, so a reload deals the same three).
  const handKey = sess && w?.kind === "off" ? `${sess.g.id}:hand:${snapNo}:${w.down}:${w.togo}:${w.yl}` : "";
  const hand = useMemo(
    () => {
      if (!handKey || !w) return null;
      // The plays on the sheet before this one sit out a down when something else fits.
      const dealt = dealHand(w.down, w.togo, w.yl, recent, makeRng(mixSeed(save.seed, handKey)), lastHand.current);
      lastHand.current = dealt.map((p) => p.id);
      return dealt;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [handKey, save.seed],
  );
  const call: Call = hand && !hand.includes(rawCall.play) ? { play: hand[0] as Play, motion: "none", hot: {} } : rawCall;
  const play = call.play;
  const myTeam = sess ? (sess.side === 0 ? sess.g.h : sess.g.a) : save.team;
  const foe = sess ? (sess.side === 0 ? sess.g.a : sess.g.h) : save.team;
  const off0 = useMemo(() => lineupFrom(depthOf(save, myTeam), rosterOf(save, myTeam)), [save, myTeam]);
  const def0 = useMemo(() => lineupFrom(depthOf(save, foe), rosterOf(save, foe)), [save, foe]);
  const off = off0;
  const def = def0;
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
    if (w.kind === "off") s = new PlaySim({ off, def, play, look: real, los: w.yl, rng: makeRng(mixSeed(save.seed, `${sess.g.id}:jump:${snapNo}:${play.id}`)), motion: motionOf(call), hot: call.hot, ease: easeFor(prefs.level, true) });
    else {
      // Their offense against your defense. Their play comes from the situation (seeded by the snap, so changing
      // your coverage doesn't change what they run); you start as the free safety until you tap someone else.
      const their = pickOffPlay(w.down, w.togo, w.yl, makeRng(mixSeed(save.seed, `${sess.g.id}:jumpd:${snapNo}`)));
      s = new PlaySim({ off: def, def: off, play: their, look: dLook, los: w.yl, rng: makeRng(mixSeed(save.seed, `${sess.g.id}:jumpd:${snapNo}:${dLook}`)), ease: easeFor(prefs.level, false) });
      takeRole(s, dRole);
    }
    shownSim.current = s;
    return s;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sess, w?.kind, w?.yl, snapNo, call, dLook, dRole, after === null, off, def, real]);
  // A new down: nobody's ready yet.
  useEffect(() => setDReady(false), [sim]);

  if (!sess || !game) return <div className="fixed inset-0 z-50 bg-background" />;
  const g = sess.g;
  const mySide = sess.side;

  /** Give the engine an answer (saved first), and collect what happened before the next question. */
  const answer = (a: Answer | null, shown: { r: PlayResult | null; who?: string | undefined; def?: boolean; mine?: boolean } | null, wholeDrive = false) => {
    const from = game.plays.length;
    const driveSide = game.off;
    const wasDef = game.waiting?.kind === "def";
    update((s) => {
      let over = answerCall(s, sess, a);
      // "Sim the drive": the coordinator keeps calling until the ball changes hands (a turnover counts: the next
      // thing asked is for the other unit, and that one is yours to play).
      for (let i = 0; wholeDrive && !over && i < 40 && game.waiting && (game.waiting.kind === "def") === wasDef && !game.plays.slice(from).some((p) => p.o !== driveSide || p.td || p.k === "punt" || p.k === "fg" || p.k === "fgx"); i++) over = answerCall(s, sess, null);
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
    if (shown?.r || lines.length) setAfter({ r: shown?.r ?? null, who: shown?.who, lines, def: !!shown?.def, mine: !!shown?.mine });
    setTick((x) => x + 1);
  };

  const onResult = (r: PlayResult, s: PlaySim) => {
    const a = encodePlayed({ k: r.kind, y: r.yards, air: r.air, who: r.kind === "sack" || r.kind === "away" ? undefined : r.target, by: r.by, td: r.td, oob: r.note === "Out of bounds", pid: s.o.play.id, ret: r.kind === "int" ? (r.defTd ? 100 : (r.ret ?? 0)) : undefined });
    if (s.userDef === null) setRecent((x) => [s.o.play.id, ...x].slice(0, 2));
    answer(a, { r, who: r.target ? s.byId.get(r.target)?.p.n : undefined, def: s.userDef !== null, mine: s.userDef !== null && r.by === s.userDef && !r.td });
  };

  const leave = async () => {
    if (done) return onClose();
    const ok = await askConfirm({ title: "Leave the game?", description: exhibition ? "This game isn't saved. Leaving ends it." : "Your coordinators play the rest of it. The downs you played stand, so the game can't be replayed.", confirmLabel: "Leave" });
    if (!ok) return;
    finished.current = true;
    update((s) => void finishCall(s));
    onClose();
  };

  const home = save.teams[g.h];
  const away = save.teams[g.a];
  const header = <ScoreBug home={home} away={away} score={game.score} q={game.q} clock={game.clock} down={done ? undefined : w?.down} togo={done ? undefined : w?.togo} yl={done ? undefined : w?.yl} timeouts={done ? undefined : (w?.to ?? undefined)} note={done ? "Final" : g.po ? ROUND_NAME[g.po] : weekLabel(g.week)} onClose={() => void leave()} onSettings={() => setSettings((x) => !x)} />;
  const compact = isSideways() || (typeof window !== "undefined" && window.innerHeight < 740);

  // ---- the game is over
  if (done) {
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

  // ---- fourth down, or the sideline report with no field to show yet
  if (w?.kind === "kick" && !after) {
    return (
      <GameScreen className="flex flex-col bg-background">
        {kicking === "onside" && (
          <KickMeter
            kind="onside"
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
        {!kicking && <FourthBackdrop kit={kit} yl={35} />}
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
      <GameScreen className="flex flex-col bg-background">
        {kicking && w?.kind === "fourth" && (
          <KickMeter
            kind={kicking}
            dist={fg}
            kpw={Number(kpw)}
            kac={Number(kac)}
            scene={{ kit, yl: w.yl }}
            onCancel={() => setKicking(null)}
            onDone={(k) => {
              const kind = kicking;
              setKicking(null);
              // No taps in time: the kicker does it himself (the engine's own roll).
              if (!k) return answer(kind, null);
              if (kind === "fg") answer(fgGood(fg, Number(kpw), Number(kac), k).good ? "fg+" : "fg-", null);
              else answer(`punt:${Math.max(5, Math.min(75, puntNet(Number(kpw), k) + 5))}`, null);
            }}
          />
        )}
        {w?.kind === "fourth" && !kicking && <FourthBackdrop kit={kit} yl={w.yl} />}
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
  const shown = w?.look ? lookOf(w.look) : null;
  return (
    <GameScreen className="flex select-none flex-col bg-background" style={{ touchAction: "none" }}>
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
        onPhase={setPhase}
        onResult={onResult}
        tap={prefs.tap}
        sound={prefs.sound}
        buzz={prefs.buzz}
        autoSwitch={prefs.autoSwitch}
        bug={header}
        onPick={after || onDefense || play.kind === "run" ? undefined : (slot, name) => setPicked({ slot, name })}
        top={
          settings ? (
            <JumpSettings prefs={prefs} update={setPrefs} onClose={() => setSettings(false)} stars={starsIn(sim, (onDefense ? "d" : "o"))} />
          ) : after ? (
            <div className="mx-3 mt-3 flex flex-col items-center gap-1.5">
              {r && <ResultBanner r={r} def={after.def} first={!after.def && !r.td && (r.kind === "pass" || r.kind === "run") && r.yards > 0 && w?.kind === "off" && w.down === 1} />}
              {after.mine && <span className="animate-in fade-in rounded-full bg-primary px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider text-primary-foreground">Your play</span>}
              {r && (
                <span className="rounded-full bg-background/85 px-3 py-1 text-xs">
                  {after.who ? `${lastName(after.who)} · ` : ""}
                  {r.note}
                </span>
              )}
              {after.lines.length > 0 && (
                <div className="w-full max-w-sm rounded-xl bg-background/92 p-3 text-left text-xs leading-5">
                  {after.lines.slice(-6).map((l, i) => (
                    <div key={i}>{l}</div>
                  ))}
                </div>
              )}
            </div>
          ) : phase === "pre" && onDefense ? (
            <div className="mt-2 flex flex-col items-center gap-1">
              <span className="rounded-full bg-background/85 px-3 py-1 text-xs font-semibold">You're on defense</span>
              <span className="rounded-full bg-background/70 px-2 py-0.5 text-[11px] text-muted-foreground">Tap a defender to take him. Drag to move him. Then Ready</span>
            </div>
          ) : phase === "pre" ? (
            <div className="mt-2 flex flex-col items-center gap-1">
              <span className="rounded-full bg-background/85 px-3 py-1 text-xs font-semibold">Tap the field to snap</span>
              {play.kind !== "run" && <span className="rounded-full bg-background/70 px-2 py-0.5 text-[11px] text-muted-foreground">Tap a player to change his route</span>}
              {shown && <span className="rounded-full bg-background/70 px-2 py-0.5 text-[11px] text-muted-foreground">They&apos;re showing {LOOK_NAME[shown].toLowerCase()}</span>}
            </div>
          ) : null
        }
        panel={
          after ? (
            <div className="flex flex-col gap-2 rounded-2xl border border-white/15 bg-background/85 p-2 backdrop-blur-md">
              <button type="button" onClick={() => setAfter(null)} className="h-14 rounded-xl bg-primary text-base font-semibold text-primary-foreground">
                {w?.kind === "fourth" ? "4th down" : w?.kind === "kick" ? "Kickoff" : `Next: ${w ? `${ord(w.down)} & ${w.togo} on ${spot(w.yl)}` : "continue"}`}
              </button>
            </div>
          ) : onDefense ? (
            <DefenseSheet
              look={dLook}
              setLook={setDLook}
              ready={dReady}
              onReady={() => setDReady(true)}
              who={defJob(sim)?.who}
              job={defJob(sim)?.job}
              onWho={() => setDRole(nextDefRole(sim?.userDef ? (sim.byId.get(sim.userDef)?.role ?? dRole) : dRole))}
              extra={
                <>
                  <CycleButton label="Sim" value="This play" onNext={() => answer(null, null)} disabled={dReady} />
                  <CycleButton label="Sim" value="This drive" onNext={() => answer(null, null, true)} disabled={dReady} />
                </>
              }
            />
          ) : (
            <PlayPicker
              call={call}
              setCall={(c) => (setCall(c), setPicked(null))}
              picked={picked?.slot ?? null}
              pickedName={picked ? lastName(picked.name) : undefined}
              clearPicked={() => setPicked(null)}
              compact={compact}
              open={sheet}
              setOpen={setSheet}
              hand={hand ?? undefined}
              extra={
                <>
                  <CycleButton label="Sim" value="This play" onNext={() => answer(null, null)} />
                  <CycleButton label="Sim" value="This drive" onNext={() => answer(null, null, true)} />
                </>
              }
            />
          )
        }
      />
    </GameScreen>
  );
}
