import { useEffect, useState } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { lastScoresSport } from "@/lib/scores-sport";
import type { SportKey } from "@/lib/sports-config";
import { useQuery } from "@tanstack/react-query";
import { FlaskConical, Gamepad2, HeartPulse, Layers, Radio, Sparkles, Ticket, Trophy } from "lucide-react";
import { gamesDotQuery } from "@/lib/games/dot";
import { useAuth } from "@/lib/auth";
import { packBadgeQuery } from "@/lib/packs-queries";

import { usePredictEnabled } from "@/lib/predict-flag";
import { useActiveLeague } from "@/lib/active-league";

/** Full-width section switcher: Fantasy, Scores, Cards, Games, Lab, Status, Stubs (and Predict when on). Even tabs, icon + label. Cards shows a dot when today's free pack is waiting; Games when today's dailies are unplayed. */
export function WorldToggle() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const scores = pathname.startsWith("/live");
  const predict = pathname.startsWith("/predict");
  const stubs = pathname.startsWith("/stubs");
  const lab = pathname.startsWith("/lab");
  const status = pathname.startsWith("/status");
  const cards = pathname.startsWith("/cards");
  const games = pathname.startsWith("/games");
  const fantasy = !scores && !predict && !stubs && !lab && !status && !cards && !games;
  const { user } = useAuth();
  const badge = useQuery({ ...packBadgeQuery(), enabled: Boolean(user) });
  const packReady = Boolean(badge.data?.ready);
  const gamesDot = useQuery({ ...gamesDotQuery(), enabled: Boolean(user) && !games });
  const showPredict = usePredictEnabled();
  // Scores opens on the last sport you looked at, else your league's sport.
  const leagueSport = useActiveLeague().activeLeague?.sport ?? "nfl";
  const [lastSport, setLastSport] = useState<SportKey | null>(null);
  useEffect(() => setLastSport(lastScoresSport()), [pathname]);
  const scoresSport = lastSport ?? leagueSport;

  const base = "flex h-11 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-xl text-[10px] font-bold uppercase leading-none tracking-wide transition-colors";
  const off = "text-muted-foreground active:bg-surface-2";
  const on = "bg-primary/15 text-primary";
  const ic = "h-[18px] w-[18px]";

  return (
    <nav aria-label="Sections" className="flex w-full items-center gap-1">
      <Link to="/" aria-label="Fantasy" className={`${base} ${fantasy ? on : off}`}><Trophy className={ic} />Fantasy</Link>
      <Link to="/live" aria-label="Scores" search={{ sport: scoresSport, date: undefined, tab: "scores" as const }} className={`${base} ${scores ? on : off}`}><Radio className={ic} />Scores</Link>
      <Link to="/cards" search={{ view: "packs", u: undefined }} aria-label={packReady ? "Cards — free pack ready" : "Cards"} className={`${base} relative ${cards ? on : off}`}>
        <Layers className={ic} />Cards
        {packReady && !cards && <span aria-hidden className="absolute right-[22%] top-1 h-2 w-2 rounded-full bg-primary ring-2 ring-background animate-pulse" />}
      </Link>
      <Link to="/games" aria-label={gamesDot.data ? "Games — today's dailies are waiting" : "Games"} className={`${base} relative ${games ? "bg-games/15 text-games" : off}`}>
        <Gamepad2 className={ic} />Games
        {gamesDot.data && !games && <span aria-hidden className="absolute right-[22%] top-1 h-2 w-2 rounded-full bg-games ring-2 ring-background animate-pulse" />}
      </Link>
      <Link to="/lab" aria-label="Lab" className={`${base} ${lab ? "bg-lab/15 text-lab" : off}`}><FlaskConical className={ic} />Lab</Link>
      <Link to="/status" search={{ sport: "nfl", group: "status", player: undefined }} aria-label="Status" className={`${base} ${status ? "bg-destructive/15 text-destructive" : off}`}><HeartPulse className={ic} />Status</Link>
      <Link to="/stubs" aria-label="Stubs" className={`${base} ${stubs ? on : off}`}><Ticket className={ic} />Stubs</Link>
      {showPredict && <Link to="/predict" aria-label="Predict" className={`${base} ${predict ? on : off}`}><Sparkles className={ic} />Predict</Link>}
    </nav>
  );
}
