import { Link, useRouterState } from "@tanstack/react-router";
import { FlaskConical, Radio, Sparkles, Ticket, Trophy } from "lucide-react";

import { usePredictEnabled } from "@/lib/predict-flag";
import { useActiveLeague } from "@/lib/active-league";

/** Switches between Fantasy, Scores, Lab, Stubs (and Predict when on). Icon + label. */
export function WorldToggle({ compact = false }: { compact?: boolean }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const scores = pathname.startsWith("/live");
  const predict = pathname.startsWith("/predict");
  const stubs = pathname.startsWith("/stubs");
  const lab = pathname.startsWith("/lab");
  const fantasy = !scores && !predict && !stubs && !lab;
  const showPredict = usePredictEnabled();
  // Scores opens on the sport of the fantasy league you are in.
  const scoresSport = useActiveLeague().activeLeague?.sport ?? "nfl";

  const base = `flex flex-col items-center justify-center rounded-md font-bold uppercase leading-none transition-colors ${
    compact ? "h-8 w-9 gap-0.5 text-[7px] tracking-tight" : "h-9 w-11 gap-0.5 text-[8px]"
  }`;
  const on = "bg-primary text-primary-foreground";
  const off = "text-muted-foreground";
  const ic = compact ? "h-3.5 w-3.5" : "h-4 w-4";

  return (
    <div className="flex shrink-0 items-center gap-0.5 rounded-lg border border-border/70 bg-surface-2 p-0.5">
      <Link to="/" aria-label="Fantasy" className={`${base} ${fantasy ? on : off}`}>
        <Trophy className={ic} />
        Fantasy
      </Link>
      <Link
        to="/live"
        aria-label="Scores"
        search={{ sport: scoresSport, date: undefined, tab: "scores" as const }}
        className={`${base} ${scores ? on : off}`}
      >
        <Radio className={ic} />
        Scores
      </Link>
      <Link to="/lab" aria-label="Lab" className={`${base} ${lab ? "bg-lab text-lab-foreground" : off}`}>
        <FlaskConical className={ic} />
        Lab
      </Link>
      <Link to="/stubs" aria-label="Stubs" className={`${base} ${stubs ? on : off}`}>
        <Ticket className={`${ic} -rotate-12`} />
        Stubs
      </Link>
      {showPredict && (
        <Link to="/predict" aria-label="Predict" className={`${base} ${predict ? on : off}`}>
          <Sparkles className={ic} />
          Predict
        </Link>
      )}
    </div>
  );
}
