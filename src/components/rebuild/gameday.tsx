/**
 * Rebuild — game day: call your game (Key Moments or Full Game) and watch any
 * of your games play back with the field, drives and win probability.
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { FastForward, Pause, Play, X } from "lucide-react";
import { askConfirm } from "@/components/confirm-host";
import {
  answerCall,
  completeCall,
  drives,
  finishCall,
  FOURTH_LABEL,
  pregameEdge,
  SPEEDS,
  startCall,
  wpSeries,
  type CallMode,
  type CallSession,
} from "@/lib/rebuild/live";
import { ROUND_NAME, weekLabel, type RebuildSave } from "@/lib/rebuild/season";
import { AREA_OF, coordinatorTip, DEF_HINT, encodePlay, FORMATIONS, isRun, playById, PLAYS, receivers, targetFor, tendencies, type NamedPlay } from "@/lib/rebuild/playsheet";
import { COV_LABEL, encodeDef, encodeOff, PRES_LABEL, type Answer, type Coverage, type Formation, type PlayLog, type Pressure, type Question } from "@/lib/rebuild/sim";
import type { Lineup } from "@/lib/rebuild/depth";
import { bannerFor, halftimeAt, scoringSummary, statsSoFar, type Banner } from "@/lib/rebuild/broadcast";
import { TeamStats } from "./box-score";
import { FieldPlay } from "./field-play";
import type { ScheduledGame, Team } from "@/lib/rebuild/types";
import { readableOn, Segmented, TeamMark } from "./kit";
import { celebrate, Cta, Ghost, Section, teamVars, Versus } from "./ui";

type Update = (fn: (s: RebuildSave) => void) => void;


const clockText = (t: number) => `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
const qText = (q: number) => (q >= 5 ? "OT" : `Q${q}`);
const ord = (d: number) => (d === 1 ? "1st" : d === 2 ? "2nd" : d === 3 ? "3rd" : "4th");
const spot = (yl: number) => (yl === 50 ? "50" : yl < 50 ? `own ${yl}` : `opp ${100 - yl}`);

// ---------------------------------------------------------------- shared pieces

export function FieldBar({ home, away, yl, off, togo, className = "" }: { home: Team | undefined; away: Team | undefined; yl: number; off: 0 | 1; togo?: number | undefined; className?: string }) {
  // Home drives left to right.
  const x = off === 0 ? yl : 100 - yl;
  const first = togo != null ? (off === 0 ? Math.min(100, yl + togo) : Math.max(0, 100 - yl - togo)) : null;
  const pct = (v: number) => `${8.33 + v * 0.8333}%`;
  return (
    <div className={`relative h-12 overflow-hidden border border-border bg-success/25 ${className}`}>
      <div className="absolute inset-y-0 left-0 w-[8.33%]" style={{ background: home?.c ?? "#333333" }} />
      <div className="absolute inset-y-0 right-0 w-[8.33%]" style={{ background: away?.c ?? "#333333" }} />
      {[10, 20, 30, 40, 50, 60, 70, 80, 90].map((v) => (
        <div key={v} className="absolute inset-y-0 w-px bg-foreground/20" style={{ left: pct(v) }} />
      ))}
      {first != null && first > 0 && first < 100 && <div className="absolute inset-y-0 w-0.5 bg-warning" style={{ left: pct(first) }} />}
      <div className="absolute top-1/2 h-4 w-6 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-background bg-foreground" style={{ left: pct(Math.max(0, Math.min(100, x))) }} />
    </div>
  );
}

export function WinChart({ wp, upto, mySide, marks, className = "" }: { wp: number[]; upto: number; mySide: 0 | 1; /** Play indexes to mark on the line (scores). */ marks?: { i: number; mine: boolean }[]; className?: string }) {
  const n = Math.max(1, wp.length - 1);
  const y = (p: number) => (mySide === 0 ? 1 - p : p) * 100;
  const shown = wp.slice(0, upto + 1);
  const pts = shown.map((p, i) => `${(i / n) * 100},${y(p)}`).join(" ");
  const endX = ((shown.length - 1) / n) * 100;
  const now = wp[Math.min(upto, wp.length - 1)] ?? 0.5;
  const mine = mySide === 0 ? now : 1 - now;
  return (
    <div className={className}>
      <div className="mb-1 flex items-end justify-between">
        <span className="text-xs font-semibold text-muted-foreground">Your chance to win</span>
        <span className={`rb-num text-2xl ${mine >= 0.6 ? "text-success" : mine <= 0.4 ? "text-destructive" : ""}`}>{Math.round(mine * 100)}%</span>
      </div>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="h-20 w-full bg-surface" role="img" aria-label={`Win chance ${Math.round(mine * 100)} percent`}>
        {/* Above the middle line you're favored. */}
        <rect x="0" y="0" width="100" height="50" fill="var(--success)" opacity="0.06" />
        <line x1="0" y1="50" x2="100" y2="50" stroke="var(--border)" strokeWidth="1" vectorEffect="non-scaling-stroke" strokeDasharray="3 3" />
        {shown.length > 1 && <polygon points={`0,50 ${pts} ${endX},50`} fill="var(--tm-ink)" opacity="0.18" />}
        <polyline points={pts} fill="none" stroke="var(--tm-ink)" strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
        {(marks ?? [])
          .filter((m) => m.i <= upto)
          .map((m) => (
            <line key={m.i} x1={(m.i / n) * 100} x2={(m.i / n) * 100} y1={m.mine ? 0 : 92} y2={m.mine ? 8 : 100} stroke={m.mine ? "var(--success)" : "var(--destructive)"} strokeWidth="2" vectorEffect="non-scaling-stroke" />
          ))}
      </svg>
      {marks && marks.length > 0 && <div className="mt-0.5 text-[10px] text-muted-foreground">Ticks along the top are your scores, along the bottom theirs.</div>}
    </div>
  );
}

/**
 * The scoreboard, broadcast style: each team's color block with its score, the quarter and clock
 * between them, the down-and-distance strip underneath, and a marker on the side with the ball.
 */
function Scoreboard({ save, g, score, q, t, sub, ball, final }: { save: RebuildSave; g: ScheduledGame; score: [number, number]; q: number; t: number; sub?: string | undefined; /** Side with the ball: 0 home, 1 away. */ ball?: 0 | 1 | undefined; final?: boolean }) {
  const home = save.teams[g.h];
  const away = save.teams[g.a];
  const block = (team: Team | undefined, pts: number, has: boolean, right: boolean, mine: boolean) => (
    <div className={`relative flex min-w-0 items-center gap-2 px-2.5 py-2 ${right ? "flex-row-reverse text-right" : ""}`} style={{ background: team?.c ?? "var(--surface-2)", color: readableOn(team?.c ?? "#222222") }}>
      <div className="min-w-0 flex-1">
        <div className="truncate font-display text-2xl leading-none">{team?.ab}</div>
        <div className="mt-0.5 truncate text-[10px] font-semibold opacity-80">{mine ? "You" : team?.nick}</div>
      </div>
      {/* The key makes the number pop when it changes. */}
      <div key={pts} className="rb-num rb-pop text-[2.6rem]">
        {pts}
      </div>
      {has && !final && <i className={`absolute bottom-0 h-1 w-6 ${right ? "right-2.5" : "left-2.5"}`} style={{ background: readableOn(team?.c ?? "#222222") }} aria-label="Has the ball" />}
      <i className="absolute inset-x-0 top-0 h-[3px]" style={{ background: team?.c2 ?? "transparent" }} aria-hidden />
    </div>
  );
  return (
    <div className="-mx-3 -mt-3 border-b border-border">
      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-stretch">
        {block(away, score[1], ball === 1, false, g.a === save.team)}
        <div className="flex w-[4.4rem] flex-col items-center justify-center bg-background">
          <div className="font-display text-lg leading-none">{final ? "Final" : qText(q)}</div>
          {!final && <div className="mt-0.5 text-xs tabular-nums text-muted-foreground">{clockText(Math.max(0, t))}</div>}
        </div>
        {block(home, score[0], ball === 0, true, g.h === save.team)}
      </div>
      {sub && <div className="bg-surface px-3 py-1.5 text-center text-xs font-semibold">{sub}</div>}
    </div>
  );
}

/** A banner for the plays that earn one (scores, turnovers, 25+ yards, a stop). It slides in with the play. */
function BannerStrip({ b, team, playKey }: { b: Banner | null; team: Team | undefined; playKey: number }) {
  if (!b) return <div className="h-8" aria-hidden />;
  const bg = b.tone === "score" ? "var(--primary)" : b.tone === "turnover" ? "var(--destructive)" : b.tone === "big" ? (team?.c ?? "var(--foreground)") : "var(--surface-2)";
  const fg = b.tone === "score" ? "var(--primary-foreground)" : b.tone === "turnover" ? "var(--destructive-foreground)" : b.tone === "big" ? readableOn(team?.c ?? "#222222") : "var(--foreground)";
  return (
    <div key={playKey} className="rb-banner flex h-8 items-center justify-between gap-2 px-3" style={{ background: bg, color: fg }} role="status">
      <span className="font-display text-xl leading-none tracking-wide">{b.word}</span>
      <span className="truncate text-xs font-semibold opacity-90">{team?.nick}</span>
    </div>
  );
}

function PlayList({ save, g, plays }: { save: RebuildSave; g: ScheduledGame; plays: PlayLog[] }) {
  return (
    <div className="rb-list">
      {plays.map((p, i) => {
        const t = save.teams[p.o === 0 ? g.h : g.a];
        const score = p.td || p.k === "fg";
        const bad = p.k === "int" || p.k === "fum";
        return (
          <div key={i} className="flex items-start gap-2.5 py-1.5 text-sm" style={{ boxShadow: `inset 3px 0 0 ${score ? "var(--primary)" : bad ? "var(--destructive)" : (t?.c ?? "transparent")}`, paddingLeft: "0.6rem" }}>
            <span className="mt-0.5 w-8 shrink-0 font-display text-sm leading-none text-muted-foreground">{t?.ab}</span>
            <span className={`min-w-0 flex-1 leading-snug ${score ? "font-semibold" : ""}`}>
              {p.dn > 0 && ["run", "pass", "inc", "sack", "int", "fum", "scr", "pen", "kneel"].includes(p.k) && (
                <span className="block text-[11px] font-normal text-muted-foreground">
                  {ord(p.dn)} & {p.tg} · {qText(p.q)} {clockText(p.t)}
                </span>
              )}
              {p.txt}
            </span>
          </div>
        );
      })}
    </div>
  );
}

/** Both offenses so far, side by side: you on the left. */
function StatsSoFar({ plays, upto, homeAb, awayAb, title }: { plays: PlayLog[]; upto: number; homeAb: string; awayAb: string; title: string }) {
  const st = statsSoFar(plays, upto);
  // Same sides as the scoreboard above: road team left, home team right.
  const l = st[1];
  const r = st[0];
  if (l.plays + r.plays < 6) return null;
  return (
    <Section title={title}>
      <div className="mb-1 flex justify-between text-xs font-semibold text-muted-foreground">
        <span>{awayAb}</span>
        <span>{homeAb}</span>
      </div>
      <Versus label="Total yards" a={l.yards} b={r.yards} />
      <Versus label="Passing" a={l.pass} b={r.pass} />
      <Versus label="Rushing" a={l.rush} b={r.rush} />
      <Versus label="Turnovers" a={l.turnovers} b={r.turnovers} lowerWins />
      <Versus label="Big plays" a={l.big} b={r.big} />
      <div className="mt-1.5 grid grid-cols-3 border-t border-border/70 pt-1.5 text-center text-xs">
        <span className="text-left font-semibold tabular-nums">
          {l.third[0]}/{l.third[1]}
        </span>
        <span className="text-muted-foreground">3rd down</span>
        <span className="text-right font-semibold tabular-nums">
          {r.third[0]}/{r.third[1]}
        </span>
      </div>
    </Section>
  );
}

/** Every score in order with the running score. Tap one to jump there (Watch). */
function ScoringSummary({ save, g, plays, upto, onJump }: { save: RebuildSave; g: ScheduledGame; plays: PlayLog[]; upto: number; onJump?: (i: number) => void }) {
  const list = scoringSummary(plays).filter((x) => x.i <= upto);
  if (!list.length) return null;
  return (
    <Section title="Scoring">
      <div className="rb-list">
        {list.map((x) => {
          const t = save.teams[x.side === 0 ? g.h : g.a];
          const body = (
            <>
              <span className="w-12 shrink-0 text-[11px] tabular-nums text-muted-foreground">
                {qText(x.q)} {clockText(Math.max(0, x.t))}
              </span>
              <TeamMark team={t} size={20} />
              <span className="min-w-0 flex-1 truncate text-sm">{x.text}</span>
              <span className="rb-num shrink-0 text-base">
                {x.score[1]}-{x.score[0]}
              </span>
            </>
          );
          return onJump ? (
            <button key={x.i} type="button" onClick={() => onJump(x.i)} className="flex w-full items-center gap-2 py-1.5 text-left active:bg-surface-2/60">
              {body}
            </button>
          ) : (
            <div key={x.i} className="flex items-center gap-2 py-1.5">
              {body}
            </div>
          );
        })}
      </div>
    </Section>
  );
}

// ---------------------------------------------------------------- calling a game

/** Mount counter: a quick unmount/remount (React's dev double-run) must not end the game. */
let mounts = 0;

export function CallGame({ save, update, mode, onClose, openBox }: { save: RebuildSave; update: Update; mode: CallMode; onClose: () => void; openBox: (id: string) => void }) {
  const ref = useRef<CallSession | null>(null);
  const [, setTick] = useState(0);
  const [done, setDone] = useState<string | null>(null);
  const finished = useRef(false);

  // Start (or resume) once.
  useEffect(() => {
    const me = ++mounts;
    update((s) => {
      ref.current = startCall(s, mode);
    });
    // No game left to call (this week's is already over): back to the franchise, not an empty screen.
    if (!ref.current) {
      finished.current = true;
      return onClose();
    }
    setTick((x) => x + 1);
    return () => {
      // Leaving mid-game: the coordinators finish it (calls already made stand).
      setTimeout(() => {
        if (mounts === me && !finished.current) update((s) => void finishCall(s));
      }, 60);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const sess = ref.current;
  if (!sess) return <Overlay onClose={onClose}>{null}</Overlay>;
  const g = sess.g;
  const game = sess.game;
  const w = game.waiting;
  const mySide = sess.side;
  const plays = game.plays;
  const last = plays.filter((p) => p.k !== "end").slice(-1)[0];
  const recent = plays.slice(-4).reverse();
  const edge = pregameEdge(save, g);
  const wp = wpSeries(plays.length ? plays : [{ q: 1, t: 900, o: 0, dn: 1, tg: 10, yl: 25, k: "ko", y: 0, txt: "" }], edge);
  const names = playerNames(save);

  const answer = (a: Answer | null) => {
    update((s) => {
      const over = answerCall(s, sess, a);
      if (over) {
        completeCall(s, sess);
        finished.current = true;
        setDone(g.id);
      }
    });
    setTick((x) => x + 1);
  };

  const leave = async () => {
    if (done) return onClose();
    const ok = await askConfirm({ title: "Leave the game?", description: "Your coordinators call the rest of it. The calls you made stand, so the game can't be replayed.", confirmLabel: "Leave" });
    if (!ok) return;
    finished.current = true;
    update((s) => void finishCall(s));
    onClose();
  };

  const myScore = game.score[mySide];
  const theirs = game.score[mySide === 0 ? 1 : 0];
  const lastOff = last ? save.teams[last.o === 0 ? g.h : g.a] : undefined;
  const lastDef = last ? save.teams[last.o === 0 ? g.a : g.h] : undefined;
  const banner = bannerFor(last);
  const marks = scoringSummary(plays).map((x) => ({ i: x.i, mine: x.side === mySide }));
  const half = halftimeAt(plays);
  // Halftime shows once: on the first decision of the second half.
  const atHalf = !done && half >= 0 && plays.length - 1 - half <= 2 && game.q === 3;
  const ball: 0 | 1 | undefined = w ? (w.kind === "def" ? ((mySide === 0 ? 1 : 0) as 0 | 1) : mySide) : last?.o;
  return (
    <Overlay onClose={() => void leave()} title={`${g.po ? ROUND_NAME[g.po] : weekLabel(g.week)} · ${sess.mode === "full" ? "Full game" : "Key moments"}`} team={save.teams[save.team]}>
      <Scoreboard
        save={save}
        g={g}
        score={game.score}
        q={game.q}
        t={Math.round(game.clock)}
        ball={ball}
        final={!!done}
        sub={done ? undefined : w ? `${ord(w.down)} & ${w.togo} · ball on the ${spot(w.yl)}${w.to != null ? ` · ${w.to} timeout${w.to === 1 ? "" : "s"} left` : ""}` : undefined}
      />
      <div className="-mx-3">
        <BannerStrip b={banner} team={banner ? save.teams[banner.side === 0 ? g.h : g.a] : undefined} playKey={plays.length} />
      </div>
      <FieldPlay play={last} offTeam={lastOff} defTeam={lastDef} name={names} />
      {last && <div className="mt-1 text-center text-xs text-muted-foreground">{last.txt}</div>}

      {done ? (
        <Postgame save={save} g={g} plays={plays} mySide={mySide} myScore={myScore} theirs={theirs} onBox={() => openBox(g.id)} onClose={onClose} />
      ) : w ? (
        <div className="mt-3">
          {atHalf && (
            <div className="rb-edge mb-3 bg-surface px-3 py-2">
              <div className="font-display text-xl leading-none">Halftime · {myScore > theirs ? `you lead ${myScore}-${theirs}` : myScore < theirs ? `you trail ${theirs}-${myScore}` : `tied at ${myScore}`}</div>
              <HalfRead plays={plays} upto={half} mySide={mySide} />
            </div>
          )}
          {w.kind === "fourth" && <FourthPanel q={w} save={save} side={mySide} lineup={game.L[mySide]} onAnswer={answer} />}
          {w.kind === "off" && <OffensePanel q={w} save={save} lineup={game.L[mySide]} plays={plays} onAnswer={answer} />}
          {w.kind === "def" && <DefensePanel q={w} save={save} lineup={game.L[mySide === 0 ? 1 : 0]} plays={plays} names={names} onAnswer={answer} />}
        </div>
      ) : null}

      <WinChart className="mt-4" wp={wp} upto={wp.length - 1} mySide={mySide} marks={marks} />
      {!done && <StatsSoFar plays={plays} upto={plays.length - 1} homeAb={save.teams[g.h]?.ab ?? ""} awayAb={save.teams[g.a]?.ab ?? ""} title="The game so far" />}
      {!done && (
        <Section title="Latest plays">
          <PlayList save={save} g={g} plays={recent} />
        </Section>
      )}
    </Overlay>
  );
}

/** One plain sentence about the first half, from the numbers. */
function HalfRead({ plays, upto, mySide }: { plays: PlayLog[]; upto: number; mySide: 0 | 1 }) {
  const st = statsSoFar(plays, upto);
  const me = st[mySide];
  const them = st[mySide === 0 ? 1 : 0];
  const parts: string[] = [`You have ${me.yards} yards to their ${them.yards}.`];
  if (me.turnovers !== them.turnovers) parts.push(me.turnovers > them.turnovers ? `You've given it away ${me.turnovers} ${me.turnovers === 1 ? "time" : "times"} to their ${them.turnovers}.` : `You've taken it away ${them.turnovers} ${them.turnovers === 1 ? "time" : "times"}.`);
  if (me.pass + me.rush > 0) parts.push(me.rush > me.pass ? `The run is working: ${me.rush} on the ground.` : them.sacked + me.sacked > 0 && me.sacked >= 3 ? `Protection is a problem: sacked ${me.sacked} times.` : `${me.pass} through the air.`);
  return <p className="mt-1 text-xs leading-snug text-muted-foreground">{parts.join(" ")}</p>;
}

/** The final: who won, the score by its plays, the stats that decided it, and your calls. */
function Postgame({ save, g, plays, mySide, myScore, theirs, onBox, onClose }: { save: RebuildSave; g: ScheduledGame; plays: PlayLog[]; mySide: 0 | 1; myScore: number; theirs: number; onBox: () => void; onClose: () => void }) {
  const won = myScore > theirs;
  const opp = save.teams[mySide === 0 ? g.a : g.h];
  useEffect(() => {
    if (won) celebrate({ tag: "Win", title: `${myScore}-${theirs} over the ${opp?.nick ?? ""}`, tone: "gold" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className="mt-3">
      <div className="flex items-end justify-between gap-3">
        <div>
          <div className={`font-display text-[2.6rem] leading-none ${won ? "text-primary" : ""}`}>{won ? "You win" : myScore < theirs ? "You lose" : "A tie"}</div>
          <div className="mt-1 text-sm text-muted-foreground">
            {myScore}-{theirs} {mySide === 0 ? "over" : "at"} the {opp?.nick}
            {plays.some((p) => p.q >= 5) ? " in overtime" : ""}
          </div>
        </div>
      </div>
      <CallReport save={save} plays={plays} side={mySide} />
      <div className="mt-3 space-y-2">
        <Cta onClick={onClose}>Back to the team</Cta>
        <Ghost className="w-full" onClick={onBox}>
          Full box score
        </Ghost>
      </div>
      {save.box[g.id] ? (
        <Section title="How it was decided">
          <TeamStats box={save.box[g.id] as NonNullable<RebuildSave["box"][string]>} homeAb={save.teams[g.h]?.ab ?? ""} awayAb={save.teams[g.a]?.ab ?? ""} />
        </Section>
      ) : (
        <StatsSoFar plays={plays} upto={plays.length - 1} homeAb={save.teams[g.h]?.ab ?? ""} awayAb={save.teams[g.a]?.ab ?? ""} title="How it was decided" />
      )}
      <ScoringSummary save={save} g={g} plays={plays} upto={plays.length - 1} />
    </div>
  );
}

/** Last name by player id, for the field. */
function playerNames(save: RebuildSave) {
  const m = new Map(save.players.map((p) => [p.id, p.n]));
  return (id: string) => {
    const n = m.get(id) ?? "";
    const parts = n.split(" ").filter((x) => !/^(jr\.?|sr\.?|ii|iii|iv|v)$/i.test(x));
    return parts.length > 1 ? parts.slice(1).join(" ") : n;
  };
}

const late = (q: Question) => (q.q === 2 || q.q >= 4) && (q.half ?? 999) <= (q.q >= 4 ? 300 : 120);

function OffensePanel({ q, save, lineup, plays, onAnswer }: { q: Question; save: RebuildSave; lineup: Lineup; plays: PlayLog[]; onAnswer: (a: Answer | null) => void }) {
  const staff = save.staff[save.team];
  const plan = save.plan;
  const tip = useMemo(() => coordinatorTip(q, staff?.book.off), [q, staff]);
  const [f, setF] = useState<Formation>(() => lastFormation ?? tip.f);
  const [to, setTo] = useState<string | null>(null);
  const [tempo, setTempo] = useState<"h" | "m" | undefined>(undefined);
  const [timeout, setTimeoutAfter] = useState(false);
  const recs = receivers(lineup);
  const tend = tendencies(plays, q.side === 0 ? 1 : 0, false);
  const lead = q.score[q.side] - q.score[q.side === 0 ? 1 : 0];
  const call = (play: NamedPlay, form: Formation) => {
    lastFormation = form;
    const target = to && !isRun(play.c) ? recs.find((p) => p.id === to) : targetFor(play, lineup, plan);
    onAnswer(encodeOff(encodePlay(play, form, target, { tempo, to: timeout })));
  };
  const look = q.look;
  return (
    <div className="space-y-2">
      {look && (
        <div className="bg-surface-2 px-3 py-2 text-sm">
          <span className="text-muted-foreground">They're showing </span>
          <span className="font-semibold">
            {COV_LABEL[look.cov]} · {PRES_LABEL[look.pres]}
          </span>
          {look.dbl && <span className="font-semibold"> · doubling {lineupName(lineup, look.dbl)}</span>}
          <div className="text-xs text-muted-foreground">
            {DEF_HINT[look.pres === "four" ? look.cov : look.pres]}
            {tend.blitzThird != null && q.down === 3 ? ` They've blitzed ${Math.round(tend.blitzThird * 100)}% of 3rd downs today.` : ""}
          </div>
        </div>
      )}
      <button type="button" onClick={() => call(tip.play, tip.f)} className="flex w-full items-center gap-3 border border-primary/50 bg-primary/10 p-3 text-left">
        <span className="bg-primary px-2 py-1 text-[11px] font-bold text-primary-foreground">OC</span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold">
            {FORMATIONS.find((x) => x.f === tip.f)?.name} · {tip.play.name}
          </span>
          <span className="block text-xs text-muted-foreground">{tip.why}</span>
        </span>
      </button>
      <div className="-mx-1 flex gap-1 overflow-x-auto px-1">
        {FORMATIONS.map((x) => (
          <button key={x.f} type="button" onClick={() => setF(x.f)} className={`h-8 shrink-0 border border-border px-3 text-xs font-semibold ${f === x.f ? "bg-foreground text-background" : "bg-surface-2 text-muted-foreground"}`}>
            {x.name}
          </button>
        ))}
      </div>
      <p className="px-1 text-[11px] text-muted-foreground">{FORMATIONS.find((x) => x.f === f)?.note}</p>
      <div className="grid grid-cols-2 gap-2">
        {PLAYS[f].map((play) => {
          const target = to && !isRun(play.c) ? recs.find((p) => p.id === to) : targetFor(play, lineup, plan);
          const grade = staff?.book.off[AREA_OF[play.c]];
          return (
            <button key={play.id} type="button" onClick={() => call(play, f)} className="bg-surface-2 p-2.5 text-left active:bg-primary/20">
              <span className="flex items-center justify-between gap-1">
                <span className="text-sm font-semibold">{play.name}</span>
                {grade != null && <span className={`px-1.5 text-[11px] font-semibold tabular-nums ${grade >= 82 ? "bg-primary/20 text-primary" : grade < 68 ? "bg-destructive/15 text-destructive" : "bg-surface text-muted-foreground"}`}>{grade}</span>}
              </span>
              <span className="mt-0.5 block text-[11px] leading-snug text-muted-foreground">{play.note}</span>
              <span className="mt-1 flex items-center justify-between text-[11px]">
                <span className="truncate font-semibold">{target ? `→ ${lineupName(lineup, target.id)}` : ""}</span>
                <span className="shrink-0 text-muted-foreground">
                  {"●".repeat(play.risk)}
                  {"○".repeat(3 - play.risk)} {play.gain}
                </span>
              </span>
            </button>
          );
        })}
      </div>
      <div>
        <div className="mb-1 px-1 text-[11px] font-semibold text-muted-foreground">Throw to</div>
        <div className="-mx-1 flex gap-1 overflow-x-auto px-1">
          <Chip on={!to} onClick={() => setTo(null)} label="Play's read" />
          {recs.map((p) => (
            <Chip key={p.id} on={to === p.id} onClick={() => setTo(p.id)} label={`${lineupName(lineup, p.id)} ${p.p}`} />
          ))}
        </div>
      </div>
      {late(q) && (
        <div className="border border-border p-2">
          <div className="mb-1 text-[11px] font-semibold text-muted-foreground">Clock</div>
          <div className="flex flex-wrap gap-1">
            <Chip on={!tempo} onClick={() => setTempo(undefined)} label="Normal" />
            <Chip on={tempo === "h"} onClick={() => setTempo("h")} label="Hurry up" />
            <Chip on={tempo === "m"} onClick={() => setTempo("m")} label="Run the clock" />
            {(q.to ?? 0) > 0 && <Chip on={timeout} onClick={() => setTimeoutAfter((v) => !v)} label={`Timeout after (${q.to})`} />}
          </div>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <button type="button" disabled={q.down >= 4} onClick={() => onAnswer(encodeOff({ c: "quick", spike: true }))} className="h-9 bg-surface-2 text-xs font-semibold disabled:opacity-40">
              Spike it (stops the clock)
            </button>
            <button type="button" disabled={q.down >= 4 || lead <= 0} onClick={() => onAnswer(encodeOff({ c: "inside", kneel: true }))} className="h-9 bg-surface-2 text-xs font-semibold disabled:opacity-40">
              Kneel
            </button>
          </div>
        </div>
      )}
      <button type="button" onClick={() => onAnswer(null)} className="h-10 w-full border border-border text-sm font-semibold">
        Coordinator's pick
      </button>
    </div>
  );
}

let lastFormation: Formation | null = null;

function DefensePanel({ q, save, lineup, plays, names, onAnswer }: { q: Question; save: RebuildSave; lineup: Lineup; plays: PlayLog[]; names: (id: string) => string; onAnswer: (a: Answer | null) => void }) {
  const tip = defTip(q, lineup);
  const [cov, setCov] = useState<Coverage>(tip.cov);
  const [pres, setPres] = useState<Pressure>(tip.pres);
  const [dbl, setDbl] = useState(false);
  const tend = tendencies(plays, q.off, true);
  // Their most-targeted receiver today, else their best.
  const counts = new Map<string, number>();
  for (const p of plays) if (p.o === q.off && p.w && (p.k === "pass" || p.k === "inc" || p.k === "int")) counts.set(p.w, (counts.get(p.w) ?? 0) + 1);
  const top = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? lineup.WR[0]?.id;
  return (
    <div className="space-y-2">
      <div className="bg-surface-2 px-3 py-2 text-xs text-muted-foreground">
        {tend.n >= 4
          ? `Today they've run ${Math.round((tend.runEarly ?? 0.5) * 100)}% on early downs${tend.passThird != null ? ` and thrown ${Math.round(tend.passThird * 100)}% on 3rd down` : ""}.`
          : "Not enough plays yet to read their tendencies."}
      </div>
      <button type="button" onClick={() => onAnswer(encodeDef({ cov: tip.cov, pres: tip.pres }))} className="flex w-full items-center gap-3 border border-primary/50 bg-primary/10 p-3 text-left">
        <span className="bg-primary px-2 py-1 text-[11px] font-bold text-primary-foreground">DC</span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold">
            {COV_LABEL[tip.cov]} · {PRES_LABEL[tip.pres]}
          </span>
          <span className="block text-xs text-muted-foreground">{tip.why}</span>
        </span>
      </button>
      <div>
        <div className="mb-1 px-1 text-[11px] font-semibold text-muted-foreground">Coverage</div>
        <div className="grid grid-cols-3 gap-1">
          {(["man", "zone", "deep"] as const).map((c) => (
            <Chip key={c} on={cov === c} onClick={() => setCov(c)} label={COV_LABEL[c]} wide />
          ))}
        </div>
      </div>
      <div>
        <div className="mb-1 px-1 text-[11px] font-semibold text-muted-foreground">Pressure</div>
        <div className="grid grid-cols-4 gap-1">
          {(["four", "blitz", "spy", "box"] as const).map((x) => (
            <Chip key={x} on={pres === x} onClick={() => setPres(x)} label={x === "four" ? "4-man" : x === "box" ? "Box" : PRES_LABEL[x]} wide />
          ))}
        </div>
      </div>
      <p className="px-1 text-[11px] text-muted-foreground">
        {DEF_HINT[cov]} {pres !== "four" ? DEF_HINT[pres] : ""}
      </p>
      {top && <Chip on={dbl} onClick={() => setDbl((v) => !v)} label={`Double-team ${names(top)}`} wide />}
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={() => onAnswer(null)} className="h-11 border border-border text-sm font-semibold">
          Coordinator's pick
        </button>
        <button type="button" onClick={() => onAnswer(encodeDef({ cov, pres, dbl: dbl ? top : undefined }))} className="h-11 bg-primary text-sm font-semibold text-primary-foreground">
          Call it
        </button>
      </div>
      <p className="px-1 text-[11px] text-muted-foreground">Your call holds for the rest of the drive; you'll get the call again on 3rd down.</p>
    </div>
  );
}

/** The defensive coordinator's suggestion for this snap. */
function defTip(q: Question, offense: Lineup): { cov: Coverage; pres: Pressure; why: string } {
  const mobile = (offense.QB.a.spd ?? 0) >= 85;
  if (q.togo <= 2) return { cov: "zone", pres: "box", why: "Short yardage: load the box and stop the run." };
  if (q.down === 3 && q.togo >= 8) return { cov: "deep", pres: "four", why: "3rd and long: keep it in front, make the tackle short of the sticks." };
  if ((q.half ?? 999) <= 120 && q.score[q.side] > q.score[q.off]) return { cov: "deep", pres: "four", why: "Protecting a lead late: no big plays." };
  if (mobile) return { cov: "man", pres: "spy", why: `Mobile quarterback: keep a man on ${offense.QB.n.split(" ").slice(-1)[0]}.` };
  if (q.down === 3) return { cov: "man", pres: "blitz", why: "Medium 3rd down: bring pressure, make him throw early." };
  return { cov: "zone", pres: "four", why: "Balanced call for an early down." };
}

function FourthPanel({ q, save, side, lineup, onAnswer }: { q: Question; save: RebuildSave; side: 0 | 1; lineup: Lineup; onAnswer: (a: Answer | null) => void }) {
  void save;
  void side;
  const fg = 100 - q.yl + 17;
  const k = lineup.K;
  const range = 54 + ((k?.a.kpw ?? 80) - 80) * 0.3;
  return (
    <div className="space-y-2">
      <div className="bg-surface-2 px-3 py-2 text-sm">
        <span className="font-semibold">4th & {q.togo}</span> on the {spot(q.yl)}.{" "}
        <span className="text-muted-foreground">
          A field goal would be {fg} yards{fg > range ? " (out of his range)" : fg > range - 6 ? " (long for him)" : ""}.
        </span>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {(["go", "fg", "punt"] as const).map((x) => (
          <button key={x} type="button" onClick={() => onAnswer(x)} className="h-12 bg-surface-2 text-sm font-semibold active:bg-primary active:text-primary-foreground">
            {FOURTH_LABEL[x]}
          </button>
        ))}
      </div>
      <button type="button" onClick={() => onAnswer(null)} className="h-10 w-full border border-border text-sm font-semibold">
        Coach's call
      </button>
    </div>
  );
}

/** After the game: how your calls did. */
function CallReport({ save, plays, side }: { save: RebuildSave; plays: PlayLog[]; side: 0 | 1 }) {
  void save;
  const mine = plays.filter((p) => p.o === side && p.pid && ["run", "pass", "inc", "sack", "int", "fum", "scr"].includes(p.k));
  if (mine.length < 3) return null;
  const yds = mine.reduce((t, p) => t + (p.k === "int" ? 0 : p.y), 0);
  const ypp = yds / mine.length;
  const good = mine.filter((p) => p.y >= (p.dn === 1 ? 4 : p.dn === 2 ? Math.ceil(p.tg / 2) : p.tg) || p.td).length;
  const pct = good / mine.length;
  const grade = pct >= 0.6 ? "A" : pct >= 0.52 ? "B+" : pct >= 0.45 ? "B" : pct >= 0.38 ? "C+" : pct >= 0.3 ? "C" : "D";
  const best = [...mine].sort((a, b) => b.y - a.y)[0];
  return (
    <div className="mt-3 bg-surface-2 p-3 text-left text-sm">
      <div className="flex items-center justify-between">
        <span className="font-semibold">Your play calling</span>
        <span className="font-display text-2xl">{grade}</span>
      </div>
      <div className="text-xs text-muted-foreground">
        {mine.length} calls · {ypp.toFixed(1)} yards a call · {Math.round(pct * 100)}% stayed on schedule
        {best ? ` · best: ${playById(best.pid)?.name ?? "a call"} for ${best.y} yards` : ""}
      </div>
    </div>
  );
}

function Chip({ on, onClick, label, wide }: { on: boolean; onClick: () => void; label: string; wide?: boolean }) {
  return (
    <button type="button" onClick={onClick} className={`h-8 ${wide ? "w-full" : "shrink-0"} truncate border border-border px-3 text-xs font-semibold ${on ? "bg-foreground text-background" : "bg-surface-2 text-muted-foreground"}`}>
      {label}
    </button>
  );
}

const lineupName = (l: Lineup, id: string) => {
  const p = [l.QB, ...l.WR, ...l.TE, ...l.RB].find((x) => x?.id === id);
  if (!p) return "";
  const parts = p.n.split(" ").filter((x) => !/^(jr\.?|sr\.?|ii|iii|iv|v)$/i.test(x));
  return parts.length > 1 ? parts.slice(1).join(" ") : p.n;
};

function Overlay({ title, onClose, children, team }: { title?: string; onClose: () => void; children: ReactNode; team?: Team | undefined }) {
  return (
    <div className="rebuild fixed inset-0 z-50 overflow-y-auto bg-background" style={teamVars(team)}>
      <div className="sticky top-0 z-10 flex items-center justify-between border-b border-border bg-background/95 px-3 pb-2 pt-[calc(0.5rem+var(--safe-top,0px))] backdrop-blur">
        <span className="truncate font-display text-lg leading-none">{title}</span>
        <button type="button" onClick={onClose} aria-label="Close" className="flex h-9 w-9 items-center justify-center bg-surface">
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="mx-auto max-w-xl px-3 pb-[calc(2rem+var(--safe-bottom,0px))] pt-3">{children}</div>
    </div>
  );
}

// ---------------------------------------------------------------- watching

export function WatchGame({ save, id, onClose }: { save: RebuildSave; id: string; onClose: () => void }) {
  const g = save.schedule.find((x) => x.id === id);
  const plays = useMemo(() => save.plays[id] ?? [], [save.plays, id]);
  const edge = useMemo(() => (g ? pregameEdge(save, g) : 0), [save, g]);
  const wp = useMemo(() => wpSeries(plays, edge), [plays, edge]);
  const dr = useMemo(() => drives(plays), [plays]);
  const [i, setI] = useState(0);
  const [speed, setSpeed] = useState<(typeof SPEEDS)[number]["k"]>("fast");
  const [playing, setPlaying] = useState(true);
  const [view, setView] = useState<"plays" | "drives">("plays");

  useEffect(() => {
    if (!playing || i >= plays.length - 1) return;
    const ms = SPEEDS.find((s) => s.k === speed)?.ms ?? 700;
    const h = setTimeout(() => setI((x) => Math.min(plays.length - 1, x + 1)), ms);
    return () => clearTimeout(h);
  }, [i, playing, speed, plays.length]);

  const names = useMemo(() => playerNames(save), [save]);
  if (!g || !plays.length) return null;
  const mySide: 0 | 1 = g.a === save.team ? 1 : 0;
  const p = plays[i] as PlayLog;
  let score: [number, number] = [0, 0];
  for (let k = 0; k <= i; k++) {
    const x = plays[k] as PlayLog;
    if (x.s) score = [x.s[0], x.s[1]];
  }
  const shown = plays.slice(0, i + 1).reverse().slice(0, 12);
  const banner = bannerFor(p);
  const marks = scoringSummary(plays).map((x) => ({ i: x.i, mine: x.side === mySide }));
  const half = halftimeAt(plays);
  const over = i >= plays.length - 1;
  const ms = SPEEDS.find((x) => x.k === speed)?.ms ?? 700;
  return (
    <Overlay onClose={onClose} title={`Watch · ${g.po ? ROUND_NAME[g.po] : weekLabel(g.week)}`} team={save.teams[save.team]}>
      <Scoreboard save={save} g={g} score={score} q={p.q} t={p.t} ball={p.o} final={over} sub={over ? undefined : p.dn > 0 ? `${ord(p.dn)} & ${p.tg} · ball on the ${spot(p.yl)}` : undefined} />
      <div className="-mx-3">
        <BannerStrip b={banner} team={banner ? save.teams[banner.side === 0 ? g.h : g.a] : undefined} playKey={i} />
      </div>
      <FieldPlay play={p} offTeam={save.teams[p.o === 0 ? g.h : g.a]} defTeam={save.teams[p.o === 0 ? g.a : g.h]} name={names} ms={Math.round(ms * 0.85)} />
      <div className="mt-1 min-h-8 text-center text-xs leading-snug text-muted-foreground">{p.txt}</div>
      <div className="mt-2 flex items-center gap-2">
        <button type="button" onClick={() => (over ? (setI(0), setPlaying(true)) : setPlaying((x) => !x))} aria-label={over ? "Watch again" : playing ? "Pause" : "Play"} className="flex h-11 w-11 shrink-0 items-center justify-center bg-foreground text-background">
          {playing && !over ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
        </button>
        <div className="flex flex-1 gap-px border border-border bg-border">
          {SPEEDS.map((s) => (
            <button key={s.k} type="button" aria-pressed={speed === s.k} onClick={() => setSpeed(s.k)} className={`h-10 flex-1 text-sm font-semibold ${speed === s.k ? "bg-foreground text-background" : "bg-background text-muted-foreground"}`}>
              {s.label}
            </button>
          ))}
        </div>
        <button type="button" onClick={() => setI(plays.length - 1)} aria-label="Skip to the end" className="flex h-11 w-11 shrink-0 items-center justify-center border border-border">
          <FastForward className="h-4 w-4" />
        </button>
      </div>
      {/* The whole game as one bar: drag anywhere, or jump to halftime. */}
      <div className="relative mt-2">
        <input type="range" min={0} max={plays.length - 1} value={i} onChange={(e) => setI(Number(e.target.value))} className="w-full accent-[var(--tm-ink)]" aria-label="Position in the game" />
        {half > 0 && (
          <button type="button" onClick={() => setI(half)} className="absolute -bottom-3 text-[10px] font-semibold text-muted-foreground" style={{ left: `${(half / Math.max(1, plays.length - 1)) * 100}%`, transform: "translateX(-50%)" }}>
            Half
          </button>
        )}
      </div>
      {half > 0 && i === half && (
        <div className="rb-edge mt-4 bg-surface px-3 py-2">
          <div className="font-display text-xl leading-none">Halftime</div>
          <HalfRead plays={plays} upto={half} mySide={mySide} />
        </div>
      )}
      <WinChart className="mt-5" wp={wp} upto={i} mySide={mySide} marks={marks} />
      {over && save.box[id] ? (
        <Section title="Final stats">
          <TeamStats box={save.box[id] as NonNullable<RebuildSave["box"][string]>} homeAb={save.teams[g.h]?.ab ?? ""} awayAb={save.teams[g.a]?.ab ?? ""} />
        </Section>
      ) : (
        <StatsSoFar plays={plays} upto={i} homeAb={save.teams[g.h]?.ab ?? ""} awayAb={save.teams[g.a]?.ab ?? ""} title="The game so far" />
      )}
      <ScoringSummary save={save} g={g} plays={plays} upto={i} onJump={setI} />
      <Segmented
        className="mt-5"
        value={view}
        onChange={setView}
        options={[
          { v: "plays", label: "Plays" },
          { v: "drives", label: "Drives" },
        ]}
      />
      <div className="mt-2">
        {view === "plays" ? (
          <PlayList save={save} g={g} plays={shown} />
        ) : (
          <div className="rb-list">
            {dr
              .filter((d) => d.from <= i)
              .map((d, k) => {
                const t = save.teams[d.o === 0 ? g.h : g.a];
                return (
                  <button key={k} type="button" onClick={() => setI(Math.min(plays.length - 1, d.to))} className="flex w-full items-center gap-2 py-2 text-left text-sm active:bg-surface-2/60">
                    <TeamMark team={t} size={22} />
                    <span className="w-8 text-xs text-muted-foreground">{qText(d.q)}</span>
                    <span className="flex-1 truncate">
                      {d.plays} plays, {d.yards} yds
                    </span>
                    <span className={`text-xs font-semibold ${d.result === "Touchdown" || d.result === "Field goal" ? "text-primary" : "text-muted-foreground"}`}>{d.result}</span>
                  </button>
                );
              })}
          </div>
        )}
      </div>
    </Overlay>
  );
}
