import { useState } from "react";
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
const FILTERS: { key: string; label: string; kinds: string[] | null }[] = [
  { key: "all", label: "All", kinds: null },
  { key: "trade", label: "Trades", kinds: ["trade", "trade_veto"] },
  { key: "wire", label: "Waivers & adds", kinds: ["add", "drop", "add_drop", "waiver"] },
  { key: "commish", label: "Commish", kinds: ["commish_move", "commish_lineup"] },
];

export function ActivityFeed({ limit = 8 }: { limit?: number }) {
  const { activeLeagueId } = useActiveLeague();
  const activity = useQuery(leagueTransactionsQuery(activeLeagueId));
  const [filter, setFilter] = useState("all");
  const [shown, setShown] = useState(limit);
  const kinds = FILTERS.find((x) => x.key === filter)?.kinds ?? null;
  const all = (activity.data?.rows ?? []).filter((r) => !kinds || kinds.includes(r.kind));
  const rows = all.slice(0, shown);

  return (
    <SectionCard title="League wire" icon={History} collapsible defaultOpen>
      <div className="mb-2 flex gap-1.5 overflow-x-auto [scrollbar-width:none]">
        {FILTERS.map((x) => (
          <button key={x.key} type="button" onClick={() => { setFilter(x.key); setShown(limit); }}
            className={`h-7 shrink-0 rounded-full px-3 text-[10px] font-semibold uppercase ${filter === x.key ? "bg-primary text-primary-foreground" : "bg-surface-2 text-muted-foreground"}`}>
            {x.label}
          </button>
        ))}
      </div>
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {activity.isLoading ? "Loading activity…" : filter === "all" ? "No moves yet this season." : "Nothing of this kind yet."}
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
          {all.length > shown && (
            <li>
              <button type="button" onClick={() => setShown((v) => v + 15)} className="h-9 w-full rounded-lg text-xs font-semibold text-primary">
                Show more ({all.length - shown})
              </button>
            </li>
          )}
        </ul>
      )}
    </SectionCard>
  );
}
