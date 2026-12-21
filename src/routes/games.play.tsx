import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, ChevronRight, Minus, Plus, Swords, Users, Zap } from "lucide-react";
import { toast } from "sonner";

import { APP_NAME } from "@/lib/app-config";
import { useAuth } from "@/lib/auth";
import { createRoom, joinRoom, myRoomsQuery, type RoomView } from "@/lib/games-rooms.functions";
import { createDuel, duelsQuery, joinDuel, listOpponents, type DuelView } from "@/lib/games-duel.functions";
import { GAME_SPORTS, SPORT_GAMES, type GameSport } from "@/lib/games/sports";
import { unlocked } from "@/lib/games/rewards";
import { duelTurnSide } from "@/lib/games/duel-turn";
import { RACE_LABEL, recordLine, type RaceGame } from "@/lib/games/rooms";
import { GamesShell, SportPills, sfx, rememberReturn } from "@/components/games/kit";
import { useGamesSport } from "@/components/games/sport-pref";
import { LadderCard } from "@/components/games/versus";

type PlayPick = "spin" | "builder" | "showdown" | RaceGame;
const PICKS: Array<{ key: PlayPick; label: string; blurb: string; time: string }> = [
  { key: "showdown", label: "Stat Showdown", blurb: "Five player cards each. Lay one face down, call a stat, higher number takes the round. First to three.", time: "New · 2 min" },
  { key: "mystery", label: "Mystery Player", blurb: "Same hidden player. Fewer guesses wins, then speed.", time: "90 sec" },
  { key: "higher", label: "Higher or Lower", blurb: "Same deck. Longest streak wins, then speed.", time: "90 sec" },
  { key: "grid", label: "Grid", blurb: "Same grid. Most squares wins, then speed.", time: "3 min" },
  { key: "path", label: "Career Path", blurb: "Name the player from his teams. Fewer misses wins, then speed.", time: "90 sec" },
  { key: "rank", label: "Blind Rank", blurb: "Rank five players without seeing who's next. Closest order wins.", time: "90 sec" },
  { key: "match", label: "Stat Match", blurb: "Match six players to their numbers. Most right wins, then speed.", time: "90 sec" },
  { key: "chain", label: "Chain", blurb: "Link two players through teammates. Shortest chain wins, then speed.", time: "2 min" },
  { key: "builder", label: "Build-a-Player", blurb: "One wheel, two builders, then a seven-game series.", time: "Turns" },
  { key: "spin", label: "Spin Draft", blurb: "Snake draft off random NFL team-seasons. Stats hidden.", time: "5 min" },
];
const isPick = (k: unknown): k is PlayPick => PICKS.some((p) => p.key === k);

export const Route = createFileRoute("/games/play")({
  validateSearch: (search: { kind?: string; code?: string }) => ({
    kind: isPick(search["kind"]) ? search["kind"] : undefined,
    code: typeof search["code"] === "string" ? search["code"].slice(0, 12) : undefined,
  }),
  head: () => ({ meta: [{ title: `Versus · Games | ${APP_NAME}` }, { name: "description", content: "1v1 against friends, league mates or anyone: one screen for every head-to-head game, with a ladder." }] }),
  component: PlayHub,
});

function roomTitle(r: Pick<RoomView, "kind" | "config">) {
  return r.kind === "spin" ? "Spin Draft" : r.kind === "showdown" ? "Stat Showdown" : RACE_LABEL[(r.config.game ?? "mystery") as RaceGame];
}

/** One line in "Your matches": rooms and Build-a-Player duels together, what needs you first. */
interface MatchLine {
  key: string;
  title: string;
  sub: string;
  label: string;
  tone: string;
  /** 0 = needs you now, 1 = live or waiting, 2 = finished. */
  rank: number;
  at: string;
  room?: string;
  duel?: string;
}

function roomLine(r: RoomView, userId: string): MatchLine {
  const rivals = r.players.filter((p) => p.id !== userId).map((p) => p.name);
  const posted = Boolean(r.config.solo) && r.players.length === 1;
  const myEntry = r.kind === "race" && (r.actions as Array<{ by: number }>).some((e) => e.by === r.seat);
  const acts = r.actions as Array<{ by: number; t?: string }>;
  const sdLast = acts[acts.length - 1];
  // Stat Showdown: it's on me when a call is waiting, when I'm the one to call, or (mid-round) never while my own call is out.
  const sdMine = r.kind === "showdown" && (Boolean(r.pendingCall) || (sdLast?.t !== "call" && Math.floor(acts.length / 2) % 2 === r.seat));
  const needsMe = r.status === "active" && (r.kind === "race" ? !myEntry : r.kind === "showdown" ? sdMine : true);
  const label =
    r.status === "done" ? (r.winnerId === userId ? "Won" : r.winnerId ? "Lost" : "Tie")
    : r.status === "lobby" ? `Waiting · ${r.code}`
    : r.status === "expired" ? "Closed"
    : posted && myEntry ? "Run posted"
    : needsMe ? "Play" : "Live";
  const tone = r.status === "done" ? (r.winnerId === userId ? "g-good" : r.winnerId ? "g-bad" : "g-dim") : needsMe ? "g-accent" : "g-dim";
  return {
    key: `r${r.id}`,
    title: `${roomTitle(r)}${rivals.length ? ` · vs ${rivals.slice(0, 3).join(", ")}${rivals.length > 3 ? ` +${rivals.length - 3}` : ""}` : ""}`,
    sub: posted ? "Waiting for a challenger" : r.maxPlayers === 2 ? `1v1${r.config.bestOf && !r.config.ghost ? " · best of 3" : ""}${r.config.ranked ? " · Ranked" : ""}${r.config.ghost ? " · posted run" : ""}` : `${r.players.length}/${r.maxPlayers} players`,
    label,
    tone,
    rank: r.status === "done" || r.status === "expired" ? 2 : needsMe ? 0 : 1,
    at: r.updatedAt,
    room: r.id,
  };
}

function duelLine(d: DuelView): MatchLine {
  const myTurn = d.status === "active" && duelTurnSide(d.moves.length) === d.side;
  return {
    key: `d${d.id}`,
    title: `Build-a-Player · vs ${d.rival?.name ?? "anyone"}`,
    sub: `${SPORT_GAMES[d.sport]?.label ?? d.sport.toUpperCase()}${d.ranked ? " · Ranked" : ""}`,
    label: d.status === "done" ? (d.winner === d.side ? "Won" : "Lost") : d.status === "waiting" ? `Waiting · ${d.code}` : d.status === "expired" ? "Closed" : myTurn ? "Your move" : "Their move",
    tone: myTurn ? "g-accent" : d.status === "done" ? (d.winner === d.side ? "g-good" : "g-bad") : "g-dim",
    rank: d.status === "done" || d.status === "expired" ? 2 : myTurn ? 0 : 1,
    at: d.updatedAt,
    duel: d.id,
  };
}

function PlayHub() {
  const { user } = useAuth();
  const search = Route.useSearch();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [pick, setPick] = useState<PlayPick>(search.kind ?? "showdown");
  const [sport, setSport] = useGamesSport();
  const [size, setSize] = useState(2);
  const [chosen, setChosen] = useState<string[]>([]);
  const [code, setCode] = useState(search.code ?? "");
  const [panel, setPanel] = useState<"none" | "people">("none");
  const [showAll, setShowAll] = useState(false);
  const rooms = useQuery({ ...myRoomsQuery(), enabled: Boolean(user), refetchInterval: 15_000 });
  const duels = useQuery({ ...duelsQuery(), enabled: Boolean(user), refetchInterval: 15_000 });
  const opponents = useQuery({ queryKey: ["games", "opponents"], queryFn: () => listOpponents(), enabled: Boolean(user) && panel === "people", staleTime: 60_000 });
  const builders = SPORT_GAMES[sport].builders;
  const [version, setVersion] = useState(builders[0]?.key ?? "baller");
  const v = builders.some((b) => b.key === version) ? version : (builders[0]?.key ?? "baller");
  const level = rooms.data?.level ?? 1;
  const rankedOpen = unlocked("ranked", level);
  const isBuilder = pick === "builder";
  const duo = isBuilder || pick === "showdown" || size === 2;
  const goRoom = (id: string) => void navigate({ to: "/games/room/$id", params: { id } });
  const goDuel = (id: string) => void navigate({ to: "/games/duel/$id", params: { id } });
  const fail = (fallback: string) => (e: unknown) => toast.error(e instanceof Error ? e.message : fallback);
  const create = useMutation({
    mutationFn: async (o: { quick?: boolean; invite?: string[] }) => {
      if (isBuilder) {
        const d = await createDuel({ data: { sport, version: v, ranked: Boolean(o.quick) && rankedOpen, quick: Boolean(o.quick), ...(o.invite?.[0] ? { opponent: o.invite[0] } : {}) } });
        return { duel: d.id };
      }
      const r = await createRoom({ data: { kind: pick === "spin" ? "spin" : pick === "showdown" ? "showdown" : "race", sport: pick === "spin" ? "nfl" : sport, ...(pick === "spin" || pick === "showdown" ? {} : { game: pick as RaceGame }), maxPlayers: pick === "showdown" ? 2 : size, invite: o.invite ?? [], quick: Boolean(o.quick) } });
      return { room: r.id };
    },
    onSuccess: (r) => {
      sfx("lock");
      void qc.invalidateQueries({ queryKey: ["games", "rooms"] });
      void qc.invalidateQueries({ queryKey: ["games", "duels"] });
      if ("duel" in r && r.duel) goDuel(r.duel); else if ("room" in r && r.room) goRoom(r.room);
    },
    onError: fail("Couldn't start that"),
  });
  // One code box: room codes first, then Build-a-Player invite codes.
  const join = useMutation({
    mutationFn: async (o: { code?: string; id?: string }) => {
      if (o.id) return { room: (await joinRoom({ data: { id: o.id } })).id };
      try {
        return { room: (await joinRoom({ data: { code: o.code ?? "" } })).id };
      } catch (e) {
        if (!(e instanceof Error) || !/No game with that code/i.test(e.message)) throw e;
        return { duel: (await joinDuel({ data: { code: o.code ?? "" } })).id };
      }
    },
    onSuccess: (r) => { if ("duel" in r && r.duel) goDuel(r.duel); else if ("room" in r && r.room) goRoom(r.room); },
    onError: fail("Couldn't join"),
  });

  if (!user)
    return (
      <GamesShell title="Versus" game="duel">
        <div className="g-panel g-felt mt-6 p-6 text-center">
          <Swords className="mx-auto h-10 w-10 g-accent" />
          <p className="mt-2 g-title text-4xl g-chrome">Sign in to play people</p>
          <p className="mt-1 text-sm g-dim">1v1 is played against real people, so it needs an account.</p>
          <Link to="/login" onClick={rememberReturn} className="g-btn mt-4 w-full">Sign in</Link>
        </div>
      </GamesShell>
    );

  const rec = rooms.data?.record;
  const list = rooms.data?.rooms ?? [];
  const invites = list.filter((r) => r.seat === null && r.status === "lobby");
  const lines = [...list.filter((r) => r.seat !== null && !(r.status === "done" && r.result?.series && !r.result.series.final)).map((r) => roomLine(r, user.id)), ...(duels.data?.duels ?? []).map(duelLine)].sort((a, b) => a.rank - b.rank || b.at.localeCompare(a.at));
  const open = lines.filter((l) => l.rank < 2);
  const shown = showAll ? lines : [...open, ...lines.filter((l) => l.rank === 2).slice(0, Math.max(0, 3 - open.length))];
  const toggle = (id: string) => setChosen((c) => (c.includes(id) ? c.filter((x) => x !== id) : c.length < size - 1 ? [...c, id] : c));
  const picked = PICKS.find((p) => p.key === pick)!;

  return (
    <GamesShell title="Versus" game="duel">
      {rooms.data?.ladder && <LadderCard ladder={rooms.data.ladder} open={rankedOpen} record={rec ? `${recordLine(rec)}${rec.streak.kind && rec.streak.count > 1 ? ` · ${rec.streak.count}${rec.streak.kind} streak` : ""}` : undefined} />}

      <div className="mt-3 space-y-3">
        {invites.length > 0 && (
          <div className="g-panel p-3 g-glow">
            <p className="g-label">Invites</p>
            <ul className="mt-2 space-y-1">
              {invites.map((r) => (
                <li key={r.id} className="flex items-center justify-between rounded-xl g-panel-2 px-3 py-2">
                  <span>
                    <span className="block text-[14px] font-bold">{roomTitle(r)}</span>
                    <span className="text-[11px] g-dim">From {r.players.find((p) => p.id === r.hostId)?.name ?? "a friend"} · {r.players.length}/{r.maxPlayers}</span>
                  </span>
                  <button type="button" className="g-btn !min-h-9 px-4 !text-base" disabled={join.isPending} onClick={() => join.mutate({ id: r.id })}>Join</button>
                </li>
              ))}
            </ul>
          </div>
        )}

        {shown.length > 0 && (
          <div className="g-panel p-3">
            <div className="flex items-center justify-between">
              <p className="g-label">Your matches</p>
              {lines.length > shown.length || showAll ? <button type="button" className="text-[11px] font-bold uppercase tracking-wider g-accent" onClick={() => setShowAll((x) => !x)}>{showAll ? "Show less" : `All ${lines.length}`}</button> : null}
            </div>
            <ul className="mt-2 space-y-1">
              {shown.map((l) => {
                const inner = (
                  <>
                    <span className="min-w-0">
                      <span className="block truncate text-[14px] font-bold">{l.title}</span>
                      <span className="text-[11px] g-dim">{l.sub}</span>
                    </span>
                    <span className={`flex shrink-0 items-center gap-1 font-display text-lg ${l.tone} ${l.rank === 0 ? "g-glow rounded-full px-2" : ""}`}>{l.label}<ChevronRight className="h-4 w-4" /></span>
                  </>
                );
                const cls = "flex items-center justify-between gap-2 rounded-xl g-panel-2 px-3 py-2";
                return (
                  <li key={l.key}>
                    {l.room ? <Link to="/games/room/$id" params={{ id: l.room }} className={cls}>{inner}</Link> : <Link to="/games/duel/$id" params={{ id: l.duel ?? "" }} className={cls}>{inner}</Link>}
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        <section className="g-panel g-felt p-3">
          <p className="g-label">Pick a game</p>
          <div className="-mx-3 mt-2 flex snap-x gap-2 overflow-x-auto px-3 pb-1" data-no-pull>
            {PICKS.map((p) => (
              <button key={p.key} type="button" aria-pressed={pick === p.key} onClick={() => { sfx("tap"); setPick(p.key); if (p.key === "builder" || p.key === "showdown") setSize(2); }} className={`g-table-card w-[9.5rem] shrink-0 snap-start text-left ${pick === p.key ? "is-on" : ""}`}>
                <span className="block g-title text-[1.35rem] leading-[0.95]">{p.label}</span>
                <span className="mt-1 block text-[10px] font-extrabold uppercase tracking-wider g-accent">{p.time}</span>
              </button>
            ))}
          </div>
          <p className="mt-2 text-[12px] g-dim">{picked.blurb}</p>
          {pick !== "spin" && <div className="mt-2"><SportPills sport={sport} sports={GAME_SPORTS} onPick={(s: GameSport) => setSport(s)} /></div>}
          {isBuilder && builders.length > 1 && (
            <div className="mt-2 flex gap-1">
              {builders.map((b) => (
                <button key={b.key} type="button" onClick={() => setVersion(b.key)} className={`h-9 flex-1 rounded-full text-[12px] font-extrabold uppercase ${v === b.key ? "g-btn !min-h-9 !rounded-full !text-base" : "g-panel-2"}`}>{b.label.replace("Build a ", "")}</button>
              ))}
            </div>
          )}

          <button type="button" className="g-btn g-btn-xl mt-3 w-full" disabled={create.isPending || !duo} onClick={() => create.mutate({ quick: true })}><Zap className="h-6 w-6" /> Play now</button>
          <p className="mt-1.5 text-center text-[11px] g-dim">
            {!duo ? "Play now is 1v1. Set the room back to 2, or invite people below."
              : isBuilder ? `Pairs you with the next player${rankedOpen ? " · Ranked" : ""}. Turns can be taken any time.`
              : pick === "showdown" ? `Pairs you with the next player${rankedOpen ? " · Ranked" : ""}. Play it live or a move at a time.`
              : pick === "spin" ? `Pairs you with the next player${rankedOpen ? " · Ranked" : ""}.`
              : `Best of three against a live player. If nobody's here in 20 seconds you play one round against a posted run, or post yours${rankedOpen ? " · Ranked" : ""}.`}
          </p>

          <div className="mt-3 grid grid-cols-2 gap-2">
            <button type="button" className={`g-btn-ghost ${panel === "people" ? "ring-1 ring-[color:var(--ga)]" : ""}`} onClick={() => setPanel((x) => (x === "people" ? "none" : "people"))}><Users className="h-4 w-4" /> Challenge</button>
            <button type="button" className="g-btn-ghost" disabled={create.isPending} onClick={() => create.mutate({})}>Get a code</button>
          </div>

          {panel === "people" && (
            <div className="mt-2 g-rise">
              {!isBuilder && pick !== "showdown" && (
                <div className="mb-2 flex items-center justify-between rounded-xl g-panel-2 px-3 py-2">
                  <span className="text-[13px] font-bold">{size === 2 ? "1v1" : `Room of ${size}`}</span>
                  <span className="flex items-center gap-2">
                    <button type="button" aria-label="Fewer" className="g-panel-2 flex h-8 w-8 items-center justify-center rounded-full" disabled={size <= 2} onClick={() => { setSize((n) => Math.max(2, n - 1)); setChosen((c) => c.slice(0, Math.max(0, size - 3))); }}><Minus className="h-4 w-4" /></button>
                    <span className="w-5 text-center font-display text-xl">{size}</span>
                    <button type="button" aria-label="More" className="g-panel-2 flex h-8 w-8 items-center justify-center rounded-full" disabled={size >= 8} onClick={() => setSize((n) => Math.min(8, n + 1))}><Plus className="h-4 w-4" /></button>
                  </span>
                </div>
              )}
              <div className="space-y-1">
                {opponents.isLoading && <p className="text-[12px] g-dim">Loading your friends and league mates…</p>}
                {!opponents.isLoading && (opponents.data ?? []).length === 0 && <p className="text-[12px] g-dim">Follow friends back or join a league to challenge them here. Or get a code and send it.</p>}
                {(opponents.data ?? []).map((o) => {
                  const on = chosen.includes(o.id);
                  return (
                    <div key={o.id} className={`flex items-center justify-between rounded-xl px-3 py-2 ${on ? "g-panel ring-1 ring-[color:var(--ga)]" : "g-panel-2"}`}>
                      <span className="min-w-0">
                        <span className="block truncate text-[14px] font-bold">{o.name}</span>
                        <span className="text-[11px] g-dim">{o.via}</span>
                      </span>
                      <button type="button" aria-label={duo ? `Challenge ${o.name}` : on ? `Remove ${o.name}` : `Add ${o.name}`} disabled={create.isPending} onClick={() => (duo ? create.mutate({ invite: [o.id] }) : toggle(o.id))} className="g-round-btn">
                        {duo ? <Swords className="h-4 w-4" /> : on ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                      </button>
                    </div>
                  );
                })}
              </div>
              {!duo && chosen.length > 0 && (
                <button type="button" className="g-btn mt-2 w-full" disabled={create.isPending} onClick={() => create.mutate({ invite: chosen })}>Invite {chosen.length} and open the room</button>
              )}
            </div>
          )}
        </section>

        <div className="g-panel flex gap-2 p-3">
          <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="Enter a code" aria-label="Game code" className="h-11 min-w-0 flex-1 rounded-xl g-panel-2 px-3 font-display text-xl tracking-widest" />
          <button type="button" className="g-btn !min-h-11" disabled={code.trim().length < 4 || join.isPending} onClick={() => join.mutate({ code: code.trim() })}>Join</button>
        </div>

        {rec && rec.rivals.length > 0 && (
          <div className="g-panel p-3">
            <p className="g-label">Head to head</p>
            <ul className="mt-2 space-y-1">
              {rec.rivals.map((r) => (
                <li key={r.id} className="flex items-center justify-between rounded-xl g-panel-2 px-3 py-2">
                  <span className="text-[14px] font-bold">{r.name}</span>
                  <span className={`font-display text-lg ${r.wins > r.losses ? "g-good" : r.wins < r.losses ? "g-bad" : "g-dim"}`}>{recordLine(r)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </GamesShell>
  );
}
