import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ChevronRight, Sparkles } from "lucide-react";
import { cardShowcaseQuery } from "@/lib/cards-queries";
import { PlayerCardArt, specFromCard } from "./card-art-view";

/** Profile: up to 3 cards the member pinned (or their best), linking to their Locker. */
export function CardShowcase({ userId }: { userId: string }) {
  const q = useQuery(cardShowcaseQuery(userId));
  const data = q.data;
  if (!data || data.cards.length === 0) return null;
  return (
    <section className="panel p-4">
      <Link to="/cards" search={{ view: "locker", u: userId }} className="mb-3 flex items-center justify-between">
        <span className="flex items-center gap-1.5 text-sm font-semibold"><Sparkles className="h-4 w-4 text-primary" /> Player Cards</span>
        <span className="flex items-center gap-0.5 text-xs text-muted-foreground">{data.total} cards · {data.moments} Moment Cards <ChevronRight className="h-3.5 w-3.5" /></span>
      </Link>
      <div className="grid grid-cols-3 gap-2">
        {data.cards.map((c) => <PlayerCardArt key={c.id} spec={specFromCard(c)} width={140} interactive={false} />)}
      </div>
    </section>
  );
}
