import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronRight, Lock, Swords, Users, Zap } from "lucide-react";
import { toast } from "sonner";

import { APP_NAME } from "@/lib/app-config";
import { useAuth } from "@/lib/auth";
import { createDuel, duelsQuery, joinDuel, listOpponents } from "@/lib/games-duel.functions";
import { gamesHomeQuery } from "@/lib/games.functions";
import { GAME_SPORTS, SPORT_GAMES, type GameSport } from "@/lib/games/sports";
import { unlocked } from "@/lib/games/rewards";
import { duelTurnSide } from "@/lib/games/duel-turn";
import { GamesShell, SportPills, sfx } from "@/components/games/kit";
import { useGamesSport } from "@/components/games/sport-pref";

export const Route = createFileRoute("/games/duel/")({
  validateSearch: (search: { code?: string }) => ({ code: typeof search["code"] === "string" ? search["code"].slice(0, 12) : undefined }),
  head: () => ({ meta: [{ title: `Build-a-Player 1v1 | ${APP_NAME}` }, { name: "description", content: "One wheel, two builders. Challenge a friend or a league mate." }] }),
  component: DuelHome,
});

function DuelHome() {
  const { user } = useAuth();
  const { code: linkCode } = Route.useSearch();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [sport, setSport] = useGamesSport();
  const [version, setVersion] = useState(SPORT_GAMES[sport].builders[0]?.key ?? "baller");
  const [ranked, setRanked] = useState(false);
  const [code, setCode] = useState(linkCode ?? "");
  const home = useQuery({ ...gamesHomeQuery(), enabled: Boolean(user) });
  const duels = useQuery({ ...duelsQuery(), enabled: Boolean(user), refetchInterval: 15_000 });
  const opponents = useQuery({ queryKey: ["games", "opponents"], queryFn: () => listOpponents(), enabled: Boolean(user), staleTime: 60_000 });
  const rankedOpen = unlocked("ranked", home.data?.level ?? 1);
  const builders = SPORT_GAMES[sport].builders;
  const v = builders.some((b) => b.key === version) ? version : (builders[0]?.key ?? "baller");
  const go = (id: string) => void navigate({ to: "/games/duel/$id", params: { id } });
  const create = useMutation({
    mutationFn: (opts: { opponent?: string; quick?: boolean }) => createDuel({ data: { sport, version: v, ranked: ranked && rankedOpen, quick: Boolean(opts.quick), ...(opts.opponent ? { opponent: opts.opponent } : {}) } }),
    onSuccess: (d) => {
      sfx("lock");
      void qc.invalidateQueries({ queryKey: ["games", "duels"] });
      go(d.id);
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Couldn't start a duel"),
  });
  const join = useMutation({
    mutationFn: () => joinDuel({ data: { code: code.trim() } }),
    onSuccess: (d) => go(d.id),
    onError: (e) => toast.error(e instanceof Error ? e.message : "Couldn't join"),
  });

  if (!user)
    return (
      <GamesShell title="1v1" game="duel">
        <div className="g-panel mt-6 p-6 text-center">
          <Swords className="mx-auto h-10 w-10 g-accent" />
          <p className="mt-2 g-title text-4xl g-chrome">Sign in for 1v1</p>
          <p className="mt-1 text-sm g-dim">Duels are played against real people, so they need an account.</p>
          <Link to="/login" className="g-btn mt-4 w-full">Sign in</Link>
        </div>
      </GamesShell>
    );

  const list = duels.data?.duels ?? [];
  return (
    <GamesShell title="1v1" game="duel">
      <section className="relative overflow-hidden rounded-[1.3rem] g-panel p-4 text-center">
        <div className="absolute inset-0 flex">
          <div className="flex-1 bg-[color:var(--ga)]/25" />
          <div className="flex-1 bg-[color:var(--gb)]/25" />
        </div>
        <div className="relative">
          <p className="g-title g-title-xl g-chrome">1v1</p>
          <p className="text-sm g-dim">One wheel. Two builders. {duels.data?.wins ?? 0} wins so far.</p>
        </div>
      </section>
      <div className="mt-3 space-y-3">
        <SportPills sport={sport} sports={GAME_SPORTS} onPick={(s: GameSport) => setSport(s)} />
        {builders.length > 1 && (
          <div className="flex gap-1">
            {builders.map((b) => (
              <button key={b.key} type="button" onClick={() => setVersion(b.key)} className={`h-9 flex-1 rounded-full text-[12px] font-extrabold uppercase ${v === b.key ? "g-btn !min-h-9 !rounded-full !text-base" : "g-panel-2"}`}>
                {b.label.replace("Build a ", "")}
              </button>
            ))}
          </div>
        )}
        <label className={`flex items-center justify-between g-panel-2 p-3 ${rankedOpen ? "" : "opacity-50"}`}>
          <span>
            <span className="flex items-center gap-1 font-display text-lg">{!rankedOpen && <Lock className="h-4 w-4" />} Ranked</span>
            <span className="text-[11px] g-dim">{rankedOpen ? "Counts on the 1v1 ladder." : "Unlocks at Level 10."}</span>
          </span>
          <input type="checkbox" disabled={!rankedOpen} checked={ranked} onChange={(e) => setRanked(e.target.checked)} className="h-6 w-6 accent-[color:var(--ga)]" />
        </label>
        <button type="button" className="g-btn w-full" disabled={create.isPending} onClick={() => create.mutate({ quick: true })}>
          <Zap className="h-5 w-5" /> Quick match
        </button>
        <p className="-mt-1 text-center text-[11px] g-dim">If nobody is waiting, your duel waits for the next person.</p>

        <div className="g-panel p-3">
          <p className="flex items-center gap-1 text-[11px] font-extrabold uppercase tracking-[0.2em] g-dim">
            <Users className="h-3.5 w-3.5" /> Challenge a friend or league mate
          </p>
          <div className="mt-2 max-h-56 space-y-1 overflow-y-auto">
            {(opponents.data ?? []).length === 0 && <p className="text-[12px] g-dim">Follow friends back (or join a league) to challenge them here.</p>}
            {(opponents.data ?? []).map((o) => (
              <button key={o.id} type="button" disabled={create.isPending} onClick={() => create.mutate({ opponent: o.id })} className="flex w-full items-center justify-between rounded-xl g-panel-2 px-3 py-2 text-left">
                <span>
                  <span className="block text-[14px] font-bold">{o.name}</span>
                  <span className="text-[11px] g-dim">{o.via}</span>
                </span>
                <Swords className="h-4 w-4 g-accent" />
              </button>
            ))}
          </div>
          <button type="button" className="g-btn-ghost mt-2 w-full" disabled={create.isPending} onClick={() => create.mutate({})}>
            Make an invite code
          </button>
        </div>

        <Link to="/games/play" search={{ kind: undefined, code: undefined }} className="flex items-center justify-between g-panel-2 p-3">
          <span>
            <span className="block font-display text-lg">More 1v1 games</span>
            <span className="text-[11px] g-dim">Spin Draft, Mystery Player, Higher or Lower and Grid head to head, plus rooms up to 8.</span>
          </span>
          <ChevronRight className="h-5 w-5 g-dim" />
        </Link>

        <div className="g-panel flex gap-2 p-3">
          <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="Invite code" className="h-11 flex-1 rounded-xl g-panel-2 px-3 font-display text-xl tracking-widest" />
          <button type="button" className="g-btn !min-h-11" disabled={code.trim().length < 4 || join.isPending} onClick={() => join.mutate()}>
            Join
          </button>
        </div>

        {list.length > 0 && (
          <div className="g-panel p-3">
            <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] g-dim">Your duels</p>
            <ul className="mt-2 space-y-1">
              {list.map((d) => {
                const myTurn = d.status === "active" && duelTurnSide(d.moves.length) === d.side;
                const label = d.status === "done" ? (d.winner === d.side ? "Won" : "Lost") : d.status === "waiting" ? `Waiting · ${d.code}` : myTurn ? "Your move" : "Their move";
                return (
                  <li key={d.id}>
                    <Link to="/games/duel/$id" params={{ id: d.id }} className="flex items-center justify-between rounded-xl g-panel-2 px-3 py-2">
                      <span>
                        <span className="block text-[14px] font-bold">vs {d.rival?.name ?? "—"}</span>
                        <span className="text-[11px] g-dim">
                          {SPORT_GAMES[d.sport]?.label ?? d.sport.toUpperCase()} · {SPORT_GAMES[d.sport].builders.find((b) => b.key === d.version)?.label ?? d.version}
                        </span>
                      </span>
                      <span className={`flex items-center gap-1 font-display text-lg ${myTurn ? "g-accent g-glow rounded-full px-2" : d.status === "done" ? (d.winner === d.side ? "g-good" : "g-bad") : "g-dim"}`}>
                        {label}
                        <ChevronRight className="h-4 w-4" />
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>
    </GamesShell>
  );
}
