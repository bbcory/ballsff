import { Link, useRouterState } from "@tanstack/react-router";
import { FlaskConical, HeartPulse, Radio, Sparkles, Ticket, Trophy } from "lucide-react";

import { usePredictEnabled } from "@/lib/predict-flag";
import { useActiveLeague } from "@/lib/active-league";

/** Full-width section switcher: Fantasy, Scores, Lab, Status, Stubs (and Predict when on). Even tabs, icon + label. */
export function WorldToggle() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const scores = pathname.startsWith("/live");
  const predict = pathname.startsWith("/predict");
  const stubs = pathname.startsWith("/stubs");
  const lab = pathname.startsWith("/lab");
  const status = pathname.startsWith("/status");
  const fantasy = !scores && !predict && !stubs && !lab && !status;
  const showPredict = usePredictEnabled();
  const scoresSport = useActiveLeague().activeLeague?.sport ?? "nfl";

  const base = "flex h-11 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-xl text-[10px] font-bold uppercase leading-none tracking-wide transition-colors";
  const off = "text-muted-foreground active:bg-surface-2";
  const on = "bg-primary/15 text-primary";
  const ic = "h-[18px] w-[18px]";

  return (
    <nav aria-label="Sections" className="flex w-full items-center gap-1">
      <Link to="/" aria-label="Fantasy" className={`${base} ${fantasy ? on : off}`}><Trophy className={ic} />Fantasy</Link>
      <Link to="/live" aria-label="Scores" search={{ sport: scoresSport, date: undefined, tab: "scores" as const }} className={`${base} ${scores ? on : off}`}><Radio className={ic} />Scores</Link>
      <Link to="/lab" aria-label="Lab" className={`${base} ${lab ? "bg-lab/15 text-lab" : off}`}><FlaskConical className={ic} />Lab</Link>
      <Link to="/status" search={{ sport: "nfl", group: "status", player: undefined }} aria-label="Status" className={`${base} ${status ? "bg-destructive/15 text-destructive" : off}`}><HeartPulse className={ic} />Status</Link>
      <Link to="/stubs" aria-label="Stubs" className={`${base} ${stubs ? on : off}`}><Ticket className={ic} />Stubs</Link>
      {showPredict && <Link to="/predict" aria-label="Predict" className={`${base} ${predict ? on : off}`}><Sparkles className={ic} />Predict</Link>}
    </nav>
  );
}
