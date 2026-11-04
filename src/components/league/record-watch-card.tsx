import { useQuery } from "@tanstack/react-query";
import { Trophy } from "lucide-react";

import { recordWatchQuery } from "@/lib/record-watch.functions";

/** Live league-history moments for this week; hidden when nothing is close. */
export function RecordWatchCard({ leagueId, live }: { leagueId: string | null; live: boolean }) {
  const q = useQuery(recordWatchQuery(leagueId, live));
  if (!q.data?.length) return null;
  return (
    <section className="panel mb-4 border-warning/40 p-4">
      <h2 className="mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-widest text-warning"><Trophy className="h-4 w-4" />Record Watch</h2>
      <ul className="space-y-2">
        {q.data.map((i) => (
          <li key={i.key}>
            <p className="text-sm font-bold">{i.title}</p>
            <p className="text-xs text-muted-foreground">{i.body}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
