import { useEffect, useState } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { lastScoresSport } from "@/lib/scores-sport";
import type { SportKey } from "@/lib/sports-config";
import { useQuery } from "@tanstack/react-query";
import { FlaskConical, Gamepad2, Hammer, HeartPulse, Layers, Radio, Sparkles, Ticket, Trophy } from "lucide-react";
import { gamesDotQuery } from "@/lib/games/dot";
import { useAuth } from "@/lib/auth";
import { packBadgeQuery } from "@/lib/packs-queries";

import { useRebuildAccess } from "@/lib/rebuild-flag";
import { usePredictEnabled } from "@/lib/predict-flag";
import { useActiveLeague } from "@/lib/active-league";
import { inSection, useSpotJump } from "@/components/spot-link";

/** Full-width section switcher: Fantasy, Scores, Cards, Games (Rebuild for whoever can open it), Lab, Status, Stubs (and Predict when on). Even tabs, icon + label. Cards shows a dot when today's free pack is waiting; Games when today's dailies are unplayed. */
export function WorldToggle({ vertical = false }: { vertical?: boolean } = {}) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const scores = pathname.startsWith("/live");
  const predict = pathname.startsWith("/predict");
  const stubs = pathname.startsWith("/stubs");
  const lab = pathname.startsWith("/lab");
  const status = pathname.startsWith("/status");
  const cards = pathname.startsWith("/cards");
  const games = pathname.startsWith("/games");
  const rebuild = pathname.startsWith("/rebuild");
  // Whoever can open Rebuild (everyone after launch) gets it in the Games spot; the games move to Levels.
  const showRebuild = useRebuildAccess().allowed;
  const fantasy = !scores && !predict && !stubs && !lab && !status && !cards && !games && !rebuild && !(showRebuild && pathname.startsWith("/points"));
  const { user } = useAuth();
  const badge = useQuery({ ...packBadgeQuery(), enabled: Boolean(user) });
  const packReady = Boolean(badge.data?.ready);
  const gamesDot = useQuery({ ...gamesDotQuery(), enabled: Boolean(user) && !games && !showRebuild });
  const showPredict = usePredictEnabled();
  // Scores opens on the last sport you looked at, else your league's sport.
  const leagueSport = useActiveLeague().activeLeague?.sport ?? "nfl";
  const [lastSport, setLastSport] = useState<SportKey | null>(null);
  useEffect(() => setLastSport(lastScoresSport()), [pathname]);
  const scoresSport = lastSport ?? leagueSport;
  // Each section re-opens on the screen you last had there; tapping the one you're in goes to its home.
  const jump = useSpotJump();

  // vertical = the computer-only left rail; the default is the phone's tab row.
  const base = vertical
    ? "desk-hover flex h-10 w-full items-center gap-3 rounded-lg px-3 text-[13px] font-semibold leading-none transition-colors"
    : "flex h-11 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-xl text-[10px] font-bold uppercase leading-none tracking-wide transition-colors";
  const off = vertical ? "text-muted-foreground" : "text-muted-foreground active:bg-surface-2";
  const on = "bg-primary/15 text-primary";
  const ic = vertical ? "h-[18px] w-[18px] shrink-0" : "h-[18px] w-[18px]";
  const dot = vertical ? "right-3 top-1/2 -translate-y-1/2" : "right-[22%] top-1";

  return (
    <nav aria-label="Sections" className={vertical ? "flex w-full flex-col gap-0.5" : "flex w-full items-center gap-1"}>
      <Link onClick={(e) => jump(e, inSection("fantasy"), "/")} to="/" aria-label="Fantasy" className={`${base} ${fantasy ? on : off}`}><Trophy className={ic} />Fantasy</Link>
      <Link onClick={(e) => jump(e, inSection("scores"), "/live")} to="/live" aria-label="Scores" search={{ sport: scoresSport, date: undefined, tab: "scores" as const }} className={`${base} ${scores ? on : off}`}><Radio className={ic} />Scores</Link>
      <Link onClick={(e) => jump(e, inSection("cards"), "/cards")} to="/cards" search={{ view: "packs", u: undefined }} aria-label={packReady ? "Cards — free pack ready" : "Cards"} className={`${base} relative ${cards ? on : off}`}>
        <Layers className={ic} />Cards
        {packReady && !cards && <span aria-hidden className={`absolute ${dot} h-2 w-2 rounded-full bg-primary ring-2 ring-background animate-pulse`} />}
      </Link>
      {showRebuild ? (
        <Link onClick={(e) => jump(e, inSection("rebuild"), "/rebuild")} to="/rebuild" aria-label="Rebuild" className={`${base} ${rebuild ? on : off}`}><Hammer className={ic} />Rebuild</Link>
      ) : (
        <Link onClick={(e) => jump(e, inSection("games"), "/games")} to="/games" aria-label={gamesDot.data ? "Games — today's dailies are waiting" : "Games"} className={`${base} relative ${games ? "bg-games/15 text-games" : off}`}>
          <Gamepad2 className={ic} />Games
          {gamesDot.data && !games && <span aria-hidden className={`absolute ${dot} h-2 w-2 rounded-full bg-games ring-2 ring-background animate-pulse`} />}
        </Link>
      )}
      <Link onClick={(e) => jump(e, inSection("lab"), "/lab")} to="/lab" aria-label="Lab" className={`${base} ${lab ? "bg-lab/15 text-lab" : off}`}><FlaskConical className={ic} />Lab</Link>
      <Link onClick={(e) => jump(e, inSection("status"), "/status")} to="/status" search={{ sport: "nfl", group: "status", player: undefined }} aria-label="Status" className={`${base} ${status ? "bg-destructive/15 text-destructive" : off}`}><HeartPulse className={ic} />Status</Link>
      <Link onClick={(e) => jump(e, inSection("stubs"), "/stubs")} to="/stubs" aria-label="Stubs" className={`${base} ${stubs ? on : off}`}><Ticket className={ic} />Stubs</Link>
      {showPredict && <Link onClick={(e) => jump(e, inSection("predict"), "/predict")} to="/predict" aria-label="Predict" className={`${base} ${predict ? on : off}`}><Sparkles className={ic} />Predict</Link>}
    </nav>
  );
}
