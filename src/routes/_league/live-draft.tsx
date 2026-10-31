import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  Check,
  Clock,
  Copy,
  DoorOpen,
  Loader2,
  LogOut,
  Play,
  Plus,
  Search,
  Settings2,
  Users,
  X,
  Zap,
} from "lucide-react";

import { PageHeader } from "@/components/league/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useLeague, useMyLeagueTeam } from "@/lib/league-hooks";
import {
  buildLineup,
  normalizePosition,
  picksForSlot,
  slotForPick,
  type MockPick,
} from "@/lib/mock-draft";
import { getClaimKey, type RoomPick, type RoomState } from "@/lib/mock-room";
import {
  claimSeat,
  closeRoom,
  createRoom,
  getRoom,
  leaveSeat,
  listRooms,
  makeRoomPick,
  setAutopick,
  setReady,
  startRoom,
  updateRoomSettings,
} from "@/lib/mock-room.functions";
import { cn } from "@/lib/utils";
import { getMockBoard } from "@/lib/draft-room.functions";
import type { DraftBoardPlayer } from "@/lib/draft-board.server";
import { PlayerCard } from "@/components/draft/player-list";
import { useActiveLeague } from "@/lib/active-league";

export const Route = createFileRoute("/_league/live-draft")({
  head: () => ({
    meta: [
      { title: "Live Mock Draft — BB Sports" },
      {
        name: "description",
        content:
          "Draft together in real time: create a room, claim a slot, ready up, and let AI managers fill every empty seat.",
      },
      { property: "og:title", content: "Live Mock Draft — BB Sports" },
      {
        property: "og:description",
        content: "Multiplayer mock draft rooms with a pick clock and AI managers.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: LiveDraftPage,
});

const POS_COLORS: Record<string, string> = {
  QB: "text-rose-300",
  RB: "text-emerald-300",
  WR: "text-sky-300",
  TE: "text-amber-300",
  K: "text-violet-300",
  DEF: "text-slate-300",
};

const HOST_KEYS = "mock-room-host-keys";

function hostKeysFor(): Record<string, string> {
  if (typeof window === "undefined") return {};
  try {
    return JSON.parse(window.localStorage.getItem(HOST_KEYS) ?? "{}") as Record<string, string>;
  } catch {
    return {};
  }
}

function rememberHost(roomId: string, key: string) {
  const all = hostKeysFor();
  all[roomId] = key;
  window.localStorage.setItem(HOST_KEYS, JSON.stringify(all));
}

function toMockPick(p: RoomPick, mySlot: number | null): MockPick {
  return {
    overall: p.overall,
    round: p.round,
    slot: p.slot,
    teamName: p.team_name,
    isUser: p.slot === mySlot,
    player: {
      name: p.player_name,
      position: normalizePosition(p.position),
      nfl_team: p.nfl_team,
      rank: p.player_rank,
    },
  };
}

function useCountdown(deadline: string | null) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, []);
  if (!deadline) return null;
  return Math.max(0, Math.ceil((Date.parse(deadline) - now) / 1000));
}

function LiveDraftPage() {
  const league = useLeague();
  const { team: myTeam } = useMyLeagueTeam();
  const queryClient = useQueryClient();

  const [claimKey, setClaimKey] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [roomId, setRoomId] = useState<string | null>(null);

  useEffect(() => {
    setClaimKey(getClaimKey());
    setDisplayName((window.localStorage.getItem("league-my-name") ?? "").trim());
    const last = window.sessionStorage.getItem("mock-room-current");
    if (last) setRoomId(last);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (roomId) window.sessionStorage.setItem("mock-room-current", roomId);
    else window.sessionStorage.removeItem("mock-room-current");
  }, [roomId]);

  const roomsQuery = useQuery({
    queryKey: ["mock-rooms"],
    queryFn: () => listRooms(),
    refetchInterval: roomId ? false : 4000,
    enabled: !roomId,
  });

  const stateQuery = useQuery({
    queryKey: ["mock-room", roomId],
    queryFn: () => getRoom({ data: { id: roomId!, claimKey } }),
    enabled: !!roomId && !!claimKey,
    refetchInterval: 1200,
  });

  const state = stateQuery.data as RoomState | null | undefined;

  if (!roomId || !state) {
    return (
      <RoomLobbyList
        rooms={roomsQuery.data ?? []}
        loading={!!roomId && stateQuery.isLoading}
        displayName={displayName}
        setDisplayName={setDisplayName}
        teamNames={[...league.teams]
          .sort((a, b) => a.sort_order - b.sort_order)
          .map((t) => t.name)}
        defaultName={myTeam ? `${myTeam.name}'s mock` : "BB Sports mock"}
        onEnter={(id) => setRoomId(id)}
        onCreated={async (id, key) => {
          rememberHost(id, key);
          setRoomId(id);
          await queryClient.invalidateQueries({ queryKey: ["mock-rooms"] });
        }}
      />
    );
  }

  return (
    <DraftRoom
      state={state}
      claimKey={claimKey}
      displayName={displayName}
      setDisplayName={setDisplayName}
      onExit={() => setRoomId(null)}
    />
  );
}

function RoomLobbyList({
  rooms,
  loading,
  displayName,
  setDisplayName,
  teamNames,
  defaultName,
  onEnter,
  onCreated,
}: {
  rooms: { id: string; code: string; name: string; status: string; team_count: number; rounds: number; seconds_per_pick: number; humans: number }[];
  loading: boolean;
  displayName: string;
  setDisplayName: (v: string) => void;
  teamNames: string[];
  defaultName: string;
  onEnter: (id: string) => void;
  onCreated: (id: string, hostKey: string) => void;
}) {
  const create = useServerFn(createRoom);
  const find = useServerFn(getRoom);

  const [name, setName] = useState(defaultName);
  const [teamCount, setTeamCount] = useState(
    Math.min(14, Math.max(8, teamNames.length || 10)),
  );

  const [rounds, setRounds] = useState(16);
  const [seconds, setSeconds] = useState(60);
  const [aiSpeed, setAiSpeed] = useState(1500);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);

  const start = async () => {
    setBusy(true);
    try {
      const hostKey = getClaimKey();
      const res = await create({
        data: {
          name,
          hostKey,
          teamCount,
          rounds,
          secondsPerPick: seconds,
          aiSpeedMs: aiSpeed,
          teamNames: teamNames.slice(0, teamCount),

        },
      });
      onCreated(res.id, hostKey);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't create that room.");
    }
    setBusy(false);
  };

  const join = async () => {
    const trimmed = code.trim().toUpperCase();
    if (!trimmed) return;
    const found = await find({ data: { code: trimmed } });
    if (!found) {
      toast.error("No room with that code.");
      return;
    }
    onEnter(found.room.id);
  };

  return (
    <>
      <PageHeader
        eyebrow="Draft prep"
        title="Live Mock Draft"
        description="Spin up a room, share the code, and draft together. Any seat nobody claims is run by the same AI that powers the solo mock, so a 3-man mock still fills all 10 teams."
      />

      {loading && (
        <div className="panel mb-4 flex items-center gap-2 p-4 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading room…
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[1.1fr_1fr]">
        <section className="panel p-5">
          <h2 className="flex items-center gap-1.5 text-sm font-bold uppercase tracking-widest text-muted-foreground">
            <Plus className="h-3.5 w-3.5" /> New room
          </h2>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <Field label="Room name">
              <Input value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
            </Field>
            <Field label="Your name">
              <Input
                value={displayName}
                maxLength={40}
                placeholder="Who's drafting?"
                onChange={(e) => setDisplayName(e.target.value)}
              />
            </Field>
            <Field label="Teams">
              <select
                value={teamCount}
                onChange={(e) => setTeamCount(Number(e.target.value))}
                className="h-9 w-24 rounded-md border border-input bg-background px-2 text-sm text-foreground"
              >
                {[8, 9, 10, 11, 12, 13, 14].map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Rounds">
              <NumberInput value={rounds} min={4} max={24} onChange={setRounds} />
            </Field>
            <Field label="Seconds per pick">
              <div className="flex gap-1.5">
                {[30, 60, 90, 120].map((s) => (
                  <Chip key={s} active={seconds === s} onClick={() => setSeconds(s)}>
                    {s}s
                  </Chip>
                ))}
              </div>
            </Field>
            <Field label="AI pick speed">
              <div className="flex gap-1.5">
                {[
                  { label: "Fast", v: 700 },
                  { label: "Normal", v: 1500 },
                  { label: "Slow", v: 3000 },
                ].map((o) => (
                  <Chip key={o.v} active={aiSpeed === o.v} onClick={() => setAiSpeed(o.v)}>
                    {o.label}
                  </Chip>
                ))}
              </div>
            </Field>
          </div>

          <Button className="mt-4" disabled={busy} onClick={() => void start()}>
            <Play className="h-4 w-4" /> {busy ? "Creating…" : "Create room"}
          </Button>
        </section>

        <div className="space-y-4">
          <section className="panel p-5">
            <h2 className="flex items-center gap-1.5 text-sm font-bold uppercase tracking-widest text-muted-foreground">
              <DoorOpen className="h-3.5 w-3.5" /> Join with a code
            </h2>
            <div className="mt-3 flex gap-2">
              <Input
                value={code}
                maxLength={6}
                placeholder="ABCDE"
                className="font-mono text-lg uppercase tracking-[0.3em]"
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                onKeyDown={(e) => {
                  if (e.key === "Enter") void join();
                }}
              />
              <Button variant="outline" onClick={() => void join()}>
                Join
              </Button>
            </div>
          </section>

          <section className="panel p-5">
            <h2 className="flex items-center gap-1.5 text-sm font-bold uppercase tracking-widest text-muted-foreground">
              <Users className="h-3.5 w-3.5" /> Open rooms
            </h2>
            <div className="mt-3 space-y-2">
              {rooms.length === 0 && (
                <p className="text-sm text-muted-foreground">No rooms right now — start one.</p>
              )}
              {rooms.map((r) => (
                <button
                  key={r.id}
                  onClick={() => onEnter(r.id)}
                  className="flex w-full items-center justify-between gap-3 rounded-lg border border-border bg-surface-2 px-3 py-2.5 text-left transition-colors hover:border-primary/60"
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold">{r.name}</div>
                    <div className="text-xs text-muted-foreground">
                      {r.team_count} teams · {r.rounds} rds · {r.seconds_per_pick}s · {r.humans}{" "}
                      human{r.humans === 1 ? "" : "s"}
                    </div>
                  </div>
                  <span className="flex items-center gap-2">
                    <span
                      className={cn(
                        "rounded-md px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-widest",
                        r.status === "lobby"
                          ? "bg-emerald-500/15 text-emerald-300"
                          : "bg-amber-500/15 text-amber-300",
                      )}
                    >
                      {r.status === "lobby" ? "Lobby" : "Live"}
                    </span>
                    <span className="font-mono text-sm tracking-[0.2em] text-muted-foreground">
                      {r.code}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          </section>
        </div>
      </div>
    </>
  );
}

function DraftRoom({
  state,
  claimKey,
  displayName,
  setDisplayName,
  onExit,
}: {
  state: RoomState;
  claimKey: string;
  displayName: string;
  setDisplayName: (v: string) => void;
  onExit: () => void;
}) {
  const queryClient = useQueryClient();
  const claim = useServerFn(claimSeat);
  const leave = useServerFn(leaveSeat);
  const ready = useServerFn(setReady);
  const autopickFn = useServerFn(setAutopick);
  const start = useServerFn(startRoom);
  const settings = useServerFn(updateRoomSettings);
  const pickFn = useServerFn(makeRoomPick);
  const close = useServerFn(closeRoom);

  const { room, seats, picks, board } = state;
  const { activeLeagueId } = useActiveLeague();
  const mockBoardFn = useServerFn(getMockBoard);
  const { data: enriched = [] } = useQuery({
    queryKey: ["mock-board", activeLeagueId],
    queryFn: () => mockBoardFn(),
    staleTime: 60_000,
  });
  const enrichedByName = useMemo(
    () => new Map(enriched.map((p) => [p.name.toLowerCase(), p])),
    [enriched],
  );
  const isHost = hostKeysFor()[room.id] === claimKey && claimKey.length > 0;

  const [mySlot, setMySlot] = useState<number | null>(null);
  useEffect(() => {
    setMySlot(seats.find((s) => s.mine)?.slot ?? null);
  }, [seats]);

  const mySeat = mySlot ? seats.find((s) => s.slot === mySlot) : undefined;

  const [query, setQuery] = useState("");
  const [posFilter, setPosFilter] = useState("ALL");
  const [seconds, setSeconds] = useState(room.seconds_per_pick);
  const [aiSpeed, setAiSpeed] = useState(room.ai_speed_ms);
  const [rounds, setRounds] = useState(room.rounds);
  const [showSettings, setShowSettings] = useState(false);

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["mock-room", room.id] });

  const totalPicks = room.team_count * room.rounds;
  const overall = picks.length + 1;
  const complete = room.status === "complete" || picks.length >= totalPicks;
  const onClockSlot = complete ? 0 : slotForPick(overall, room.team_count);
  const onClockSeat = seats.find((s) => s.slot === onClockSlot);
  const yourTurn = room.status === "drafting" && !complete && onClockSlot === mySlot;
  const countdown = useCountdown(room.status === "drafting" && !complete ? room.pick_deadline : null);

  const takenNames = useMemo(() => new Set(picks.map((p) => p.player_name)), [picks]);
  const available = useMemo(
    () => board.filter((p) => !takenNames.has(p.name)),
    [board, takenNames],
  );

  // Same rule the AI follows: your last picks must fill DEF and K if you still need them.
  const forcedPos = useMemo(() => {
    if (!mySlot || complete || room.status !== "drafting") return null;
    const have = new Set(
      picks.filter((p) => p.slot === mySlot).map((p) => normalizePosition(p.position)),
    );
    const missing = (["DEF", "K"] as const).filter((pos) => !have.has(pos));
    if (missing.length === 0) return null;
    const picksLeft = picksForSlot(mySlot, room.team_count, room.rounds).filter(
      (o) => o >= overall,
    ).length;
    return picksLeft <= missing.length ? missing[0]! : null;
  }, [mySlot, complete, room.status, room.team_count, room.rounds, picks, overall]);

  const term = query.trim().toLowerCase();
  const listed = available
    .filter((p) => (forcedPos ? normalizePosition(p.position) === forcedPos : true))
    .filter((p) =>
      posFilter === "ALL" || forcedPos ? true : normalizePosition(p.position) === posFilter,
    )
    .filter((p) =>
      !term ? true : p.name.toLowerCase().includes(term) || p.nfl_team.toLowerCase().includes(term),
    )
    .slice(0, 150);

  const myPicks = useMemo(
    () => picks.filter((p) => p.slot === mySlot).map((p) => toMockPick(p, mySlot)),
    [picks, mySlot],
  );
  const lineup = useMemo(() => buildLineup(myPicks), [myPicks]);

  const humans = seats.filter((s) => !s.is_ai);
  const allReady = humans.length > 0 && humans.every((s) => s.ready);

  const act = async (fn: () => Promise<unknown>) => {
    try {
      await fn();
      await refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "That didn't work.");
    }
  };

  return (
    <>
      <section className="panel mb-4 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-surface-2/60 px-4 py-3">
          <div className="min-w-0">
            <div className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">
              Live mock draft
            </div>
            <div className="truncate text-lg font-extrabold uppercase tracking-tight">
              {room.name}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => {
                void navigator.clipboard?.writeText(room.code);
                toast.success(`Code ${room.code} copied`);
              }}
              className="flex items-center gap-2 rounded-lg border border-border bg-surface-2 px-3 py-1.5 font-mono text-sm tracking-[0.3em] transition-colors hover:border-primary/60"
            >
              {room.code} <Copy className="h-3.5 w-3.5 text-muted-foreground" />
            </button>
            {isHost && room.status === "lobby" && (
              <Button variant="outline" size="sm" onClick={() => setShowSettings((v) => !v)}>
                <Settings2 className="h-4 w-4" /> Settings
              </Button>
            )}
            <Button variant="outline" size="sm" onClick={onExit}>
              <LogOut className="h-4 w-4" /> Leave
            </Button>
          </div>
        </div>

        {room.status === "drafting" && !complete && (
          <div className="flex flex-wrap items-center justify-between gap-4 px-4 py-4">
            <div className="min-w-0">
              <div className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">
                Round {Math.floor((overall - 1) / room.team_count) + 1} · Pick{" "}
                {((overall - 1) % room.team_count) + 1} · #{overall} overall
              </div>
              <div
                className={cn(
                  "truncate text-2xl font-extrabold uppercase tracking-tight",
                  yourTurn && "text-primary",
                )}
              >
                {yourTurn ? "You're on the clock" : `${onClockSeat?.team_name ?? "AI"} on the clock`}
              </div>
              <div className="text-xs text-muted-foreground">
                {onClockSeat?.is_ai ? "AI manager" : onClockSeat?.display_name || "Manager"}
              </div>
            </div>
            <div className="flex items-center gap-4">
              <div className="text-right">
                <div className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">
                  <Clock className="mr-1 inline h-3 w-3" /> Clock
                </div>
                <div
                  className={cn(
                    "font-mono text-3xl font-extrabold tabular-nums",
                    countdown !== null && countdown <= 10 && !onClockSeat?.is_ai
                      ? "text-destructive"
                      : "text-foreground",
                  )}
                >
                  {countdown === null ? "—" : `0:${String(countdown).padStart(2, "0")}`}
                </div>
              </div>
            </div>
          </div>
        )}

        {room.status === "drafting" && !complete && (
          <div className="h-1 w-full bg-surface-2">
            <div
              className="h-1 bg-primary transition-[width] duration-300"
              style={{ width: `${Math.min(100, (picks.length / totalPicks) * 100)}%` }}
            />
          </div>
        )}

        {complete && (
          <div className="px-4 py-4 text-lg font-extrabold uppercase tracking-tight">
            Draft complete — {picks.length} picks
          </div>
        )}

        {showSettings && isHost && room.status === "lobby" && (
          <div className="grid gap-3 border-t border-border px-4 py-4 sm:grid-cols-3">
            <Field label="Seconds per pick">
              <div className="flex gap-1.5">
                {[30, 60, 90, 120].map((s) => (
                  <Chip key={s} active={seconds === s} onClick={() => setSeconds(s)}>
                    {s}s
                  </Chip>
                ))}
              </div>
            </Field>
            <Field label="AI pick speed">
              <div className="flex gap-1.5">
                {[
                  { label: "Fast", v: 700 },
                  { label: "Normal", v: 1500 },
                  { label: "Slow", v: 3000 },
                ].map((o) => (
                  <Chip key={o.v} active={aiSpeed === o.v} onClick={() => setAiSpeed(o.v)}>
                    {o.label}
                  </Chip>
                ))}
              </div>
            </Field>
            <Field label="Rounds">
              <div className="flex items-center gap-2">
                <NumberInput value={rounds} min={4} max={24} onChange={setRounds} />
                <Button
                  size="sm"
                  onClick={() =>
                    void act(() =>
                      settings({
                        data: {
                          roomId: room.id,
                          hostKey: claimKey,
                          secondsPerPick: seconds,
                          aiSpeedMs: aiSpeed,
                          rounds,
                          name: room.name,
                        },
                      }),
                    )
                  }
                >
                  Save
                </Button>
              </div>
            </Field>
          </div>
        )}
      </section>

      {room.status === "lobby" ? (
        <div className="grid gap-4 lg:grid-cols-[1.3fr_1fr]">
          <section className="panel p-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="flex items-center gap-1.5 text-sm font-bold uppercase tracking-widest text-muted-foreground">
                <Users className="h-3.5 w-3.5" /> Claim a slot
              </h2>
              <span className="text-xs text-muted-foreground">
                {humans.length} human · {seats.length - humans.length} AI
              </span>
            </div>

            <div className="mt-3 max-w-xs">
              <Field label="Your name">
                <Input
                  value={displayName}
                  maxLength={40}
                  placeholder="Who's drafting?"
                  onChange={(e) => setDisplayName(e.target.value)}
                />
              </Field>
            </div>

            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              {seats.map((s) => {
                const mine = s.slot === mySlot;
                return (
                  <button
                    key={s.id}
                    onClick={() => {
                      if (mine) {
                        void act(() => leave({ data: { roomId: room.id, claimKey } }));
                        return;
                      }
                      if (!s.is_ai) return;
                      void act(() =>
                        claim({
                          data: {
                            roomId: room.id,
                            slot: s.slot,
                            displayName: displayName || "Manager",
                            claimKey,
                          },
                        }),
                      );
                    }}
                    className={cn(
                      "flex items-center gap-3 rounded-lg border px-3 py-2.5 text-left transition-colors",
                      mine
                        ? "border-primary bg-primary/10"
                        : s.is_ai
                          ? "border-border bg-surface-2 hover:border-primary/60"
                          : "border-border bg-surface-2/50",
                    )}
                  >
                    <span className="w-7 shrink-0 text-center font-mono text-xs font-bold text-muted-foreground">
                      {s.slot}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">{s.team_name}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {s.is_ai ? "AI manager" : s.display_name}
                      </span>
                    </span>
                    {!s.is_ai &&
                      (s.ready ? (
                        <Check className="h-4 w-4 text-emerald-400" />
                      ) : (
                        <Clock className="h-4 w-4 text-amber-400" />
                      ))}
                  </button>
                );
              })}
            </div>
          </section>

          <section className="panel p-5">
            <h2 className="text-sm font-bold uppercase tracking-widest text-muted-foreground">
              Ready up
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Everyone who's claimed a slot has to ready up before the host can start. Empty seats
              are drafted by AI, so you can run this with three people just fine.
            </p>

            <ul className="mt-4 space-y-1.5">
              {humans.length === 0 && (
                <li className="text-sm text-muted-foreground">Nobody's claimed a seat yet.</li>
              )}
              {humans.map((s) => (
                <li
                  key={s.id}
                  className="flex items-center gap-2 rounded-md bg-surface-2 px-3 py-2 text-sm"
                >
                  <span className="w-6 font-mono text-xs text-muted-foreground">{s.slot}</span>
                  <span className="flex-1 truncate font-semibold">{s.display_name}</span>
                  <span
                    className={cn(
                      "flex items-center gap-1 text-xs font-bold uppercase tracking-widest",
                      s.ready ? "text-emerald-400" : "text-amber-400",
                    )}
                  >
                    {s.ready ? <Check className="h-3.5 w-3.5" /> : <X className="h-3.5 w-3.5" />}
                    {s.ready ? "Ready" : "Waiting"}
                  </span>
                </li>
              ))}
            </ul>

            <div className="mt-4 space-y-2">
              {mySeat && (
                <Button
                  variant={mySeat.ready ? "outline" : "default"}
                  className="w-full"
                  onClick={() =>
                    void act(() =>
                      ready({ data: { roomId: room.id, claimKey, ready: !mySeat.ready } }),
                    )
                  }
                >
                  {mySeat.ready ? "Unready" : "I'm ready"}
                </Button>
              )}
              {isHost && (
                <>
                  <Button
                    className="w-full"
                    disabled={!allReady}
                    onClick={() => void act(() => start({ data: { roomId: room.id, hostKey: claimKey } }))}
                  >
                    <Play className="h-4 w-4" />{" "}
                    {allReady ? "Start the draft" : "Waiting on managers"}
                  </Button>
                  <Button
                    variant="outline"
                    className="w-full"
                    onClick={() =>
                      void act(async () => {
                        await close({ data: { roomId: room.id, hostKey: claimKey } });
                        onExit();
                      })
                    }
                  >
                    Close room
                  </Button>
                </>
              )}
            </div>
          </section>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[1.5fr_1fr]">
          <section className="panel p-4">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative min-w-40 flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  className="pl-9"
                  value={query}
                  placeholder="Search available players"
                  onChange={(e) => setQuery(e.target.value)}
                />
              </div>
              <div className="flex gap-1">
                {["ALL", "QB", "RB", "WR", "TE", "K", "DEF"].map((p) => (
                  <Chip key={p} active={posFilter === p} onClick={() => setPosFilter(p)}>
                    {p}
                  </Chip>
                ))}
              </div>
            </div>

            {mySeat && !complete && (
              <label className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
                <input
                  type="checkbox"
                  checked={mySeat.autopick}
                  onChange={(e) =>
                    void act(() =>
                      autopickFn({
                        data: { roomId: room.id, claimKey, autopick: e.target.checked },
                      }),
                    )
                  }
                />
                Autopick my picks (step away and the AI drafts for you)
              </label>
            )}

            {forcedPos && (
              <p className="mt-3 rounded-md border border-primary/40 bg-primary/10 px-3 py-2 text-xs text-primary">
                Roster requirement: you're out of spare picks, so this selection must be a{" "}
                {forcedPos === "DEF" ? "defense" : "kicker"}.
              </p>
            )}



            <ul className="mt-3 max-h-[560px] space-y-1.5 overflow-y-auto pr-1">
              {listed.map((p) => {
                const pos = normalizePosition(p.position);
                return (
                  <li key={p.id}>
                    <PlayerCard
                      player={
                        enrichedByName.get(p.name.toLowerCase()) ??
                        ({
                          id: String(p.id), name: p.name, position: pos, nflTeam: p.nfl_team ?? "",
                          injury: "", headshot: null, rank: p.rank, adp: null, proj: 0, vor: 0,
                          tier: 4, tierLabel: "Depth", bye: null, form: [], rookieLabel: null,
                        } as DraftBoardPlayer)
                      }
                      queued={false}
                      queueIndex={-1}
                      myTurn={yourTurn}
                      onQueueToggle={() => {}}
                      onDraft={() =>
                        yourTurn
                          ? void act(() =>
                              pickFn({ data: { roomId: room.id, claimKey, playerName: p.name } }),
                            )
                          : toast.error("Wait for your pick")
                      }
                    />
                  </li>
                );
              })}
              {listed.length === 0 && (
                <li className="py-6 text-center text-sm text-muted-foreground">
                  No players left matching that.
                </li>
              )}
            </ul>
          </section>

          <div className="space-y-4">
            <section className="panel p-4">
              <h2 className="text-sm font-bold uppercase tracking-widest text-muted-foreground">
                {mySlot ? `Your roster (${myPicks.length})` : "Spectating"}
              </h2>
              {mySlot ? (
                <>
                  <ul className="mt-2 space-y-1">
                    {lineup.starters.map((row, i) => (
                      <li
                        key={`${row.label}-${i}`}
                        className={cn(
                          "flex items-center gap-2 rounded-md px-2.5 py-1.5 text-sm",
                          row.pick ? "bg-surface-2" : "border border-dashed border-border",
                        )}
                      >
                        <span className="w-12 text-xs font-bold uppercase tracking-widest text-muted-foreground">
                          {row.label}
                        </span>
                        {row.pick ? (
                          <>
                            <span className="flex-1 truncate font-semibold">
                              {row.pick.player.name}
                            </span>
                            <span className="text-xs text-muted-foreground">R{row.pick.round}</span>
                          </>
                        ) : (
                          <span className="flex-1 text-xs text-muted-foreground">Empty</span>
                        )}
                      </li>
                    ))}
                  </ul>
                  {lineup.bench.length > 0 && (
                    <ul className="mt-2 space-y-1">
                      {lineup.bench.map((p) => (
                        <li
                          key={p.overall}
                          className="flex items-center gap-2 rounded-md bg-surface-2 px-2.5 py-1.5 text-sm"
                        >
                          <span className="w-12 text-xs text-muted-foreground">BN</span>
                          <span className="flex-1 truncate font-semibold">{p.player.name}</span>
                          <span className="text-xs text-muted-foreground">R{p.round}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </>
              ) : (
                <p className="mt-2 text-sm text-muted-foreground">
                  You joined after the draft started — watch it play out live.
                </p>
              )}
            </section>

            <section className="panel p-4">
              <h2 className="flex items-center gap-1.5 text-sm font-bold uppercase tracking-widest text-muted-foreground">
                <Zap className="h-3.5 w-3.5" /> Draft log
              </h2>
              <ul className="mt-2 max-h-80 space-y-1 overflow-y-auto pr-1">
                {[...picks].reverse().map((p) => (
                  <li
                    key={p.overall}
                    className={cn(
                      "flex items-center gap-2 rounded-md px-2.5 py-1.5 text-xs",
                      p.slot === mySlot ? "bg-primary/10" : "bg-surface-2",
                    )}
                  >
                    <span className="w-10 text-muted-foreground">
                      {p.round}.{String(((p.overall - 1) % room.team_count) + 1).padStart(2, "0")}
                    </span>
                    <span className="w-20 truncate text-muted-foreground">{p.team_name}</span>
                    <span className="flex-1 truncate font-semibold">{p.player_name}</span>
                    <span
                      className={cn(
                        "font-bold",
                        POS_COLORS[normalizePosition(p.position)] ?? "",
                      )}
                    >
                      {normalizePosition(p.position)}
                    </span>
                  </li>
                ))}
                {picks.length === 0 && (
                  <li className="py-3 text-sm text-muted-foreground">Waiting on the first pick…</li>
                )}
              </ul>
            </section>
          </div>
        </div>
      )}
    </>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <div className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
        {label}
      </div>
      {children}
    </div>
  );
}

function Chip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "rounded-md border px-2 py-1.5 text-xs font-semibold transition-colors",
        active ? "border-primary bg-primary/10" : "border-border bg-surface-2",
      )}
    >
      {children}
    </button>
  );
}

function NumberInput({
  value,
  min,
  max,
  onChange,
}: {
  value: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
}) {
  return (
    <Input
      type="number"
      value={value}
      min={min}
      max={max}
      className="w-24"
      onChange={(e) => onChange(Math.min(max, Math.max(min, Number(e.target.value) || min)))}
    />
  );
}
