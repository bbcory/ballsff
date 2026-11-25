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
import { FieldPlay } from "./field-play";
import type { ScheduledGame, Team } from "@/lib/rebuild/types";
import { Segmented, TeamMark } from "./kit";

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
    <div className={`relative h-12 overflow-hidden rounded-xl border border-border bg-success/25 ${className}`}>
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

export function WinChart({ wp, upto, mySide, className = "" }: { wp: number[]; upto: number; mySide: 0 | 1; className?: string }) {
  const n = Math.max(1, wp.length - 1);
  const pts = wp
    .slice(0, upto + 1)
    .map((p, i) => `${(i / n) * 100},${(mySide === 0 ? 1 - p : p) * 100}`)
    .join(" ");
  const now = wp[Math.min(upto, wp.length - 1)] ?? 0.5;
  const mine = mySide === 0 ? now : 1 - now;
  return (
    <div className={className}>
      <div className="mb-1 flex items-center justify-between text-xs">
        <span className="font-semibold">Your chance to win</span>
        <span className="font-display text-base tabular-nums">{Math.round(mine * 100)}%</span>
      </div>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="h-16 w-full rounded-lg bg-surface-2">
        <line x1="0" y1="50" x2="100" y2="50" className="stroke-border" strokeWidth="0.6" vectorEffect="non-scaling-stroke" />
        <polyline points={pts} fill="none" className="stroke-primary" strokeWidth="2" vectorEffect="non-scaling-stroke" />
      </svg>
    </div>
  );
}

function Scoreboard({ save, g, score, q, t, sub }: { save: RebuildSave; g: ScheduledGame; score: [number, number]; q: number; t: number; sub?: string | undefined }) {
  const home = save.teams[g.h];
  const away = save.teams[g.a];
  return (
    <div className="rounded-2xl border border-border bg-surface p-3">
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
        <div className="flex items-center gap-2">
          <TeamMark team={away} size={36} />
          <span className="font-display text-3xl tabular-nums">{score[1]}</span>
        </div>
        <div className="text-center text-xs font-semibold text-muted-foreground">
          {qText(q)} {clockText(Math.max(0, t))}
        </div>
        <div className="flex items-center justify-end gap-2">
          <span className="font-display text-3xl tabular-nums">{score[0]}</span>
          <TeamMark team={home} size={36} />
        </div>
      </div>
      {sub && <div className="mt-1 text-center text-xs text-muted-foreground">{sub}</div>}
    </div>
  );
}

function PlayList({ save, g, plays }: { save: RebuildSave; g: ScheduledGame; plays: PlayLog[] }) {
  return (
    <div className="space-y-1">
      {plays.map((p, i) => {
        const t = save.teams[p.o === 0 ? g.h : g.a];
        return (
          <div key={i} className={`flex items-start gap-2 rounded-lg px-2 py-1.5 text-sm ${p.td || p.k === "fg" ? "bg-primary/10 font-semibold" : p.k === "int" || p.k === "fum" ? "bg-destructive/10" : "bg-surface-2"}`}>
            <span className="mt-0.5 w-9 shrink-0 text-[11px] font-semibold" style={{ color: t?.c }}>
              {t?.ab}
            </span>
            <span className="min-w-0 flex-1">
              {p.dn > 0 && ["run", "pass", "inc", "sack", "int", "fum", "scr", "pen", "kneel"].includes(p.k) && (
                <span className="block text-[11px] text-muted-foreground">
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
  return (
    <Overlay onClose={() => void leave()} title={`${g.po ? ROUND_NAME[g.po] : weekLabel(g.week)} · ${sess.mode === "full" ? "Full game" : "Key moments"}`}>
      <Scoreboard save={save} g={g} score={game.score} q={game.q} t={Math.round(game.clock)} sub={w ? `${ord(w.down)} & ${w.togo} · ball on the ${spot(w.yl)}${w.to != null ? ` · ${w.to} timeout${w.to === 1 ? "" : "s"} left` : ""}` : undefined} />
      <FieldPlay className="mt-2" play={last} offTeam={lastOff} defTeam={lastDef} name={names} />
      {last && <div className="mt-1 text-center text-xs text-muted-foreground">{last.txt}</div>}

      {done ? (
        <div className="mt-3 rounded-2xl border border-primary/40 bg-primary/5 p-4 text-center">
          <div className="font-display text-2xl">{myScore > theirs ? "You win" : myScore < theirs ? "You lose" : "A tie"}</div>
          <div className="mt-1 text-sm text-muted-foreground">
            Final {myScore}-{theirs}
          </div>
          <CallReport save={save} plays={plays} side={mySide} />
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button type="button" onClick={() => openBox(g.id)} className="h-11 rounded-xl border border-border bg-surface-2 text-sm font-semibold">
              Box score
            </button>
            <button type="button" onClick={onClose} className="h-11 rounded-xl bg-primary text-sm font-semibold text-primary-foreground">
              Done
            </button>
          </div>
        </div>
      ) : w ? (
        <div className="mt-3">
          {w.kind === "fourth" && <FourthPanel q={w} save={save} side={mySide} lineup={game.L[mySide]} onAnswer={answer} />}
          {w.kind === "off" && <OffensePanel q={w} save={save} lineup={game.L[mySide]} plays={plays} onAnswer={answer} />}
          {w.kind === "def" && <DefensePanel q={w} save={save} lineup={game.L[mySide === 0 ? 1 : 0]} plays={plays} names={names} onAnswer={answer} />}
        </div>
      ) : null}

      <WinChart className="mt-3" wp={wp} upto={wp.length - 1} mySide={mySide} />
      <div className="mt-3">
        <div className="mb-1 text-xs font-semibold uppercase text-muted-foreground">Latest plays</div>
        <PlayList save={save} g={g} plays={recent} />
      </div>
    </Overlay>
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
        <div className="rounded-xl bg-surface-2 px-3 py-2 text-sm">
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
      <button type="button" onClick={() => call(tip.play, tip.f)} className="flex w-full items-center gap-3 rounded-xl border border-primary/50 bg-primary/10 p-3 text-left">
        <span className="rounded-lg bg-primary px-2 py-1 text-[11px] font-bold text-primary-foreground">OC</span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold">
            {FORMATIONS.find((x) => x.f === tip.f)?.name} · {tip.play.name}
          </span>
          <span className="block text-xs text-muted-foreground">{tip.why}</span>
        </span>
      </button>
      <div className="-mx-1 flex gap-1 overflow-x-auto px-1">
        {FORMATIONS.map((x) => (
          <button key={x.f} type="button" onClick={() => setF(x.f)} className={`h-8 shrink-0 rounded-full px-3 text-xs font-semibold ${f === x.f ? "bg-primary text-primary-foreground" : "bg-surface-2 text-muted-foreground"}`}>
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
            <button key={play.id} type="button" onClick={() => call(play, f)} className="rounded-xl bg-surface-2 p-2.5 text-left active:bg-primary/20">
              <span className="flex items-center justify-between gap-1">
                <span className="text-sm font-semibold">{play.name}</span>
                {grade != null && <span className={`rounded-md px-1.5 text-[11px] font-semibold tabular-nums ${grade >= 82 ? "bg-primary/20 text-primary" : grade < 68 ? "bg-destructive/15 text-destructive" : "bg-surface text-muted-foreground"}`}>{grade}</span>}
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
        <div className="mb-1 px-1 text-[11px] font-semibold uppercase text-muted-foreground">Throw to</div>
        <div className="-mx-1 flex gap-1 overflow-x-auto px-1">
          <Chip on={!to} onClick={() => setTo(null)} label="Play's read" />
          {recs.map((p) => (
            <Chip key={p.id} on={to === p.id} onClick={() => setTo(p.id)} label={`${lineupName(lineup, p.id)} ${p.p}`} />
          ))}
        </div>
      </div>
      {late(q) && (
        <div className="rounded-xl border border-border p-2">
          <div className="mb-1 text-[11px] font-semibold uppercase text-muted-foreground">Clock</div>
          <div className="flex flex-wrap gap-1">
            <Chip on={!tempo} onClick={() => setTempo(undefined)} label="Normal" />
            <Chip on={tempo === "h"} onClick={() => setTempo("h")} label="Hurry up" />
            <Chip on={tempo === "m"} onClick={() => setTempo("m")} label="Run the clock" />
            {(q.to ?? 0) > 0 && <Chip on={timeout} onClick={() => setTimeoutAfter((v) => !v)} label={`Timeout after (${q.to})`} />}
          </div>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <button type="button" disabled={q.down >= 4} onClick={() => onAnswer(encodeOff({ c: "quick", spike: true }))} className="h-9 rounded-lg bg-surface-2 text-xs font-semibold disabled:opacity-40">
              Spike it (stops the clock)
            </button>
            <button type="button" disabled={q.down >= 4 || lead <= 0} onClick={() => onAnswer(encodeOff({ c: "inside", kneel: true }))} className="h-9 rounded-lg bg-surface-2 text-xs font-semibold disabled:opacity-40">
              Kneel
            </button>
          </div>
        </div>
      )}
      <button type="button" onClick={() => onAnswer(null)} className="h-10 w-full rounded-xl border border-border text-sm font-semibold">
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
      <div className="rounded-xl bg-surface-2 px-3 py-2 text-xs text-muted-foreground">
        {tend.n >= 4
          ? `Today they've run ${Math.round((tend.runEarly ?? 0.5) * 100)}% on early downs${tend.passThird != null ? ` and thrown ${Math.round(tend.passThird * 100)}% on 3rd down` : ""}.`
          : "Not enough plays yet to read their tendencies."}
      </div>
      <button type="button" onClick={() => onAnswer(encodeDef({ cov: tip.cov, pres: tip.pres }))} className="flex w-full items-center gap-3 rounded-xl border border-primary/50 bg-primary/10 p-3 text-left">
        <span className="rounded-lg bg-primary px-2 py-1 text-[11px] font-bold text-primary-foreground">DC</span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold">
            {COV_LABEL[tip.cov]} · {PRES_LABEL[tip.pres]}
          </span>
          <span className="block text-xs text-muted-foreground">{tip.why}</span>
        </span>
      </button>
      <div>
        <div className="mb-1 px-1 text-[11px] font-semibold uppercase text-muted-foreground">Coverage</div>
        <div className="grid grid-cols-3 gap-1">
          {(["man", "zone", "deep"] as const).map((c) => (
            <Chip key={c} on={cov === c} onClick={() => setCov(c)} label={COV_LABEL[c]} wide />
          ))}
        </div>
      </div>
      <div>
        <div className="mb-1 px-1 text-[11px] font-semibold uppercase text-muted-foreground">Pressure</div>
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
        <button type="button" onClick={() => onAnswer(null)} className="h-11 rounded-xl border border-border text-sm font-semibold">
          Coordinator's pick
        </button>
        <button type="button" onClick={() => onAnswer(encodeDef({ cov, pres, dbl: dbl ? top : undefined }))} className="h-11 rounded-xl bg-primary text-sm font-semibold text-primary-foreground">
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
      <div className="rounded-xl bg-surface-2 px-3 py-2 text-sm">
        <span className="font-semibold">4th & {q.togo}</span> on the {spot(q.yl)}.{" "}
        <span className="text-muted-foreground">
          A field goal would be {fg} yards{fg > range ? " (out of his range)" : fg > range - 6 ? " (long for him)" : ""}.
        </span>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {(["go", "fg", "punt"] as const).map((x) => (
          <button key={x} type="button" onClick={() => onAnswer(x)} className="h-12 rounded-xl bg-surface-2 text-sm font-semibold active:bg-primary active:text-primary-foreground">
            {FOURTH_LABEL[x]}
          </button>
        ))}
      </div>
      <button type="button" onClick={() => onAnswer(null)} className="h-10 w-full rounded-xl border border-border text-sm font-semibold">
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
    <div className="mt-3 rounded-xl bg-surface-2 p-3 text-left text-sm">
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
    <button type="button" onClick={onClick} className={`h-8 ${wide ? "w-full" : "shrink-0"} truncate rounded-full px-3 text-xs font-semibold ${on ? "bg-primary text-primary-foreground" : "bg-surface-2 text-muted-foreground"}`}>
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

function Overlay({ title, onClose, children }: { title?: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-background">
      <div className="sticky top-0 z-10 flex items-center justify-between border-b border-border bg-background/95 px-3 pb-2 pt-[calc(0.5rem+var(--safe-top,0px))] backdrop-blur">
        <span className="truncate text-sm font-semibold">{title}</span>
        <button type="button" onClick={onClose} aria-label="Close" className="rounded-full bg-surface-2 p-1.5">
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
  return (
    <Overlay onClose={onClose} title={`Watch · ${g.po ? ROUND_NAME[g.po] : weekLabel(g.week)}`}>
      <Scoreboard save={save} g={g} score={score} q={p.q} t={p.t} sub={p.dn > 0 ? `${ord(p.dn)} & ${p.tg} · ball on the ${spot(p.yl)}` : undefined} />
      <FieldPlay className="mt-2" play={p} offTeam={save.teams[p.o === 0 ? g.h : g.a]} defTeam={save.teams[p.o === 0 ? g.a : g.h]} name={names} ms={Math.round((SPEEDS.find((x) => x.k === speed)?.ms ?? 700) * 0.85)} />
      <div className="mt-1 text-center text-xs text-muted-foreground">{p.txt}</div>
      <WinChart className="mt-2" wp={wp} upto={i} mySide={mySide} />
      <div className="mt-2 flex items-center gap-2">
        <button type="button" onClick={() => setPlaying((x) => !x)} aria-label={playing ? "Pause" : "Play"} className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-primary-foreground">
          {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
        </button>
        <div className="flex flex-1 gap-1 rounded-xl border border-border bg-surface p-1">
          {SPEEDS.map((s) => (
            <button key={s.k} type="button" onClick={() => setSpeed(s.k)} className={`h-8 flex-1 rounded-lg text-sm font-semibold ${speed === s.k ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>
              {s.label}
            </button>
          ))}
        </div>
        <button type="button" onClick={() => setI(plays.length - 1)} aria-label="Skip to the end" className="flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-surface-2">
          <FastForward className="h-4 w-4" />
        </button>
      </div>
      <input type="range" min={0} max={plays.length - 1} value={i} onChange={(e) => setI(Number(e.target.value))} className="mt-2 w-full accent-primary" aria-label="Game position" />
      <Segmented
        className="mt-2"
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
          <div className="space-y-1">
            {dr
              .filter((d) => d.from <= i)
              .map((d, k) => {
                const t = save.teams[d.o === 0 ? g.h : g.a];
                return (
                  <button key={k} type="button" onClick={() => setI(Math.min(plays.length - 1, d.to))} className="flex w-full items-center gap-2 rounded-lg bg-surface-2 px-2 py-1.5 text-left text-sm">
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
