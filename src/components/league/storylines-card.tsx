import { useQuery } from "@tanstack/react-query";
import { BookOpen } from "lucide-react";

import { storylinesQuery, type StoryKind } from "@/lib/storylines.functions";

/** League-history notes for one matchup (keyed by its home team). */
export function StorylinesCard({ leagueId, week, home, skip = [] }: { leagueId: string | null; week: number | null; home: string | null; skip?: StoryKind[] }) {
  const q = useQuery(storylinesQuery(leagueId, week));
  const lines = home ? q.data?.[home]?.filter((l) => !skip.includes(l.kind)) : undefined;
  if (!lines?.length) return null;
  return (
    <section className="panel mb-3 p-4">
      <h2 className="mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground"><BookOpen className="h-4 w-4" />Storylines</h2>
      <ul className="space-y-1.5">
        {lines.map((l) => <li key={l.text} className="text-sm leading-snug">{l.text}</li>)}
      </ul>
    </section>
  );
}
