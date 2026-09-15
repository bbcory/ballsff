import { useQuery } from "@tanstack/react-query";
import { History } from "lucide-react";

import { SectionCard } from "@/components/league/section-card";
import { useActiveLeague } from "@/lib/active-league";
import { leagueTransactionsQuery } from "@/lib/engine-queries";

const KIND_LABEL: Record<string, string> = {
  add: "Add",
  drop: "Drop",
  add_drop: "Add/Drop",
  trade: "Trade",
  trade_veto: "Veto",
  commish_move: "Commissioner",
  commish_lineup: "Commissioner",
  waiver: "Waiver",
};

function when(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.round(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return new Date(iso).toLocaleDateString();
}

/** Recent adds, drops, trades and commissioner actions in this league. */
export function ActivityFeed({ limit = 8 }: { limit?: number }) {
  const { activeLeagueId } = useActiveLeague();
  const activity = useQuery(leagueTransactionsQuery(activeLeagueId));
  const rows = (activity.data?.rows ?? []).slice(0, limit);

  return (
    <SectionCard title="League activity" icon={History} collapsible defaultOpen={false} weight="quiet">
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {activity.isLoading ? "Loading activity…" : "No moves yet this season."}
        </p>
      ) : (
        <ul className="space-y-1.5">
          {rows.map((row) => (
            <li key={row.id} className="flex items-start gap-2 rounded-lg bg-surface-2/60 px-2 py-2">
              <span className="mt-0.5 shrink-0 rounded bg-surface-1 px-1.5 py-0.5 text-[10px] font-bold uppercase text-muted-foreground">
                {KIND_LABEL[row.kind] ?? row.kind}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm">{row.summary}</span>
                <span className="block text-[11px] text-muted-foreground">{when(row.createdAt)}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </SectionCard>
  );
}
