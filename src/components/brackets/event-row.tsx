import { Link } from "@tanstack/react-router";
import { ChevronRight, Lock, Trophy } from "lucide-react";

import { sportConfig, type SportKey } from "@/lib/sports-config";

export type BracketItem = { slug: string; name: string; sport: string; kind: string; status: string; lockAt: string | null; entries: number; mine: { score: number; rank: number | null; complete: boolean } | null };

export function EventRow({ e }: { e: BracketItem }) {
  const label = (() => { try { return sportConfig(e.sport as SportKey).label; } catch { return e.sport.toUpperCase(); } })();
  const sub = e.status === "open"
    ? e.mine ? (e.mine.complete ? "Your bracket's in — edit until the lock" : "You started one — finish it") : e.kind === "pickem" ? "Pick every game" : "Fill out your bracket"
    : e.mine ? `You're #${e.mine.rank ?? "–"} · ${e.mine.score} pts` : `${e.entries.toLocaleString("en-US")} entries`;
  return (
    <Link to="/brackets/$slug" params={{ slug: e.slug }} className={`panel flex items-center gap-3 px-3 py-3 ${e.status === "open" && !e.mine?.complete ? "border-primary/40" : ""}`}>
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">{e.status === "final" ? <Trophy className="h-5 w-5" /> : e.status === "locked" ? <Lock className="h-5 w-5" /> : <Trophy className="h-5 w-5" />}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-[10px] font-bold uppercase tracking-widest text-muted-foreground">{label}</span>
        <span className="block truncate text-[15px] font-bold">{e.name}</span>
        <span className="block truncate text-[12px] text-muted-foreground">{sub}</span>
      </span>
      <ChevronRight className="h-4 w-4 text-muted-foreground" />
    </Link>
  );
}
