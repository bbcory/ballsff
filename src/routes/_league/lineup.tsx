import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ClipboardList } from "lucide-react";
import { toast } from "sonner";

import { SectionCard } from "@/components/league/section-card";
import { Button } from "@/components/ui/button";
import { useActiveLeague } from "@/lib/active-league";
import { leagueBundleQuery, teamWeekQuery, weekInfoQuery } from "@/lib/engine-queries";
import { saveTeamLineup } from "@/lib/engine.functions";

export const Route = createFileRoute("/_league/lineup")({
  head: () => ({
    meta: [
      { title: "Set Lineup — BB Fantasy" },
      { name: "description", content: "Set your weekly fantasy football starters, flex and bench." },
      { property: "og:title", content: "Set Lineup — BB Fantasy" },
      { property: "og:description", content: "Set your weekly fantasy football starters, flex and bench." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: LineupPage,
});

const SLOT_LABEL: Record<string, string> = { DEF: "D/ST", BN: "Bench", IR: "IR" };

function LineupPage() {
  const { activeLeagueId } = useActiveLeague();
  const qc = useQueryClient();
  const bundle = useQuery(leagueBundleQuery(activeLeagueId));
  const info = useQuery(weekInfoQuery(activeLeagueId));
  const teamId = bundle.data?.myTeamId ?? null;
  const [week, setWeek] = useState<number | null>(null);

  useEffect(() => {
    if (info.data && week === null) setWeek(info.data.week);
  }, [info.data, week]);

  const teamWeek = useQuery(teamWeekQuery(activeLeagueId, teamId, week));
  const [draft, setDraft] = useState<Record<string, string | null>>({});

  useEffect(() => {
    if (!teamWeek.data) return;
    setDraft(Object.fromEntries(teamWeek.data.slots.map((s) => [s.slotId, s.player?.id ?? null])));
  }, [teamWeek.data]);

  const roster = useMemo(() => {
    const rows = (teamWeek.data?.slots ?? []).flatMap((s) => (s.player ? [s.player] : []));
    return [...rows, ...(teamWeek.data?.unassigned ?? [])];
  }, [teamWeek.data]);

  const save = useMutation({
    mutationFn: () =>
      saveTeamLineup({
        data: {
          leagueId: activeLeagueId!,
          teamId: teamId!,
          week: week!,
          assignments: Object.entries(draft).map(([slotId, playerId]) => ({ slotId, playerId })),
        },
      }),
    onSuccess: () => {
      toast.success("Lineup saved.");
      void qc.invalidateQueries({ queryKey: ["engine"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (!teamId) {
    return <p className="text-sm text-muted-foreground">You do not own a team in this league yet.</p>;
  }

  const used = new Set(Object.values(draft).filter(Boolean) as string[]);

  return (
    <SectionCard
      title="Set lineup"
      eyebrow={`Week ${week ?? "—"}`}
      icon={ClipboardList}
      weight="hero"
      action={
        <select
          value={week ?? ""}
          onChange={(e) => setWeek(Number(e.target.value))}
          className="min-h-9 rounded-lg border border-border bg-surface-2 px-2 text-sm"
          aria-label="Choose week"
        >
          {Array.from({ length: info.data?.weeks ?? 14 }, (_, i) => i + 1).map((w) => (
            <option key={w} value={w}>
              Wk {w}
            </option>
          ))}
        </select>
      }
    >
      {teamWeek.isLoading && <p className="text-sm text-muted-foreground">Loading your roster…</p>}

      <div className="space-y-1.5">
        {(teamWeek.data?.slots ?? []).map((s) => {
          const legal = roster.filter(
            (p) =>
              (s.slot === "BN" || s.slot === "IR" ? true : s.slot === "FLEX" ? ["RB", "WR", "TE"].includes(p.position) : p.position === s.slot) &&
              (!used.has(p.id) || draft[s.slotId] === p.id),
          );
          return (
            <div key={s.slotId} className="flex items-center gap-2 rounded-lg border border-border bg-surface-2/60 px-2.5 py-2">
              <span className="w-12 shrink-0 text-[11px] font-bold uppercase text-muted-foreground">
                {SLOT_LABEL[s.slot] ?? s.slot}
              </span>
              <select
                value={draft[s.slotId] ?? ""}
                onChange={(e) => setDraft((d) => ({ ...d, [s.slotId]: e.target.value || null }))}
                className="min-h-10 min-w-0 flex-1 rounded-lg border border-border bg-background px-2 text-sm"
                aria-label={`${s.slot} slot`}
              >
                <option value="">Empty</option>
                {legal.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} · {p.position} {p.nflTeam || ""}
                  </option>
                ))}
              </select>
            </div>
          );
        })}
      </div>

      <div className="mt-3 flex items-center justify-between gap-3">
        <p className="text-xs text-muted-foreground">
          Projected {(teamWeek.data?.projected ?? 0).toFixed(1)}
          {teamWeek.data?.emptyStarters ? ` · ${teamWeek.data.emptyStarters} empty starter spot(s)` : ""}
        </p>
        <Button onClick={() => save.mutate()} disabled={save.isPending}>
          {save.isPending ? "Saving…" : "Save lineup"}
        </Button>
      </div>
    </SectionCard>
  );
}
