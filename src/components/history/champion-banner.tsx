import { Link } from "@tanstack/react-router";
import { Trophy } from "lucide-react";
import { useLore } from "./lore";

/** Reigning champion from league history; hidden until a season has a champion. */
export function ChampionBanner() {
  const q = useLore();
  const s = q.data?.seasons.find((x) => x.trophies.champion);
  if (!s) return null;
  return (
    <Link to="/history" search={{ tab: "trophies" }} className="panel mb-4 flex items-center gap-3 border-primary/40 bg-primary/10 p-3">
      <Trophy className="h-6 w-6 shrink-0 text-primary" />
      <div className="min-w-0 flex-1">
        <p className="text-[10px] font-bold uppercase tracking-widest text-primary">Reigning champ · {s.season}</p>
        <p className="truncate font-black">{q.name(s.trophies.champion)}</p>
      </div>
      <span className="text-xs text-muted-foreground">Trophy Room ›</span>
    </Link>
  );
}
