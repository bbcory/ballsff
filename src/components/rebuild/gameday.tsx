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
  DEF_CALL_LABEL,
  DEF_CALL_NOTE,
  drives,
  finishCall,
  FOURTH_LABEL,
  OFF_CALL_LABEL,
  OFF_CALL_NOTE,
  pregameEdge,
  SPEEDS,
  startCall,
  wpSeries,
  type CallMode,
  type CallSession,
} from "@/lib/rebuild/live";
import { ROUND_NAME, weekLabel, type RebuildSave } from "@/lib/rebuild/season";
import { DEF_AREAS, OFF_AREAS } from "@/lib/rebuild/schemes";
import type { Answer, DefCall, OffCall, PlayLog } from "@/lib/rebuild/sim";
import type { ScheduledGame, Team } from "@/lib/rebuild/types";
import { Segmented, TeamMark } from "./kit";

type Update = (fn: (s: RebuildSave) => void) => void;

const OFF_CALLS: OffCall[] = ["inside", "outside", "quick", "medium", "deep", "pa", "screen", "qbrun"];
const DEF_CALLS: DefCall[] = ["base", "blitz", "deep", "run", "spy"];
/** Which playbook area backs each offensive call (schemes.ts O order). */
const CALL_AREA: Record<OffCall, number> = { inside: 0, outside: 1, quick: 2, medium: 3, deep: 4, pa: 5, screen: 6, qbrun: 7 };
const DEF_AREA: Record<DefCall, number[]> = { base: [0, 4], blitz: [2], deep: [4], run: [0], spy: [3] };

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
              {p.dn > 0 && (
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
  const staff = save.staff[save.team];
  const plays = game.plays;
  const recent = plays.slice(-5).reverse();
  const edge = pregameEdge(save, g);
  const wp = wpSeries(plays.length ? plays : [{ q: 1, t: 900, o: 0, dn: 1, tg: 10, yl: 25, k: "ko", y: 0, txt: "" }], edge);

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
  return (
    <Overlay onClose={() => void leave()} title={`${g.po ? ROUND_NAME[g.po] : weekLabel(g.week)} · ${sess.mode === "full" ? "Full game" : "Key moments"}`}>
      <Scoreboard save={save} g={g} score={game.score} q={game.q} t={Math.round(game.clock)} sub={w ? `${ord(w.down)} & ${w.togo} · ball on the ${spot(w.yl)}` : undefined} />
      <FieldBar className="mt-2" home={save.teams[g.h]} away={save.teams[g.a]} yl={Math.round(game.yl)} off={game.off} togo={w ? w.togo : game.togo} />
      <WinChart className="mt-2" wp={wp} upto={wp.length - 1} mySide={mySide} />

      {done ? (
        <div className="mt-3 rounded-2xl border border-primary/40 bg-primary/5 p-4 text-center">
          <div className="font-display text-2xl">{myScore > theirs ? "You win" : myScore < theirs ? "You lose" : "A tie"}</div>
          <div className="mt-1 text-sm text-muted-foreground">
            Final {myScore}-{theirs}
          </div>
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
        <div className="mt-3 rounded-2xl border border-border bg-surface p-3">
          <div className="mb-2 text-sm font-semibold">
            {w.kind === "fourth" ? "Fourth down: your call" : w.kind === "off" ? "Call the play" : "Call the defense"}
            {w.kind === "def" && <span className="font-normal text-muted-foreground"> · holds for the drive until you change it</span>}
          </div>
          {w.kind === "fourth" && (
            <div className="grid grid-cols-3 gap-2">
              {(["go", "fg", "punt"] as const).map((k) => (
                <button key={k} type="button" onClick={() => answer(k)} className="h-12 rounded-xl bg-surface-2 text-sm font-semibold active:bg-primary active:text-primary-foreground">
                  {FOURTH_LABEL[k]}
                </button>
              ))}
            </div>
          )}
          {w.kind === "off" && (
            <div className="grid grid-cols-2 gap-2">
              {OFF_CALLS.map((k) => (
                <CallButton key={k} label={OFF_CALL_LABEL[k]} note={OFF_CALL_NOTE[k]} grade={staff?.book.off[CALL_AREA[k]]} area={OFF_AREAS[CALL_AREA[k]]} onClick={() => answer(k)} />
              ))}
            </div>
          )}
          {w.kind === "def" && (
            <div className="grid grid-cols-2 gap-2">
              {DEF_CALLS.map((k) => (
                <CallButton key={k} label={DEF_CALL_LABEL[k]} note={DEF_CALL_NOTE[k]} grade={avgOf(staff?.book.def, DEF_AREA[k])} area={DEF_AREA[k].map((i) => DEF_AREAS[i]).join(" / ")} onClick={() => answer(k)} />
              ))}
            </div>
          )}
          <button type="button" onClick={() => answer(null)} className="mt-2 h-11 w-full rounded-xl border border-border text-sm font-semibold">
            Coordinator's pick
          </button>
        </div>
      ) : null}

      <div className="mt-3">
        <div className="mb-1 text-xs font-semibold uppercase text-muted-foreground">Latest plays</div>
        <PlayList save={save} g={g} plays={recent} />
      </div>
    </Overlay>
  );
}

const avgOf = (b: number[] | undefined, idx: number[]) => (b ? Math.round(idx.reduce((s, i) => s + (b[i] ?? 75), 0) / idx.length) : undefined);

function CallButton({ label, note, grade, area, onClick }: { label: string; note: string; grade?: number | undefined; area?: string | undefined; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="rounded-xl bg-surface-2 p-2.5 text-left active:bg-primary/20">
      <span className="flex items-center justify-between gap-1">
        <span className="text-sm font-semibold">{label}</span>
        {grade != null && (
          <span title={`Playbook: ${area}`} className={`rounded-md px-1.5 text-[11px] font-semibold tabular-nums ${grade >= 82 ? "bg-primary/20 text-primary" : grade < 68 ? "bg-destructive/15 text-destructive" : "bg-surface text-muted-foreground"}`}>
            {grade}
          </span>
        )}
      </span>
      <span className="mt-0.5 block text-[11px] leading-snug text-muted-foreground">{note}</span>
    </button>
  );
}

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
      <FieldBar className="mt-2" home={save.teams[g.h]} away={save.teams[g.a]} yl={p.yl} off={p.o} />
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
