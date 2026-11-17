import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, ChevronRight, Minus, Plus, Swords, Users, Zap } from "lucide-react";
import { toast } from "sonner";

import { APP_NAME } from "@/lib/app-config";
import { useAuth } from "@/lib/auth";
import { createRoom, joinRoom, myRoomsQuery, type RoomView } from "@/lib/games-rooms.functions";
import { listOpponents } from "@/lib/games-duel.functions";
import { GAME_SPORTS, type GameSport } from "@/lib/games/sports";
import { RACE_LABEL, recordLine, type RaceGame } from "@/lib/games/rooms";
import { GamesShell, SportPills, sfx } from "@/components/games/kit";
import { useGamesSport } from "@/components/games/sport-pref";

type PlayPick = "spin" | RaceGame;
const PICKS: Array<{ key: PlayPick; label: string; blurb: string }> = [
  { key: "spin", label: "Spin Draft", blurb: "Snake draft off random NFL team-seasons. Stats hidden." },
  { key: "mystery", label: "Mystery Player", blurb: "Same hidden player for everyone. Fewer guesses, then faster, wins." },
  { key: "higher", label: "Higher or Lower", blurb: "Same deck for everyone. Longest streak, then faster, wins." },
  { key: "grid", label: "Grid", blurb: "Same grid for everyone. Most squares, then faster, wins." },
];

export const Route = createFileRoute("/games/play")({
  validateSearch: (search: { kind?: string; code?: string }) => ({
    kind: search["kind"] === "spin" || search["kind"] === "mystery" || search["kind"] === "higher" || search["kind"] === "grid" ? (search["kind"] as PlayPick) : undefined,
    code: typeof search["code"] === "string" ? search["code"].slice(0, 12) : undefined,
  }),
  head: () => ({ meta: [{ title: `Multiplayer · Games | ${APP_NAME}` }, { name: "description", content: "Spin Draft and head-to-head daily games against friends, league mates or anyone." }] }),
  component: PlayHub,
});

function roomTitle(r: Pick<RoomView, "kind" | "config">) {
  return r.kind === "spin" ? "Spin Draft" : RACE_LABEL[(r.config.game ?? "mystery") as RaceGame];
}

function PlayHub() {
  const { user } = useAuth();
  const search = Route.useSearch();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [pick, setPick] = useState<PlayPick>(search.kind ?? "spin");
  const [sport, setSport] = useGamesSport();
  const [size, setSize] = useState(2);
  const [chosen, setChosen] = useState<string[]>([]);
  const [code, setCode] = useState(search.code ?? "");
  const rooms = useQuery({ ...myRoomsQuery(), enabled: Boolean(user), refetchInterval: 15_000 });
  const opponents = useQuery({ queryKey: ["games", "opponents"], queryFn: () => listOpponents(), enabled: Boolean(user), staleTime: 60_000 });
  const go = (id: string) => void navigate({ to: "/games/room/$id", params: { id } });
  const create = useMutation({
    mutationFn: (o: { quick?: boolean; invite?: string[] }) =>
      createRoom({ data: { kind: pick === "spin" ? "spin" : "race", sport: pick === "spin" ? "nfl" : sport, ...(pick === "spin" ? {} : { game: pick }), maxPlayers: size, invite: o.invite ?? [], quick: Boolean(o.quick) } }),
    onSuccess: (r) => { sfx("lock"); void qc.invalidateQueries({ queryKey: ["games", "rooms"] }); go(r.id); },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Couldn't start that"),
  });
  const join = useMutation({
    mutationFn: (o: { code?: string; id?: string }) => joinRoom({ data: o }),
    onSuccess: (r) => go(r.id),
    onError: (e) => toast.error(e instanceof Error ? e.message : "Couldn't join"),
  });

  if (!user)
    return (
      <GamesShell title="Multiplayer">
        <div className="g-panel mt-6 p-6 text-center">
          <Users className="mx-auto h-10 w-10 g-accent" />
          <p className="mt-2 g-title text-4xl g-chrome">Sign in to play people</p>
          <Link to="/login" className="g-btn mt-4 w-full">Sign in</Link>
        </div>
      </GamesShell>
    );

  const rec = rooms.data?.record;
  const list = rooms.data?.rooms ?? [];
  const invites = list.filter((r) => r.seat === null && r.status === "lobby");
  const mine = list.filter((r) => r.seat !== null);
  const toggle = (id: string) => setChosen((c) => (c.includes(id) ? c.filter((x) => x !== id) : c.length < size - 1 ? [...c, id] : c));

  return (
    <GamesShell title="Multiplayer">
      <section className="relative overflow-hidden rounded-[1.3rem] g-panel p-4 text-center">
        <div className="absolute inset-0 flex"><div className="flex-1 bg-[color:var(--ga)]/25" /><div className="flex-1 bg-[color:var(--gb)]/25" /></div>
        <div className="relative">
          <p className="g-title g-title-xl g-chrome">Multiplayer</p>
          {rec && (
            <p className="text-sm g-dim">
              1v1 record <b className="g-accent">{recordLine(rec)}</b>
              {rec.streak.kind && rec.streak.count > 1 ? ` · ${rec.streak.count}${rec.streak.kind} streak` : ""}
              {rec.rooms.played ? ` · Rooms ${rec.rooms.wins} wins / ${rec.rooms.played}` : ""}
            </p>
          )}
        </div>
      </section>

      <div className="mt-3 space-y-3">
        {invites.length > 0 && (
          <div className="g-panel p-3">
            <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] g-dim">Invites</p>
            <ul className="mt-2 space-y-1">
              {invites.map((r) => (
                <li key={r.id} className="flex items-center justify-between rounded-xl g-panel-2 px-3 py-2">
                  <span>
                    <span className="block text-[14px] font-bold">{roomTitle(r)}</span>
                    <span className="text-[11px] g-dim">From {r.players.find((p) => p.id === r.hostId)?.name ?? "a friend"} · {r.players.length}/{r.maxPlayers}</span>
                  </span>
                  <button type="button" className="g-btn !min-h-9 px-4" disabled={join.isPending} onClick={() => join.mutate({ id: r.id })}>Join</button>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2">
          {PICKS.map((p) => (
            <button key={p.key} type="button" onClick={() => { sfx("tap"); setPick(p.key); }} className={`rounded-2xl p-3 text-left ${pick === p.key ? "g-panel ring-2 ring-[color:var(--ga)]" : "g-panel-2"}`}>
              <span className="block g-title text-xl">{p.label}</span>
              <span className="mt-0.5 block text-[11px] leading-snug g-dim">{p.blurb}</span>
            </button>
          ))}
        </div>
        {pick !== "spin" && <SportPills sport={sport} sports={GAME_SPORTS} onPick={(s: GameSport) => setSport(s)} />}

        <div className="g-panel flex items-center justify-between p-3">
          <span>
            <span className="block font-display text-lg">{size === 2 ? "1v1" : `Room of ${size}`}</span>
            <span className="text-[11px] g-dim">{size === 2 ? "Starts when your opponent joins." : "Starts when it's full, or when you tap Start."}</span>
          </span>
          <span className="flex items-center gap-2">
            <button type="button" aria-label="Fewer" className="g-panel-2 flex h-9 w-9 items-center justify-center rounded-full" disabled={size <= 2} onClick={() => { setSize((n) => Math.max(2, n - 1)); setChosen((c) => c.slice(0, Math.max(0, size - 3))); }}><Minus className="h-4 w-4" /></button>
            <span className="w-6 text-center font-display text-2xl">{size}</span>
            <button type="button" aria-label="More" className="g-panel-2 flex h-9 w-9 items-center justify-center rounded-full" disabled={size >= 8} onClick={() => setSize((n) => Math.min(8, n + 1))}><Plus className="h-4 w-4" /></button>
          </span>
        </div>

        {size === 2 && (
          <>
            <button type="button" className="g-btn w-full" disabled={create.isPending} onClick={() => create.mutate({ quick: true })}><Zap className="h-5 w-5" /> Quick match</button>
            <p className="-mt-1 text-center text-[11px] g-dim">If nobody is waiting, yours waits for the next person.</p>
          </>
        )}

        <div className="g-panel p-3">
          <p className="flex items-center gap-1 text-[11px] font-extrabold uppercase tracking-[0.2em] g-dim">
            <Users className="h-3.5 w-3.5" /> {size === 2 ? "Challenge a friend or league mate" : `Invite up to ${size - 1}`}
          </p>
          <div className="mt-2 max-h-60 space-y-1 overflow-y-auto">
            {(opponents.data ?? []).length === 0 && <p className="text-[12px] g-dim">Follow friends back (or join a league) to invite them here. Or make a code below.</p>}
            {(opponents.data ?? []).map((o) => {
              const on = chosen.includes(o.id);
              return (
                <button key={o.id} type="button" disabled={create.isPending} onClick={() => (size === 2 ? create.mutate({ invite: [o.id] }) : toggle(o.id))} className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left ${on ? "g-panel ring-1 ring-[color:var(--ga)]" : "g-panel-2"}`}>
                  <span>
                    <span className="block text-[14px] font-bold">{o.name}</span>
                    <span className="text-[11px] g-dim">{o.via}</span>
                  </span>
                  {size === 2 ? <Swords className="h-4 w-4 g-accent" /> : on ? <Check className="h-4 w-4 g-accent" /> : <Plus className="h-4 w-4 g-dim" />}
                </button>
              );
            })}
          </div>
          {size > 2 && chosen.length > 0 && (
            <button type="button" className="g-btn mt-2 w-full" disabled={create.isPending} onClick={() => create.mutate({ invite: chosen })}>Invite {chosen.length} and open the room</button>
          )}
          <button type="button" className="g-btn-ghost mt-2 w-full" disabled={create.isPending} onClick={() => create.mutate({})}>Make a room code</button>
        </div>

        <div className="g-panel flex gap-2 p-3">
          <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="Room code" className="h-11 min-w-0 flex-1 rounded-xl g-panel-2 px-3 font-display text-xl tracking-widest" />
          <button type="button" className="g-btn !min-h-11" disabled={code.trim().length < 4 || join.isPending} onClick={() => join.mutate({ code: code.trim() })}>Join</button>
        </div>

        {mine.length > 0 && (
          <div className="g-panel p-3">
            <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] g-dim">Your games</p>
            <ul className="mt-2 space-y-1">
              {mine.map((r) => <RoomLine key={r.id} r={r} userId={user.id} />)}
            </ul>
          </div>
        )}

        {rec && rec.rivals.length > 0 && (
          <div className="g-panel p-3">
            <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] g-dim">Head to head</p>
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

function RoomLine({ r, userId }: { r: RoomView; userId: string }) {
  const rivals = r.players.filter((p) => p.id !== userId).map((p) => p.name);
  const label =
    r.status === "done" ? (r.winnerId === userId ? "Won" : r.winnerId ? "Lost" : "Tie")
    : r.status === "lobby" ? `Waiting · ${r.code}`
    : r.status === "expired" ? "Closed"
    : "Live";
  const tone = r.status === "done" ? (r.winnerId === userId ? "g-good" : r.winnerId ? "g-bad" : "g-dim") : r.status === "active" ? "g-accent" : "g-dim";
  return (
    <li>
      <Link to="/games/room/$id" params={{ id: r.id }} className="flex items-center justify-between rounded-xl g-panel-2 px-3 py-2">
        <span className="min-w-0">
          <span className="block truncate text-[14px] font-bold">{roomTitle(r)} · {rivals.length ? `vs ${rivals.slice(0, 3).join(", ")}${rivals.length > 3 ? ` +${rivals.length - 3}` : ""}` : "waiting"}</span>
          <span className="text-[11px] g-dim">{r.players.length}/{r.maxPlayers} players</span>
        </span>
        <span className={`flex shrink-0 items-center gap-1 font-display text-lg ${tone}`}>{label}<ChevronRight className="h-4 w-4" /></span>
      </Link>
    </li>
  );
}
