import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { History, Undo2 } from "lucide-react";
import { toast } from "sonner";

import { askConfirm } from "@/components/confirm-host";
import { commishUndoMove } from "@/lib/engine.functions";
import { leagueBundleQuery } from "@/lib/engine-queries";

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
  const qc = useQueryClient();
  const bundle = useQuery(leagueBundleQuery(activeLeagueId));
  const role = bundle.data?.role ?? null;
  const isCommish = role === "commissioner" || role === "co_commissioner";
  const sportOk = !bundle.data?.league?.sport || bundle.data.league.sport === "nfl";
  const undo = useMutation({
    mutationFn: (transactionId: string) => commishUndoMove({ data: { leagueId: activeLeagueId!, transactionId } }),
    onSuccess: (r) => {
      toast.success(`Undone: ${[r.added ? `${r.added} back to free agency` : null, r.dropped ? `${r.dropped} back to ${r.team}` : null].filter(Boolean).join(", ")}.`);
      void qc.invalidateQueries({ queryKey: ["engine"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });
  async function askUndo(id: string, summary: string) {
    const ok = await askConfirm({
      title: "Undo this move?",
      description: `${summary}. The added player goes back to free agency, the dropped player goes back to the team, and the move comes off the wire so it doesn't count as one of their adds. The league sees a commissioner note.`,
      confirmLabel: "Undo move",
    });
    if (ok) undo.mutate(id);
  }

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
              {isCommish && sportOk && ["add", "drop", "add_drop"].includes(row.kind) && Date.now() - new Date(row.createdAt).getTime() < 14 * 86_400_000 ? (
                <button type="button" disabled={undo.isPending} onClick={() => void askUndo(row.id, row.summary)} aria-label="Undo this move"
                  className="flex h-7 shrink-0 items-center gap-1 rounded-full px-2 text-[11px] font-semibold text-muted-foreground active:bg-surface-1 disabled:opacity-50">
                  <Undo2 className="h-3.5 w-3.5" /> Undo
                </button>
              ) : null}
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
