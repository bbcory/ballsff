/**
 * Mock draft room. Same pieces as the real draft room (header, clock ring,
 * Board/Players/Team tabs with swipe, player cards, confirm card, queue drawer),
 * driven by a device-saved session (lib/mock-session.ts + mock-store.ts), so
 * leaving the app or swiping back never loses the mock: it reopens where it was.
 */
import { buzzOff } from "@/lib/switches";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Link, useNavigate } from "@tanstack/react-router";
import { ChevronLeft, ListOrdered, MoreHorizontal, RotateCcw, Trash2, Trophy, Zap } from "lucide-react";
import { toast } from "sonner";
import type { TouchEvent as ReactTouchEvent } from "react";
import { isTabSwipe, touchBlocked, type SwipeStart } from "@/lib/tab-swipe";

import { askConfirm } from "@/components/confirm-host";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { TeamLogo } from "@/components/league/identity";
import type { DraftBoardPlayer } from "@/lib/draft-board.server";
import type { DraftRoomTeam } from "@/lib/draft-room.functions";
import { STRATEGY_LABELS, bestLineup, gradeDraft } from "@/lib/dynasty-mock";
import {
  availableBoard,
  chooseFor,
  clockDeadline,
  isComplete,
  isMyTurn,
  lineupSlots,
  makePick,
  mockGrades,
  MOCK_SPEED_MS,
  onClock,
  pickRows,
  resumeClock,
  rosterOf,
  runUntilMine,
  toggleQueue,
  totalPicks,
  type MockSession,
} from "@/lib/mock-session";
import { deleteMock, getMock, saveMock } from "@/lib/mock-store";
import { ClockRing } from "./clock-ring";
import { DraftGrid } from "./grid";
import { PlayerList } from "./player-list";
import { QueueList } from "./queue-panel";
import { TeamTab } from "./team-tab";
import { InjuryTag, PlayerHead, PosChip, TierChip } from "./shared";

type Tab = "grid" | "players" | "team" | "results";

/**
 * The mock room draws on its own full-screen layer on top of the app, so the
 * page underneath (its scroll position, transitions, bars) can never hide it.
 * Dialogs and drawers (z-50) still open above it.
 */
function Surface({ children }: { children: ReactNode }) {
  const [host, setHost] = useState<HTMLElement | null>(null);
  useEffect(() => setHost(document.body), []);
  const layer = <div className="fixed inset-0 z-[45] flex flex-col bg-background">{children}</div>;
  return host ? createPortal(layer, host) : layer;
}

const nowIso = () => new Date().toISOString();

export function MockRoom({ id }: { id: string }) {
  const navigate = useNavigate();
  const [session, setSession] = useState<MockSession | null | undefined>(undefined);

  // Load once from the device, restarting my clock so nobody is auto-picked for being away.
  useEffect(() => {
    const m = getMock(id);
    setSession(m ? resumeClock(m, nowIso()) : null);
  }, [id]);

  // Every change is saved immediately.
  useEffect(() => {
    if (session) saveMock(session);
  }, [session]);

  // Coming back to the app: fresh clock for my pick.
  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState === "visible") setSession((s) => (s ? resumeClock(s, nowIso()) : s));
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  const setupPath = session?.mode === "dynasty" ? "/dynasty-mock" : "/mock-draft";

  if (session === undefined) {
    return <Surface><div className="flex flex-1 items-center justify-center"><span className="font-display text-sm uppercase tracking-widest text-muted-foreground">Loading mock…</span></div></Surface>;
  }
  if (session === null) {
    return (
      <Surface>
      <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
        <p className="font-display text-2xl uppercase">Mock not found</p>
        <p className="text-sm text-muted-foreground">Mocks are saved on the device you started them on.</p>
        <button type="button" onClick={() => void navigate({ to: "/mock-draft" })} className="h-11 rounded-xl bg-primary px-5 text-sm font-bold text-primary-foreground">Mock drafts</button>
      </div>
      </Surface>
    );
  }
  return <Surface><Room session={session} setSession={setSession as (fn: (s: MockSession) => MockSession) => void} setupPath={setupPath} /></Surface>;
}

function Room({ session, setSession, setupPath }: { session: MockSession; setSession: (fn: (s: MockSession) => MockSession) => void; setupPath: "/dynasty-mock" | "/mock-draft" }) {
  const navigate = useNavigate();
  const done = isComplete(session);
  const clock = onClock(session);
  const myTurn = isMyTurn(session);
  const [tab, setTab] = useState<Tab>(done ? "results" : "players");
  const [confirming, setConfirming] = useState<DraftBoardPlayer | null>(null);
  const [queueOpen, setQueueOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const swipe = useRef<(SwipeStart & { tab: Tab }) | null>(null);
  const panelsRef = useRef<HTMLDivElement | null>(null);
  const wasMyTurn = useRef(false);

  const teams: DraftRoomTeam[] = useMemo(
    () => session.teams.map((t, i) => ({ id: t.id, name: t.name, abbr: null, draftSlot: i + 1, logoUrl: t.logoUrl, ownerUserId: null, isMine: i + 1 === session.mySlot })),
    [session.teams, session.mySlot],
  );
  const myTeamId = session.teams[session.mySlot - 1]!.id;
  const rows = useMemo(() => pickRows(session), [session]);
  const grades = useMemo(() => mockGrades(session), [session]);
  const board = useMemo(() => availableBoard(session), [session]);
  const boardById = useMemo(() => new Map(session.board.map((p) => [p.id, p])), [session.board]);
  const slots = useMemo(() => lineupSlots(session.slots, session.eligibility), [session.slots, session.eligibility]);
  const positions = useMemo(() => {
    if (session.eligibility) {
      // Daily sports: the sport's own positions, in lineup order, that someone on the board plays.
      const seen = new Set(session.board.flatMap((p) => p.position.split("/")));
      return [...new Set(session.slots.flatMap((s) => session.eligibility![s.slot] ?? []))].filter((p) => seen.has(p));
    }
    return [...new Set(["QB", "RB", "WR", "TE", ...session.board.map((p) => p.position)])].filter((p) => session.board.some((b) => b.position === p));
  }, [session.board, session.eligibility, session.slots]);
  const onClockTeam = clock.done ? null : session.teams[clock.slot - 1]!;

  // AI picks (and mine with Auto on). Instant runs straight to my next pick.
  useEffect(() => {
    if (done || (myTurn && !session.auto)) return;
    const t = setTimeout(() => {
      setSession((s) => {
        if (isComplete(s) || (isMyTurn(s) && !s.auto)) return s;
        if (s.speed === "instant") return runUntilMine(s, nowIso());
        const p = chooseFor(s);
        return p ? makePick(s, p.id, true, nowIso()) : s;
      });
    }, MOCK_SPEED_MS[session.speed]);
    return () => clearTimeout(t);
  }, [session.picks.length, myTurn, done, session.auto, session.speed, setSession]);

  // My clock ran out: draft for me (queue first).
  const deadline = clockDeadline(session);
  useEffect(() => {
    if (deadline == null || session.auto) return;
    const ms = Math.max(0, deadline - Date.now());
    const t = setTimeout(() => {
      setSession((s) => {
        if (!isMyTurn(s) || clockDeadline(s) == null || Date.now() < (clockDeadline(s) ?? 0)) return s;
        const p = chooseFor(s);
        if (!p) return s;
        toast(`Time's up: ${p.name} auto-drafted`);
        return makePick(s, p.id, true, nowIso());
      });
      setConfirming(null);
    }, ms + 50);
    return () => clearTimeout(t);
  }, [deadline, session.auto, setSession]);

  // My turn: buzz once.
  useEffect(() => {
    if (myTurn && !wasMyTurn.current) {
      try { if (!buzzOff()) navigator.vibrate?.([120, 60, 120]); } catch { /* no haptics */ }
      setTab((t) => (t === "results" ? t : "players"));
    }
    wasMyTurn.current = myTurn;
  }, [myTurn]);

  useEffect(() => { if (done) setTab("results"); }, [done]);

  const draftPlayer = useCallback((p: DraftBoardPlayer) => {
    setSession((s) => (isMyTurn(s) ? makePick(s, p.id, false, nowIso()) : s));
    setConfirming(null);
    toast.success(`${p.name} drafted`);
  }, [setSession]);

  // Only a deliberate, flat, quick sideways flick changes tabs; scrolling never does.
  const onSwipeStart = (e: ReactTouchEvent<HTMLDivElement>) => {
    if (e.touches.length !== 1) { swipe.current = null; return; }
    const t = e.touches[0]!;
    swipe.current = { x: t.clientX, y: t.clientY, t: Date.now(), blocked: touchBlocked(e.target, panelsRef.current), tab };
  };
  const onSwipeEnd = (e: ReactTouchEvent<HTMLDivElement>) => {
    const start = swipe.current;
    swipe.current = null;
    if (!start) return;
    const t = e.changedTouches[0]!;
    const dir = isTabSwipe(start, { x: t.clientX, y: t.clientY, t: Date.now() }, window.innerWidth);
    if (!dir) return;
    const order: Tab[] = done ? ["grid", "team", "results"] : ["grid", "players", "team"];
    const next = order[order.indexOf(start.tab) + dir];
    if (next) setTab(next);
  };

  const restart = async () => {
    setMenuOpen(false);
    if (!(await askConfirm({ title: "Start this mock over?", description: "Same settings and board, every pick cleared.", confirmLabel: "Start over" }))) return;
    setSession((s) => resumeClock({ ...s, picks: [], queue: s.queue, auto: false, updatedAt: nowIso() }, nowIso()));
    setTab("players");
  };
  const remove = async () => {
    setMenuOpen(false);
    if (!(await askConfirm({ title: "Delete this mock?", description: "It's removed from this device.", confirmLabel: "Delete", destructive: true }))) return;
    deleteMock(session.id);
    void navigate({ to: setupPath, replace: true });
  };

  const expiresAt = deadline != null ? new Date(deadline).toISOString() : null;
  const tabs: Tab[] = done ? ["grid", "team", "results"] : ["grid", "players", "team"];

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      {myTurn && !session.auto && <div className="pointer-events-none absolute inset-0 z-10 bb-pulse ring-2 ring-inset ring-primary/60" />}

      <header className="shrink-0 border-b border-border pt-[var(--safe-top)]">
        <div className="flex items-center gap-2 px-2 py-2">
          <Link to={setupPath} aria-label="Back to mock drafts" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border bg-surface-2 text-muted-foreground">
            <ChevronLeft className="h-5 w-5" />
          </Link>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[10px] font-bold uppercase tracking-[0.18em] text-dynasty">Mock · {session.title}</p>
            <p className="num text-sm font-bold leading-tight">
              {done ? "Mock complete" : <>Round {clock.round} · Pick {clock.overall}<span className="font-normal text-muted-foreground"> / {totalPicks(session)}</span></>}
            </p>
          </div>
          {!done && myTurn && !session.auto && expiresAt && <ClockRing expiresAt={expiresAt} secondsPerPick={session.secondsPerPick} />}
          <button type="button" onClick={() => setQueueOpen(true)} aria-label="Open queue" className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border bg-surface-2 text-muted-foreground">
            <ListOrdered className="h-4 w-4" />
            {session.queue.length > 0 && (
              <span className="num absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[9px] font-bold text-primary-foreground">{session.queue.length}</span>
            )}
          </button>
          <button type="button" onClick={() => setMenuOpen(true)} aria-label="Mock options" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border bg-surface-2 text-muted-foreground">
            <MoreHorizontal className="h-4 w-4" />
          </button>
        </div>

        {!done && onClockTeam && (
          <div className={`flex items-center gap-2 border-t border-border px-3 py-1.5 ${myTurn ? "bg-primary/10" : ""}`}>
            <TeamLogo name={onClockTeam.name} path={onClockTeam.logoUrl} size={22} />
            <p className="min-w-0 flex-1 truncate text-xs font-semibold">
              {onClockTeam.name}
              {myTurn ? (
                <span className="ml-2 bb-pulse font-bold uppercase text-primary">{session.auto ? "Auto-drafting" : "You're up"}</span>
              ) : (
                <span className="ml-1.5 font-normal text-muted-foreground">· {session.mode === "dynasty" ? STRATEGY_LABELS[onClockTeam.strategy] : "picking"}</span>
              )}
            </p>
            <button
              type="button"
              onClick={() => setSession((s) => ({ ...s, auto: !s.auto, updatedAt: nowIso() }))}
              aria-pressed={session.auto}
              className={`flex shrink-0 items-center gap-1 rounded-lg border px-2 py-1.5 text-[10px] font-bold uppercase ${session.auto ? "border-primary bg-primary/15 text-primary" : "border-border bg-surface-2 text-muted-foreground"}`}
            >
              <Zap className="h-3.5 w-3.5" /> Auto
            </button>
          </div>
        )}
        {done && (
          <div className="flex items-center gap-2 border-t border-border px-3 py-2">
            <p className="min-w-0 flex-1 text-xs font-semibold text-muted-foreground">Every pick is in. Your mock stays saved here.</p>
            <button type="button" onClick={() => setTab("results")} className="h-8 rounded-lg bg-primary px-3 text-xs font-bold uppercase tracking-wide text-primary-foreground">Grades</button>
          </div>
        )}
      </header>

      <div className="flex shrink-0 gap-1 border-b border-border px-3 py-1.5">
        {tabs.map((t) => (
          <button key={t} type="button" onClick={() => setTab(t)} className={`h-8 flex-1 rounded-lg text-xs font-bold uppercase tracking-wide ${tab === t ? "bg-primary/15 text-primary ring-1 ring-primary/40" : "text-muted-foreground"}`}>
            {t === "grid" ? "Board" : t === "players" ? "Players" : t === "team" ? "Team" : "Results"}
          </button>
        ))}
      </div>

      <div className="flex min-h-0 flex-1 flex-col" ref={panelsRef}
        onTouchStart={onSwipeStart}
        onTouchMove={(e) => { const st = swipe.current; const t = e.touches[0]; if (st && t && Math.abs(t.clientY - st.y) > 45) swipe.current = null; }} onTouchEnd={onSwipeEnd}>
        {tab === "grid" ? (
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden overscroll-none pt-2">
            <DraftGrid teams={teams} rounds={session.rounds} type="snake" picks={rows} currentOverall={done ? null : clock.overall} myTeamId={myTeamId} onCellTap={() => !done && setTab("players")} />
          </div>
        ) : tab === "team" ? (
          <TeamTab slots={slots} teams={teams} picks={rows} grades={grades} myTeamId={myTeamId} />
        ) : tab === "results" ? (
          <Results session={session} onAgain={restart} setupPath={setupPath} />
        ) : null}
        {/* Players stays mounted so its scroll spot, search and filter survive a trip to Board or Team. */}
        {!done && (
          <div className={tab === "players" ? "flex min-h-0 flex-1 flex-col" : "hidden"}>
            <PlayerList
              note={`${session.mode === "dynasty" ? "Dynasty" : "Redraft"} board · ${session.eligibility ? SPORT_NAMES[session.sport ?? ""] ?? "daily" : session.superflex ? "superflex" : "1QB"}${session.sameAsDraftRoom ? " · same as your draft room" : ""}`}
              board={board}
              positions={positions}
              queue={session.queue}
              onQueueToggle={(pid) => setSession((s) => toggleQueue(s, pid, nowIso()))}
              myTurn={myTurn && !session.auto}
              onDraft={(p) => setConfirming(p)}
            />
          </div>
        )}
      </div>

      <Dialog open={!!confirming} onOpenChange={(o) => !o && setConfirming(null)}>
        {confirming && (
          <DialogContent className="mx-auto max-w-sm rounded-2xl border-border bg-background p-4" onClick={(e) => e.stopPropagation()} onPointerDown={(e) => e.stopPropagation()}>
            <DialogHeader>
              <DialogTitle className="text-left text-xs font-bold uppercase tracking-[0.18em] text-muted-foreground">{myTurn ? "Confirm pick" : "Not your pick"}</DialogTitle>
            </DialogHeader>
            <div className="flex items-center gap-3 py-2">
              <PlayerHead name={confirming.name} headshot={confirming.headshot} position={confirming.position} nflTeam={confirming.nflTeam} size={64} />
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1.5 truncate text-base font-bold leading-tight">{confirming.name}<InjuryTag status={confirming.injury} /></p>
                <p className="num mt-0.5 text-xs text-muted-foreground">
                  {confirming.position} · {confirming.nflTeam || "FA"}{confirming.age ? ` · Age ${confirming.age}` : ""}{confirming.bye != null ? ` · Bye ${confirming.bye}` : ""}
                </p>
                <p className="mt-1 flex items-center gap-1.5"><PosChip position={confirming.position} /><TierChip tier={confirming.tier} label={confirming.rookieLabel ?? confirming.tierLabel} /></p>
              </div>
            </div>
            <div className="num grid grid-cols-3 gap-2 text-center">
              <Stat label="Rank" value={String(confirming.rank)} />
              <Stat label="Proj/gm" value={confirming.proj.toFixed(1)} />
              <Stat label={session.mode === "dynasty" ? "Dynasty" : "Value"} value={session.mode === "dynasty" && confirming.dynastyValue != null ? confirming.dynastyValue.toFixed(0) : `+${confirming.vor.toFixed(0)}`} />
            </div>
            <button type="button" disabled={!myTurn} onClick={() => draftPlayer(confirming)} className="h-12 w-full rounded-xl bg-primary text-sm font-bold uppercase tracking-widest text-primary-foreground disabled:opacity-40">
              Draft {confirming.name.split(" ").pop()}
            </button>
          </DialogContent>
        )}
      </Dialog>

      <Drawer open={queueOpen} onOpenChange={setQueueOpen}>
        <DrawerContent className="bg-background">
          <div className="mx-auto w-full max-w-md px-3 pb-[calc(var(--safe-bottom)+1rem)] pt-1">
            <DrawerHeader className="px-0 pt-1">
              <DrawerTitle className="text-xs font-bold uppercase tracking-[0.18em] text-muted-foreground">My queue — auto-draft and the clock follow this order</DrawerTitle>
            </DrawerHeader>
            <QueueList queue={session.queue.filter((qid) => !rows.some((r) => r.playerId === qid))} byId={boardById} onChange={(ids) => setSession((s) => ({ ...s, queue: ids, updatedAt: nowIso() }))} />
          </div>
        </DrawerContent>
      </Drawer>

      <Drawer open={menuOpen} onOpenChange={setMenuOpen}>
        <DrawerContent className="bg-background">
          <div className="mx-auto w-full max-w-md space-y-2 px-3 pb-[calc(var(--safe-bottom)+1rem)] pt-1">
            <DrawerHeader className="px-0 pt-1">
              <DrawerTitle className="text-xs font-bold uppercase tracking-[0.18em] text-muted-foreground">Mock options</DrawerTitle>
            </DrawerHeader>
            <p className="text-[11px] text-muted-foreground">This mock is saved on this phone. Leave any time and it'll be right here under Mock drafts.</p>
            <div className="grid grid-cols-3 gap-1.5">
              {(["normal", "fast", "instant"] as const).map((sp) => (
                <button key={sp} type="button" onClick={() => setSession((s) => ({ ...s, speed: sp, updatedAt: nowIso() }))} className={`h-10 rounded-xl border text-xs font-bold uppercase ${session.speed === sp ? "border-primary bg-primary/15 text-primary" : "border-border bg-surface-2 text-muted-foreground"}`}>
                  {sp === "normal" ? "Normal" : sp === "fast" ? "Fast" : "Instant"}
                </button>
              ))}
            </div>
            <button type="button" onClick={() => void restart()} className="flex h-11 w-full items-center gap-2 rounded-xl border border-border bg-surface-2 px-3 text-sm font-semibold"><RotateCcw className="h-4 w-4" /> Start over</button>
            <button type="button" onClick={() => void remove()} className="flex h-11 w-full items-center gap-2 rounded-xl border border-destructive/40 bg-destructive/10 px-3 text-sm font-semibold text-destructive"><Trash2 className="h-4 w-4" /> Delete mock</button>
          </div>
        </DrawerContent>
      </Drawer>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-border bg-surface-2 px-2 py-1.5">
      <p className="text-sm font-bold">{value}</p>
      <p className="text-[9px] uppercase tracking-wide text-muted-foreground">{label}</p>
    </div>
  );
}

const SPORT_NAMES: Record<string, string> = { nba: "basketball", nhl: "hockey", mlb: "baseball" };

function gradeTone(g: string) {
  return g.startsWith("A") ? "text-success" : g.startsWith("B") ? "text-dynasty" : g.startsWith("D") ? "text-destructive" : "text-foreground";
}

function ordinal(n: number) {
  const t = n % 100;
  return `${n}${t >= 11 && t <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;
}

function Results({ session, onAgain, setupPath }: { session: MockSession; onAgain: () => void; setupPath: "/dynasty-mock" | "/mock-draft" }) {
  const score = (p: DraftBoardPlayer) => (session.mode === "dynasty" ? Number(p.dynastyValue ?? 0) : p.vor);
  const asMock = (p: DraftBoardPlayer) => ({ id: p.id, name: p.name, position: p.position, team: p.nflTeam, age: p.age ?? null, headshot: p.headshot, rank: p.rank, score: score(p) });
  const rosters = session.teams.map((_, i) => ({ slot: i + 1, picks: rosterOf(session, i + 1).map(asMock) }));
  const grades = gradeDraft(rosters, session.slots, session.eligibility);
  const mine = grades.find((g) => g.slot === session.mySlot)!;
  const { rows, bench } = bestLineup(rosters[session.mySlot - 1]!.picks, session.slots, session.eligibility);
  const byId = new Map(session.board.map((p) => [p.id, p]));
  const myPicks = session.picks.filter((p) => p.slot === session.mySlot).map((p) => ({ ...p, player: byId.get(p.playerId)! }));
  const steals = [...myPicks].sort((a, b) => (b.overall - b.player.rank) - (a.overall - a.player.rank));
  const best = steals[0];
  const reach = steals[steals.length - 1];

  return (
    <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-3 py-3">
      <section className="rounded-2xl border border-dynasty/40 bg-gradient-to-b from-dynasty/15 to-card p-4 text-center">
        <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-dynasty">Your draft</p>
        <p className={`font-display text-6xl font-black ${gradeTone(mine.grade)}`}>{mine.grade}</p>
        <p className="text-sm">{mine.place === 1 ? "Best roster in the room" : `${ordinal(mine.place)} best of ${session.teamCount}`}</p>
        <p className="text-[11px] text-muted-foreground">Starters {mine.starterValue} · whole roster {mine.totalValue}{mine.starterAge ? ` · starters avg age ${mine.starterAge}` : ""}</p>
      </section>

      {best && reach && best !== reach && (
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-xl border border-success/40 bg-success/10 p-3">
            <p className="text-[10px] font-bold uppercase tracking-wide text-success">Best value</p>
            <p className="truncate text-sm font-bold">{best.player.name}</p>
            <p className="text-[11px] text-muted-foreground">Ranked {best.player.rank}, taken {best.overall}</p>
          </div>
          <div className="rounded-xl border border-destructive/40 bg-destructive/10 p-3">
            <p className="text-[10px] font-bold uppercase tracking-wide text-destructive">Biggest reach</p>
            <p className="truncate text-sm font-bold">{reach.player.name}</p>
            <p className="text-[11px] text-muted-foreground">Ranked {reach.player.rank}, taken {reach.overall}</p>
          </div>
        </div>
      )}

      <section className="overflow-hidden rounded-2xl border border-border bg-card">
        <h2 className="border-b border-border px-4 py-2.5 font-display text-base font-black uppercase tracking-wide">Your lineup</h2>
        <ul className="divide-y divide-border">
          {rows.map((r, i) => (
            <li key={i} className="flex items-center gap-2.5 px-3 py-2">
              <span className="w-10 text-[11px] font-bold text-dynasty">{r.slot}</span>
              <span className="min-w-0 flex-1 truncate text-sm">{r.player ? r.player.name : <span className="text-destructive">Empty</span>}</span>
              {r.player && <span className="text-[11px] text-muted-foreground">{r.player.position}{r.player.age ? ` · age ${r.player.age}` : ""}</span>}
            </li>
          ))}
        </ul>
        {bench.length > 0 && <p className="border-t border-border px-4 py-2 text-[11px] text-muted-foreground">Bench: {bench.map((p) => p.name).join(", ")}</p>}
      </section>

      <section className="overflow-hidden rounded-2xl border border-border bg-card">
        <h2 className="flex items-center gap-1.5 border-b border-border px-4 py-2.5 font-display text-base font-black uppercase tracking-wide"><Trophy className="h-4 w-4 text-dynasty" /> Every team</h2>
        <ol className="divide-y divide-border">
          {[...grades].sort((a, b) => a.place - b.place).map((g) => {
            const t = session.teams[g.slot - 1]!;
            return (
              <li key={g.slot} className={`flex items-center gap-3 px-3 py-2 ${g.slot === session.mySlot ? "bg-dynasty/10" : ""}`}>
                <span className={`w-8 text-center font-display text-xl font-black ${gradeTone(g.grade)}`}>{g.grade}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{t.name}</span>
                  <span className="block text-[11px] text-muted-foreground">Pick {g.slot}{g.slot === session.mySlot ? "" : session.mode === "dynasty" ? ` · ${STRATEGY_LABELS[t.strategy]}` : ""}{g.starterAge ? ` · age ${g.starterAge}` : ""}</span>
                </span>
                <span className="text-xs tabular-nums text-muted-foreground">{g.starterValue}</span>
              </li>
            );
          })}
        </ol>
        <p className="border-t border-border px-4 py-2 text-[11px] text-muted-foreground">Grades compare the teams in this mock: 65% starting lineup, 35% whole roster{session.mode === "dynasty" ? ", by dynasty value" : ", by value over a replacement starter"}.</p>
      </section>

      <div className="grid grid-cols-2 gap-2 pb-[var(--safe-bottom)]">
        <button type="button" onClick={onAgain} className="flex h-12 items-center justify-center gap-1.5 rounded-xl bg-dynasty text-sm font-black uppercase text-background"><RotateCcw className="h-4 w-4" /> Draft again</button>
        <Link to={setupPath} className="flex h-12 items-center justify-center rounded-xl border border-border bg-surface-2 text-sm font-bold uppercase">New mock</Link>
      </div>
    </div>
  );
}
