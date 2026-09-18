import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Target, Zap } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { miniGameBoardQuery } from "@/lib/mini-games-queries";
import { myAccuracyQuery } from "@/lib/predictions-queries";
import type { SportKey } from "@/lib/sports-config";

export function ScoresGameStats({ sport }: { sport: SportKey }) {
  const { user } = useAuth();
  const accuracy = useQuery(myAccuracyQuery(Boolean(user)));
  const minis = useQuery({ ...miniGameBoardQuery(sport), enabled: Boolean(user) });
  if (!user) return null;
  const picks = accuracy.data?.rows.find((row) => row.scope === sport);
  const mini = minis.data?.rows.find((row) => row.userId === user.id);
  return (
    <Link to="/live/leaderboard" className="mb-2 grid grid-cols-2 divide-x divide-border rounded-md border border-border bg-surface-2/50">
      <span className="flex items-center gap-2 px-2.5 py-2"><Target className="h-3.5 w-3.5 text-primary" /><span><b className="block text-sm tabular-nums">{picks?.pct ?? 0}%</b><small className="block text-[9px] uppercase text-muted-foreground">Predictions</small></span></span>
      <span className="flex items-center gap-2 px-2.5 py-2"><Zap className="h-3.5 w-3.5 text-warning" /><span><b className="block text-sm tabular-nums">{mini ? `${mini.wins}-${mini.played - mini.wins}` : "0-0"}</b><small className="block text-[9px] uppercase text-muted-foreground">Mini games</small></span></span>
    </Link>
  );
}