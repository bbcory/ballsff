import { useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy, Crown, Ghost, LogOut, Play, RefreshCw, Swords, Timer } from "lucide-react";
import { toast } from "sonner";

import { APP_NAME } from "@/lib/app-config";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { joinRoom, raceSubmit, rematchRoom, roomControl, roomQuery, showdownMove, spinMove, type RoomView } from "@/lib/games-rooms.functions";
import type { ShowdownAction } from "@/lib/games/showdown";
import { ShowdownTable } from "@/components/games/showdown-table";
import type { PackIndex } from "@/lib/games/pack";
import { replaySpin, type SpinAction, type SpinResult } from "@/lib/games/spin";
import { QUICK_WAIT_MS, RACE_LABEL, SERIES_WINS, SHOWDOWN_NUDGE_MS, SPIN_NUDGE_MS, raceLimitMs, type RaceEntry, type RaceGame, type SeriesState } from "@/lib/games/rooms";
import type { Submission } from "@/lib/games/verify";
import { GamesShell, PackGate, confetti, sfx, rememberReturn } from "@/components/games/kit";
import { LadderDelta, MatchIntro, TierChip } from "@/components/games/versus";
import { RaceContext, type RunInfo } from "@/components/games/run";
import { SpinReveal, SpinTable, seatTone } from "@/components/games/spin-draft";
import { MysteryCase } from "@/components/games/mystery-game";
import { FaceOff } from "@/components/games/higher-game";
import { GridBoard } from "@/components/games/grid-game";
import { CareerLine } from "@/components/games/path-game";
import { ChainBoard } from "@/components/games/chain-game";
import { MatchStage } from "@/components/games/match-game";
import { RankLadder } from "@/components/games/rank-game";

export const Route = createFileRoute("/games/room/$id")({
  head: () => ({ meta: [{ title: `Game room | ${APP_NAME}` }] }),
  component: RoomScreen,
});

const titleOf = (r: Pick<RoomView, "kind" | "config">) => (r.kind === "spin" ? "Spin Draft" : r.kind === "showdown" ? "Stat Showdown" : RACE_LABEL[(r.config.game ?? "mystery") as RaceGame]);

function RoomScreen() {
  const { id } = Route.useParams();
  const { user } = useAuth();
  const qc = useQueryClient();
  const q = useQuery({
    ...roomQuery(id),
    enabled: Boolean(user),
    refetchInterval: (query) => (query.state.data?.status === "done" || query.state.data?.status === "expired" ? false : 4000),
  });
  // Live: every change to the room row refreshes it for everyone in it.
  useEffect(() => {
    if (!user) return;
    const channel = supabase
      .channel(`games-room-${id}`)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "games_rooms", filter: `id=eq.${id}` }, () => {
        void qc.invalidateQueries({ queryKey: ["games", "room", id] }, { cancelRefetch: false });
      })
      .subscribe();
    const onShow = () => { if (document.visibilityState === "visible") void qc.invalidateQueries({ queryKey: ["games", "room", id] }, { cancelRefetch: false }); };
    document.addEventListener("visibilitychange", onShow);
    return () => { void supabase.removeChannel(channel); document.removeEventListener("visibilitychange", onShow); };
  }, [id, user, qc]);

  const room = q.data;
  return (
    <GamesShell title={room ? titleOf(room) : "Game room"}>
      {!user ? (
        <Link to="/login" onClick={rememberReturn} className="g-btn mt-6 w-full">Sign in to play</Link>
      ) : !room ? (
        <p className="mt-10 text-center g-dim">{q.error instanceof Error ? q.error.message : "Loading the room…"}</p>
      ) : (
        <PackGate sport={room.sport}>{(index) => <Room index={index} room={room} userId={user.id} />}</PackGate>
      )}
    </GamesShell>
  );
}

function Room({ index, room, userId }: { index: PackIndex; room: RoomView; userId: string }) {
  if (room.status === "expired") return <Closed />;
  if (room.status === "lobby" || room.seat === null) return <Lobby room={room} />;
  const intro = room.maxPlayers === 2 && room.players.length === 2 && room.status === "active" && !room.config.played ? <MatchIntro id={room.id} a={room.players[0]!} b={room.players[1]!} me={room.seat} ghost={Boolean(room.config.ghost)} /> : null;
  if (room.kind === "showdown") return <>{intro}<Showdown index={index} room={room} userId={userId} /></>;
  if (room.kind === "spin") return room.status === "done" ? <SpinDone index={index} room={room} /> : <>{intro}<SpinLive index={index} room={room} /></>;
  return <>{intro}<Race index={index} room={room} userId={userId} /></>;
}

function Closed() {
  return (
    <div className="g-panel mt-6 p-6 text-center">
      <p className="g-title text-3xl g-chrome">Room closed</p>
      <Link to="/games/play" search={{ kind: undefined, code: undefined }} className="g-btn mt-4 w-full">Back to Versus</Link>
    </div>
  );
}

function useRoomSet() {
  const qc = useQueryClient();
  return (r: RoomView) => qc.setQueryData(["games", "room", r.id], r);
}

function Lobby({ room }: { room: RoomView }) {
  const set = useRoomSet();
  const navigate = useNavigate();
  const join = useMutation({ mutationFn: () => joinRoom({ data: { id: room.id } }), onSuccess: (r) => { sfx("lock"); set(r); }, onError: (e) => toast.error(e instanceof Error ? e.message : "Couldn't join") });
  const control = useMutation({
    mutationFn: (action: "start" | "leave" | "solo") => roomControl({ data: { id: room.id, action } }),
    onSuccess: (r, action) => { if (action === "leave") void navigate({ to: "/games/play", search: { kind: undefined, code: undefined } }); else { sfx("horn"); set(r); } },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Couldn't do that"),
  });
  const link = typeof window !== "undefined" ? `${window.location.origin}/games/play?code=${room.code}` : "";
  const copy = async () => {
    try { await navigator.clipboard.writeText(link); toast.success("Invite link copied"); } catch { toast(room.code); }
  };
  const open = room.maxPlayers - room.players.length;
  // Play now: wait a short while for a live opponent, then start on your own.
  const canSolo = room.kind === "race" && room.maxPlayers === 2 && room.isHost && room.players.length === 1 && room.seat !== null;
  const waitFrom = useRef(Date.now());
  const [left, setLeft] = useState(QUICK_WAIT_MS);
  const soloRef = useRef(control.mutate);
  soloRef.current = control.mutate;
  const autoSolo = canSolo && room.quick;
  useEffect(() => {
    if (!autoSolo) return;
    const t = setInterval(() => {
      const ms = QUICK_WAIT_MS - (Date.now() - waitFrom.current);
      setLeft(Math.max(0, ms));
      if (ms <= 0) { clearInterval(t); soloRef.current("solo"); }
    }, 250);
    return () => clearInterval(t);
  }, [autoSolo]);
  if (autoSolo)
    return (
      <div className="space-y-3">
        <section className="g-panel g-felt p-5 text-center">
          <p className="text-[11px] font-extrabold uppercase tracking-[0.25em] g-dim">{titleOf(room)} · 1v1{room.config.ranked ? " · Ranked" : ""}</p>
          <p className="mt-3 g-title text-3xl g-chrome">Finding an opponent</p>
          <div className="mx-auto mt-4 h-24 w-24 g-ring p-1.5" style={{ ["--p" as string]: 1 - left / QUICK_WAIT_MS }}>
            <div className="flex h-full w-full items-center justify-center rounded-full bg-[color:var(--g-bg)] font-display text-4xl tabular-nums">{Math.ceil(left / 1000)}</div>
          </div>
          <p className="mt-3 text-[13px] g-dim">If nobody is here when this hits zero, you play now and the next player faces your run.</p>
        </section>
        <div className="flex gap-2">
          <button type="button" className="g-btn flex-1" disabled={control.isPending} onClick={() => control.mutate("solo")}><Play className="h-5 w-5" /> Play now</button>
          <button type="button" className="g-btn-ghost" disabled={control.isPending} onClick={() => control.mutate("leave")}>Cancel</button>
        </div>
      </div>
    );
  return (
    <div className="space-y-3">
      <section className="g-panel p-4 text-center">
        <p className="text-[11px] font-extrabold uppercase tracking-[0.25em] g-dim">{titleOf(room)} · {room.maxPlayers === 2 ? "1v1" : `room of ${room.maxPlayers}`}</p>
        <p className="mt-2 font-display text-6xl tracking-[0.2em] g-chrome">{room.code}</p>
        <button type="button" onClick={() => void copy()} className="g-btn-ghost mx-auto mt-2 !min-h-9 px-4 text-[13px]"><Copy className="h-4 w-4" /> Copy invite link</button>
        <p className="mt-2 text-[12px] g-dim">{open > 0 ? `Waiting for ${open} more${room.invited ? ` · ${room.invited} invited` : ""}. It starts when the room is full${room.maxPlayers > 2 ? " or the host taps Start" : ""}.` : "Starting…"}</p>
      </section>
      <div className="g-panel p-3">
        <p className="mb-2 text-[11px] font-extrabold uppercase tracking-[0.2em] g-dim">Players</p>
        <ul className="space-y-1">
          {room.players.map((p, i) => (
            <li key={p.id} className="flex items-center gap-2 rounded-xl g-panel-2 px-3 py-2">
              <span className="h-3 w-3 rounded-full" style={{ background: seatTone(i) }} />
              <span className="flex-1 text-[14px] font-bold">{p.name}{i === room.seat ? " (you)" : ""}</span>
              {p.id === room.hostId && <Crown className="h-4 w-4 g-accent" />}
            </li>
          ))}
          {Array.from({ length: open }, (_, i) => <li key={`o${i}`} className="rounded-xl border border-dashed border-[color:var(--g-line)] px-3 py-2 text-[13px] g-dim">Open seat</li>)}
        </ul>
      </div>
      {canSolo && (
        <button type="button" className="g-btn w-full" disabled={control.isPending} onClick={() => control.mutate("solo")}><Play className="h-5 w-5" /> Play my run now</button>
      )}
      {canSolo && <p className="-mt-1 text-center text-[11px] g-dim">Your score waits 24 hours. Whoever opens your link plays the same board and tries to beat it.</p>}
      {room.seat === null ? (
        <button type="button" className="g-btn w-full" disabled={join.isPending} onClick={() => join.mutate()}><Swords className="h-5 w-5" /> Join</button>
      ) : (
        <div className="flex gap-2">
          {room.isHost && room.maxPlayers > 2 && <button type="button" className="g-btn flex-1" disabled={room.players.length < 2 || control.isPending} onClick={() => control.mutate("start")}><Play className="h-5 w-5" /> Start now</button>}
          <button type="button" className="g-btn-ghost flex-1" disabled={control.isPending} onClick={() => control.mutate("leave")}><LogOut className="h-4 w-4" /> {room.isHost ? "Close room" : "Leave"}</button>
        </div>
      )}
    </div>
  );
}

function SpinLive({ index, room }: { index: PackIndex; room: RoomView }) {
  const set = useRoomSet();
  const state = useMemo(() => replaySpin(index, room.seed, room.players.length, room.actions as SpinAction[]), [index, room.seed, room.players.length, room.actions]);
  const move = useMutation({
    mutationFn: (action: { t: "pick"; row: number; slot?: string } | { t: "respin" } | { t: "auto" }) => spinMove({ data: { id: room.id, at: room.moveCount, action } }),
    onSuccess: (r) => set(r),
    onError: (e) => toast.error(e instanceof Error ? e.message : "That didn't go through"),
  });
  // Server time, so the "pick for them" button shows after the same wait everywhere.
  const skew = useMemo(() => new Date(room.now).getTime() - Date.now(), [room.now]);
  const [, tick] = useState(0);
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 5000); return () => clearInterval(t); }, []);
  const idle = Date.now() + skew - new Date(room.updatedAt).getTime();
  const stalled = state.turn !== null && state.turn !== room.seat && idle > SPIN_NUDGE_MS;
  const names = room.players.map((p) => p.name);
  return (
    <SpinTable
      index={index}
      state={state}
      seat={room.seat}
      names={names}
      busy={move.isPending}
      onAction={(a) => move.mutate(a.t === "pick" ? { t: "pick", row: a.row, ...(a.slot ? { slot: a.slot } : {}) } : { t: "respin" })}
      onNudge={stalled ? () => move.mutate({ t: "auto" }) : undefined}
    />
  );
}

function Showdown({ index, room, userId }: { index: PackIndex; room: RoomView; userId: string }) {
  const set = useRoomSet();
  const done = room.status === "done";
  const move = useMutation({
    mutationFn: (action: { t: "call"; card: number; stat: string } | { t: "answer"; card: number } | { t: "auto" }) => showdownMove({ data: { id: room.id, at: room.moveCount, action } }),
    onSuccess: (r) => set(r),
    onError: (e) => toast.error(e instanceof Error ? e.message : "That didn't go through"),
  });
  const skew = useMemo(() => new Date(room.now).getTime() - Date.now(), [room.now]);
  const [, tick] = useState(0);
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 60_000); return () => clearInterval(t); }, []);
  const stalled = !done && Date.now() + skew - new Date(room.updatedAt).getTime() > SHOWDOWN_NUDGE_MS;
  const won = done && room.winnerId === userId;
  useEffect(() => { if (won) confetti(); }, [won]);
  const ladder = (room.result?.ladder ?? null) as Record<string, { delta: number; after: number; tierLabel: string; tierUp: boolean }> | null;
  const mineLadder = ladder?.[userId];
  const seat = room.seat ?? 0;
  return (
    <ShowdownTable
      index={index}
      sport={room.sport}
      seed={room.seed}
      actions={room.actions as ShowdownAction[]}
      pendingCall={room.pendingCall}
      seat={seat}
      names={[room.players[0]?.name ?? "Player", room.players[1]?.name ?? "Player"]}
      done={done}
      busy={move.isPending}
      onMove={(m) => move.mutate(m)}
      onNudge={stalled ? () => move.mutate({ t: "auto" }) : undefined}
      footer={done ? (
        <div className="space-y-3">
          <section className={`g-panel g-felt p-5 text-center ${won ? "g-result-win" : room.winnerId ? "g-result-loss" : ""}`}>
            <p className="g-label">Stat Showdown{room.config.ranked ? " · Ranked" : ""}</p>
            <p className="mt-2 g-title g-title-xl g-chrome g-stamp">{won ? "You win" : room.winnerId ? "You lose" : "Dead heat"}</p>
            {mineLadder && <LadderDelta delta={mineLadder.delta} after={mineLadder.after} tierLabel={mineLadder.tierLabel} tierUp={mineLadder.tierUp} />}
          </section>
          <Rematch room={room} />
        </div>
      ) : undefined}
    />
  );
}

function Rematch({ room }: { room: RoomView }) {
  const navigate = useNavigate();
  const go = useMutation({
    mutationFn: () => rematchRoom({ data: { id: room.id } }),
    onSuccess: (r) => { sfx("lock"); void navigate({ to: "/games/room/$id", params: { id: r.id } }); },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Couldn't set up a rematch"),
  });
  return (
    <div className="flex gap-2">
      <button type="button" className="g-btn flex-1" disabled={go.isPending} onClick={() => go.mutate()}><RefreshCw className="h-4 w-4" /> {room.rematchId ? "Join the rematch" : "Rematch"}</button>
      <Link to="/games/play" search={{ kind: undefined, code: undefined }} className="g-btn-ghost">Versus</Link>
    </div>
  );
}

function SpinDone({ index, room }: { index: PackIndex; room: RoomView }) {
  const result = room.result as SpinResult;
  // Watched the reveal once on this phone: open straight on the results after that.
  const key = `bb-room-seen:${room.id}`;
  const [seen] = useState(() => { try { return localStorage.getItem(key) === "1"; } catch { return false; } });
  return (
    <SpinReveal
      index={index}
      result={result}
      names={room.players.map((p) => p.name)}
      seat={room.seat}
      startAtSummary={seen}
      onSummary={() => { try { localStorage.setItem(key, "1"); } catch { /* private mode */ } }}
      footer={<div className="pb-4"><Rematch room={room} /></div>}
    />
  );
}

function fmtMs(ms: number) {
  const s = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

function Race({ index, room, userId }: { index: PackIndex; room: RoomView; userId: string }) {
  const set = useRoomSet();
  const entries = room.actions as RaceEntry[];
  const mine = entries.find((e) => e.by === room.seat);
  const done = room.status === "done";
  const skew = useMemo(() => new Date(room.now).getTime() - Date.now(), [room.now]);
  const solo = Boolean(room.config.solo) && room.players.length === 1;
  const ghost = Boolean(room.config.ghost);
  const host = room.players[0];
  const start = new Date((ghost && room.seat === 1 && room.config.joinedAt) || room.startedAt || room.updatedAt).getTime();
  const [now, setNow] = useState(() => Date.now() + skew);
  useEffect(() => { if (done) return; const t = setInterval(() => setNow(Date.now() + skew), 1000); return () => clearInterval(t); }, [done, skew]);
  const sentRef = useRef(false);
  // Live progress: each phone tells the room how many moves it has made (never what they were).
  const [theirMoves, setTheirMoves] = useState(0);
  const liveRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const live2 = room.players.length === 2 && !ghost;
  useEffect(() => {
    if (!live2 || done) return;
    const ch = supabase.channel(`games-room-live-${room.id}`, { config: { broadcast: { self: false } } })
      .on("broadcast", { event: "moves" }, (m) => { const p = m["payload"] as { seat?: number; n?: number }; if (p.seat !== room.seat && typeof p.n === "number") setTheirMoves((x) => Math.max(x, p.n ?? 0)); })
      .subscribe();
    liveRef.current = ch;
    return () => { liveRef.current = null; void supabase.removeChannel(ch); };
  }, [room.id, room.seat, live2, done]);
  const race = useMemo(() => ({
    submit: async (sub: Submission) => {
      if (sentRef.current) return;
      sentRef.current = true;
      try { set(await raceSubmit({ data: { id: room.id, submission: sub as unknown as Record<string, unknown> } })); }
      catch (e) { sentRef.current = false; throw e; }
    },
    progress: (n: number) => { void liveRef.current?.send({ type: "broadcast", event: "moves", payload: { seat: room.seat, n } }); },
  }), [room.id, room.seat, set]);
  const limit = raceLimitMs(room.config);
  const series = (room.result?.series ?? null) as SeriesState | null;
  const inSeries = Boolean(room.config.bestOf) && room.players.length === 2 && !ghost;
  const winsNow: [number, number] = series?.wins ?? room.config.wins ?? [0, 0];
  const roundNo = (room.config.played ?? 0) + 1;
  const mySeat = room.seat ?? 0;
  const rival = room.players[mySeat === 0 ? 1 : 0];
  const myWins = winsNow[mySeat] ?? 0;
  const theirWins = winsNow[mySeat === 0 ? 1 : 0] ?? 0;
  // A finished round that isn't the last: show it for a moment, then move both phones to the next board.
  const navigate = useNavigate();
  const nextId = done && series && !series.final ? room.rematchId : null;
  useEffect(() => {
    if (!nextId) return;
    const t = setTimeout(() => void navigate({ to: "/games/room/$id", params: { id: nextId }, replace: true }), 2_600);
    return () => clearTimeout(t);
  }, [nextId, navigate]);
  const seriesBar = inSeries ? (
    <div className="g-panel flex items-center justify-between gap-2 px-3 py-2">
      <span className="min-w-0 flex-1 truncate text-[13px] font-bold">You</span>
      <span className="flex items-center gap-1" aria-label={`You ${myWins}, ${rival?.name ?? "rival"} ${theirWins}`}>
        {Array.from({ length: SERIES_WINS }, (_, i) => <i key={`m${i}`} className={`h-2.5 w-2.5 rounded-full ${i < myWins ? "bg-[color:var(--ga)]" : "bg-[color:var(--g-ink)]/15"}`} />)}
        <span className="mx-1.5 font-display text-lg tabular-nums">{myWins} – {theirWins}</span>
        {Array.from({ length: SERIES_WINS }, (_, i) => <i key={`r${i}`} className={`h-2.5 w-2.5 rounded-full ${i < theirWins ? "bg-[color:var(--gb)]" : "bg-[color:var(--g-ink)]/15"}`} />)}
      </span>
      <span className="min-w-0 flex-1 truncate text-right text-[13px] font-bold">{rival?.name ?? "Rival"}</span>
    </div>
  ) : null;
  const info: RunInfo = useMemo(() => ({ key: `room:${room.id}`, runId: null, seed: room.seed, day: "", mode: "unlimited", done: null, avoid: [] }), [room.id, room.seed]);
  const game = room.config.game ?? "mystery";
  const won = done && room.winnerId === userId;
  useEffect(() => { if (won) { confetti(); sfx("win"); } else if (done && room.winnerId) sfx("lose"); }, [won, done, room.winnerId]);
  const link = typeof window !== "undefined" ? `${window.location.origin}/games/play?code=${room.code}` : "";
  const copy = async () => { try { await navigator.clipboard.writeText(link); toast.success("Link copied"); } catch { toast(room.code); } };
  const ladder = (room.result?.ladder ?? null) as Record<string, { delta: number; after: number; tierLabel: string; tierUp: boolean }> | null;

  const board = (
    <div className="g-panel p-3">
      <div className="mb-2 flex items-center justify-between">
        <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] g-dim">{done ? "Final" : "Finishers"}</p>
        {!done && !solo && <p className="flex items-center gap-1 text-[12px] font-bold g-dim"><Timer className="h-3.5 w-3.5" /> {fmtMs(now - start)} · closes in {fmtMs(limit - (now - start))}</p>}
      </div>
      <ul className="space-y-1">
        {(done ? ((room.result?.standings ?? []) as number[]) : room.players.map((_, i) => i)).map((seat, place) => {
          const e = entries.find((x) => x.by === seat);
          const p = room.players[seat];
          if (!p) return null;
          return (
            <li key={p.id} className="flex items-center gap-2 rounded-xl g-panel-2 px-3 py-2">
              {done && <span className="w-5 font-display text-lg g-dim">{place + 1}</span>}
              <span className="h-3 w-3 rounded-full" style={{ background: seatTone(seat) }} />
              <span className="min-w-0 flex-1 truncate text-[14px] font-bold">{seat === room.seat ? "You" : p.name}{done && room.winnerId === p.id && <Crown className="ml-1 inline h-4 w-4 g-accent" />}{p.tier && <TierChip tier={p.tier} label={p.tierLabel ?? ""} className="ml-2 align-middle" />}</span>
              <span className="text-right text-[12px]">{e ? <><b>{e.line}</b><span className="block g-dim">{fmtMs(e.ms)}</span></> : <span className="g-dim">{done ? "Didn't finish" : "Playing…"}</span>}</span>
            </li>
          );
        })}
        {solo && <li className="rounded-xl border border-dashed border-[color:var(--g-line)] px-3 py-2 text-[13px] g-dim">Open seat: the next player to tap Play now, or anyone with your link</li>}
      </ul>
    </div>
  );

  if (solo && mine) {
    return (
      <div className="space-y-3">
        <section className="g-panel g-felt p-5 text-center g-rise">
          <p className="text-[11px] font-extrabold uppercase tracking-[0.25em] g-dim">Run posted</p>
          <p className="mt-2 g-title text-4xl g-chrome">{mine.line}</p>
          <p className="mt-1 text-[13px] g-dim">In {fmtMs(mine.ms)}. It stays up for 24 hours. You'll get a push when someone plays it.</p>
          <button type="button" onClick={() => void copy()} className="g-btn mt-4 w-full"><Copy className="h-5 w-5" /> Copy "beat my score" link</button>
        </section>
        {board}
        <Link to="/games/play" search={{ kind: undefined, code: undefined }} className="g-btn-ghost w-full">Back to Versus</Link>
      </div>
    );
  }
  if (done && series && !series.final) {
    const roundWinner = (room.result?.roundWinner ?? null) as string | null;
    return (
      <div className="space-y-3">
        {seriesBar}
        <section className="g-panel g-felt p-5 text-center">
          <p className="g-label">Round {series.played}</p>
          <p className="mt-2 g-title text-5xl g-chrome g-stamp">{roundWinner === userId ? "Yours" : roundWinner ? `${rival?.name ?? "Rival"}'s` : "Tied"}</p>
          <p className="mt-2 text-[13px] g-dim">{roundWinner ? "First to two rounds takes the match." : "A tied round is played again."} Next board coming up.</p>
        </section>
        {board}
      </div>
    );
  }
  if (done || mine) {
    const mineLadder = ladder?.[userId];
    return (
      <div className="space-y-3">
        {seriesBar}
        {done && (
          <section className={`g-panel g-felt p-5 text-center ${won ? "g-result-win" : room.winnerId ? "g-result-loss" : ""}`}>
            <p className="text-[11px] font-extrabold uppercase tracking-[0.25em] g-dim">{titleOf(room)}{room.config.ranked ? " · Ranked" : ""}{ghost ? " · vs a posted run" : ""}</p>
            <p className="mt-2 g-title g-title-xl g-chrome g-stamp">{won ? "You win" : room.winnerId ? "You lose" : "Dead heat"}</p>
            {series && <p className="mt-1 font-display text-2xl tabular-nums">{myWins} – {theirWins} <span className="text-[12px] font-sans font-bold uppercase tracking-wider g-dim">rounds</span></p>}
            {!won && room.winnerId && <p className="mt-1 text-[13px] g-dim">{room.players.find((p) => p.id === room.winnerId)?.name ?? "Your rival"} took it.</p>}
            {mineLadder && <LadderDelta delta={mineLadder.delta} after={mineLadder.after} tierLabel={mineLadder.tierLabel} tierUp={mineLadder.tierUp} half={ghost} />}
          </section>
        )}
        {!done && <p className="text-center text-[13px] g-dim">You're in: {mine?.line}. {live2 ? `${rival?.name ?? "Your rival"} is still playing${theirMoves ? ` (${theirMoves} move${theirMoves === 1 ? "" : "s"} in)` : ""}. The round closes in ${fmtMs(limit - (now - start))}.` : "Waiting on the rest."}</p>}
        {board}
        {done && <Rematch room={room} />}
      </div>
    );
  }
  if (now < start) {
    return (
      <div className="space-y-3">
        {seriesBar}
        <section className="g-panel g-felt p-6 text-center">
          <p className="g-label">Round {roundNo}</p>
          <p className="mt-2 font-display text-7xl tabular-nums g-chrome">{Math.max(1, Math.ceil((start - now) / 1000))}</p>
          <p className="mt-1 text-[13px] g-dim">New board. Same for both of you.</p>
        </section>
      </div>
    );
  }
  return (
    <div className="space-y-3">
      {seriesBar}
      {ghost && room.seat === 1 && host && (
        <div className="g-panel-2 flex items-center gap-2 p-3 text-[13px]">
          <Ghost className="h-5 w-5 shrink-0 g-accent" />
          <span>You're playing <b>{host.name}</b>'s run from earlier. Same board. Beat <b>{entries.find((e) => e.by === 0)?.line ?? "their score"}</b>{entries.find((e) => e.by === 0) ? ` in ${fmtMs(entries.find((e) => e.by === 0)!.ms)}` : ""}.</span>
        </div>
      )}
      {solo && <p className="g-panel-2 p-3 text-[13px] g-dim">Nobody was waiting, so you go first. The next player faces this exact board and your score.</p>}
      <div className="g-panel flex items-center justify-between p-3">
        <p className="min-w-0 font-display text-lg">{solo ? "Your run" : ghost ? "Beat the run" : inSeries ? `Round ${roundNo}` : "Same puzzle for everyone"}{live2 && <span className="ml-2 font-sans text-[12px] font-bold g-dim">{rival?.name ?? "Rival"}: {entries.some((e) => e.by !== room.seat) ? "finished" : theirMoves ? `${theirMoves} move${theirMoves === 1 ? "" : "s"}` : "thinking"}</span>}</p>
        <p className={`flex shrink-0 items-center gap-1 text-[13px] font-bold ${inSeries && limit - (now - start) < 15_000 ? "g-bad g-flicker" : "g-accent"}`}><Timer className="h-4 w-4" /> {inSeries ? fmtMs(limit - (now - start)) : fmtMs(now - start)}</p>
      </div>
      <RaceContext.Provider value={race}>
        {game === "mystery" && <MysteryCase index={index} sport={room.sport} pool="all" info={info} onAgain={undefined} />}
        {game === "higher" && <FaceOff index={index} sport={room.sport} stat={room.config.stat ?? ""} scope={room.config.scope ?? "all"} info={info} onAgain={undefined} />}
        {game === "grid" && <GridBoard index={index} sport={room.sport} mode="unlimited" scope={room.config.scope ?? "all"} info={info} onAgain={undefined} />}
        {game === "path" && <CareerLine index={index} sport={room.sport} tier={room.config.tier ?? 1} scope={room.config.scope ?? "all"} info={info} onAgain={undefined} />}
        {game === "chain" && <ChainBoard index={index} sport={room.sport} timed={false} scope={room.config.scope ?? "all"} info={info} onAgain={undefined} />}
        {game === "match" && <MatchStage index={index} sport={room.sport} scope={room.config.scope ?? "all"} info={info} onAgain={undefined} />}
        {game === "rank" && <RankLadder index={index} sport={room.sport} size={room.config.size ?? 5} scope={room.config.scope ?? "all"} info={info} onAgain={undefined} />}
      </RaceContext.Provider>
      {entries.length > 0 && !ghost && board}
    </div>
  );
}
