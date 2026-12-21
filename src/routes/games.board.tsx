import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Crown, Medal } from "lucide-react";

import { APP_NAME } from "@/lib/app-config";
import { useAuth } from "@/lib/auth";
import { gamesHomeQuery, getLeaderboard } from "@/lib/games.functions";
import { DAILY_GAMES, GAME_SPORTS, isGameKey, isGameSport, type GameKey, type GameSport } from "@/lib/games/sports";
import { GamesShell, SportPills, rememberReturn, sfx } from "@/components/games/kit";
import { gameTitle } from "@/components/games/covers";

export const Route = createFileRoute("/games/board")({
  validateSearch: (s: { sport?: string; game?: string }) => ({
    sport: isGameSport(s["sport"]) ? (s["sport"] as GameSport) : ("nba" as GameSport),
    game: isGameKey(s["game"]) && s["game"] !== "duel" ? (s["game"] as GameKey) : ("perfect" as GameKey),
  }),
  head: () => ({ meta: [{ title: `Games leaderboards | ${APP_NAME}` }] }),
  component: Board,
});

const BOARD_GAMES: GameKey[] = [...DAILY_GAMES, "builder"];

function Board() {
  const { sport, game } = Route.useSearch();
  const navigate = Route.useNavigate();
  const { user } = useAuth();
  const [period, setPeriod] = useState<"today" | "week" | "all">(game === "builder" ? "all" : "today");
  const [scope, setScope] = useState("everyone");
  const home = useQuery({ ...gamesHomeQuery(), enabled: Boolean(user) });
  const q = useQuery({
    queryKey: ["games", "board", sport, game, period, scope],
    queryFn: () => getLeaderboard({ data: { sport, game, period: game === "builder" ? "all" : period, scope } }),
    enabled: Boolean(user),
    staleTime: 30_000,
  });
  return (
    <GamesShell title="Leaderboards" game={game}>
      {!user ? (
        <div className="g-panel mt-4 p-5 text-center">
          <p className="g-title text-3xl g-accent">Leaderboards</p>
          <p className="mt-1 text-[13px] leading-snug g-dim">Today, this week and all time, for every daily. See where you rank against everyone, your friends and your leagues.</p>
          <Link
            to="/login"
            onClick={rememberReturn}
            className="g-btn mt-4 w-full"
          >
            Sign in to see leaderboards
          </Link>
          <Link to="/games" className="g-btn-ghost mt-2 w-full">
            Play without an account
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          <SportPills sport={sport} sports={GAME_SPORTS} onPick={(s) => void navigate({ search: { sport: s, game }, replace: true })} />
          <div className="-mx-3 flex gap-1 overflow-x-auto px-3">
            {BOARD_GAMES.map((g) => (
              <button key={g} type="button" onClick={() => void navigate({ search: { sport, game: g }, replace: true })} className={`h-8 shrink-0 rounded-full px-3 text-[12px] font-extrabold uppercase ${game === g ? "g-btn !min-h-8 !rounded-full !text-base" : "g-panel-2"}`}>
                {gameTitle(g, sport)}
              </button>
            ))}
          </div>
          {game !== "builder" && (
            <div className="grid grid-cols-3 gap-1 rounded-full p-1 g-panel-2">
              {(["today", "week", "all"] as const).map((p) => (
                <button key={p} type="button" onClick={() => setPeriod(p)} className={`h-8 rounded-full text-[12px] font-extrabold uppercase ${period === p ? "g-btn !min-h-8 !rounded-full !text-base" : "g-dim"}`}>
                  {p === "today" ? "Today" : p === "week" ? "7 days" : "All time"}
                </button>
              ))}
            </div>
          )}
          <div className="-mx-3 flex gap-1 overflow-x-auto px-3">
            {[{ id: "everyone", name: "Everyone" }, { id: "friends", name: "Friends" }, ...(home.data?.leagues ?? []).map((l) => ({ id: `league:${l.id}`, name: l.name }))].map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  sfx("tap");
                  setScope(s.id);
                }}
                className={`h-8 shrink-0 rounded-full px-3 text-[12px] font-bold ${scope === s.id ? "g-btn !min-h-8 !rounded-full !text-base" : "g-panel-2"}`}
              >
                {s.name}
              </button>
            ))}
          </div>
          <p className="px-1 text-[11px] g-dim">
            {game === "builder" ? "Best build overall." : period === "today" ? "Today's daily, best score." : period === "week" ? "Daily scores added up over 7 days." : "Best single run, daily or Unlimited."}
          </p>
          <div className="g-panel overflow-hidden">
            {q.isLoading && <p className="p-4 text-center g-dim">Loading…</p>}
            {q.data && q.data.rows.length === 0 && <p className="p-4 text-center g-dim">Nobody yet. Be first.</p>}
            <ol>
              {(q.data?.rows ?? []).map((r) => (
                <li key={r.userId} className={`flex items-center gap-3 border-b border-[color:var(--g-line)] px-3 py-2.5 last:border-0 ${r.me ? "bg-[color:var(--ga)]/15" : ""}`}>
                  <span className="w-8 text-center font-display text-2xl">
                    {r.rank === 1 ? <Crown className="mx-auto h-5 w-5 g-accent" /> : r.rank <= 3 ? <Medal className="mx-auto h-5 w-5 g-accent-2" /> : r.rank}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14px] font-bold">{r.name}</span>
                    {r.username && <span className="text-[11px] g-dim">@{r.username}</span>}
                  </span>
                  <span className="font-display text-xl g-accent">{r.line || r.score}</span>
                </li>
              ))}
            </ol>
            {q.data?.me && !q.data.rows.some((r) => r.me) && (
              <div className="flex items-center gap-3 border-t-2 border-[color:var(--ga)] bg-[color:var(--ga)]/15 px-3 py-2.5">
                <span className="w-8 text-center font-display text-xl">{q.data.me.rank}</span>
                <span className="flex-1 text-[14px] font-bold">You</span>
                <span className="font-display text-xl g-accent">{q.data.me.line || q.data.me.score}</span>
              </div>
            )}
          </div>
          {q.data && <p className="text-center text-[11px] g-dim">{q.data.total} players</p>}
        </div>
      )}
    </GamesShell>
  );
}
