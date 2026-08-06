import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMemo, useState } from "react";
import { ArrowRight, Plus } from "lucide-react";

import { useCommish } from "@/lib/commish";
import { useLeague, useLeagueActions, useMyLeagueTeam } from "@/lib/league-hooks";
import { MINE_ROW, YouTag } from "@/components/league/you-tag";
import { addPickYear, setPickOwner } from "@/lib/league.functions";
import { PageHeader } from "@/components/league/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export const Route = createFileRoute("/_league/picks")({
  head: () => ({
    meta: [
      { title: "Draft Pick Ownership — Balls League" },
      {
        name: "description",
        content:
          "Every current and future draft pick in the league, with original owner and current owner clearly mapped.",
      },
      { property: "og:title", content: "Draft Pick Ownership — Balls League" },
      { property: "og:description", content: "Know exactly who owns whose picks before you trade." },
    ],
  }),
  component: PicksPage,
});

function PicksPage() {
  const data = useLeague();
  const { run } = useLeagueActions();
  const setOwner = useServerFn(setPickOwner);
  const addYear = useServerFn(addPickYear);

  const years = useMemo(
    () => Array.from(new Set(data.picks.map((p) => p.year))).sort((a, b) => a - b),
    [data.picks],
  );
  const [year, setYear] = useState<number | undefined>(years[0]);
  const [teamFilter, setTeamFilter] = useState<string>("all");
  const [editing, setEditing] = useState<string | null>(null);
  const [newOwner, setNewOwner] = useState<string>("");
  const [yearOpen, setYearOpen] = useState(false);
  const [yearForm, setYearForm] = useState({ year: (years[years.length - 1] ?? 2026) + 1, rounds: 16 });

  const isCommish = useCommish();
  const { teamId: myTeamId } = useMyLeagueTeam();
  const teamById = new Map(data.teams.map((t) => [t.id, t]));
  const activeYear = year ?? years[0];
  const yearPicks = data.picks.filter((p) => p.year === activeYear);
  const rounds = Array.from(new Set(yearPicks.map((p) => p.round))).sort((a, b) => a - b);
  const editingPick = data.picks.find((p) => p.id === editing);

  const focusTeam = teamFilter === "all" ? null : teamFilter;
  const incoming = focusTeam
    ? data.picks.filter((p) => p.current_team_id === focusTeam && p.original_team_id !== focusTeam)
    : [];
  const outgoing = focusTeam
    ? data.picks.filter((p) => p.original_team_id === focusTeam && p.current_team_id !== focusTeam)
    : [];

  return (
    <>
      <PageHeader
        eyebrow="Draft capital"
        title="Draft Picks"
        description="Rows are the original owner. Each cell shows who owns that pick today — traded picks are highlighted."
        action={
          isCommish ? (
            <Button size="sm" variant="outline" onClick={() => setYearOpen(true)}>
              <Plus className="mr-1.5 h-3.5 w-3.5" /> Add year
            </Button>
          ) : undefined
        }
      />

      <div className="mb-5 flex flex-wrap items-center gap-2">
        <div className="flex gap-1 rounded-xl border border-border bg-surface p-1">
          {years.map((y) => (
            <button
              key={y}
              onClick={() => setYear(y)}
              className={`num rounded-lg px-3.5 py-1.5 text-sm font-semibold transition-colors ${
                y === activeYear
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {y}
            </button>
          ))}
        </div>
        <Select value={teamFilter} onValueChange={setTeamFilter}>
          <SelectTrigger className="w-52 bg-surface-2">
            <SelectValue placeholder="All teams" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All teams</SelectItem>
            {data.teams.map((t) => (
              <SelectItem key={t.id} value={t.id}>
                {t.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {focusTeam && (
        <div className="mb-5 grid gap-3 sm:grid-cols-2">
          <SummaryCard
            title={`${teamById.get(focusTeam)?.abbrev} acquired`}
            tone="success"
            items={incoming.map(
              (p) => `${p.year} R${p.round} · from ${teamById.get(p.original_team_id)?.abbrev}`,
            )}
          />
          <SummaryCard
            title={`${teamById.get(focusTeam)?.abbrev} traded away`}
            tone="destructive"
            items={outgoing.map(
              (p) => `${p.year} R${p.round} · to ${teamById.get(p.current_team_id)?.abbrev}`,
            )}
          />
        </div>
      )}

      <div className="panel overflow-x-auto">
        <table className="w-full min-w-[640px] border-collapse text-sm">
          <thead>
            <tr className="border-b border-border">
              <th className="sticky left-0 z-10 bg-card px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
                Original team
              </th>
              {rounds.map((r) => (
                <th
                  key={r}
                  className="px-2 py-3 text-center text-[11px] font-semibold uppercase tracking-widest text-muted-foreground"
                >
                  Rd {r}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.teams.map((team) => {
              const dimmed = focusTeam
                ? !yearPicks.some(
                    (p) =>
                      p.original_team_id === team.id &&
                      (p.current_team_id === focusTeam || team.id === focusTeam),
                  )
                : false;
              const mine = myTeamId !== null && team.id === myTeamId;
              return (
                <tr
                  key={team.id}
                  className={`border-b border-border last:border-0 ${dimmed ? "opacity-40" : ""} ${mine ? "bg-primary/[0.06]" : ""}`}
                >
                  <td
                    className={`sticky left-0 z-10 px-4 py-2.5 ${mine ? "border-l-2 border-l-primary bg-primary/[0.06]" : "bg-card"}`}
                  >
                    <p className="flex items-center gap-2 truncate font-semibold">
                      <span className="truncate">{team.name}</span>
                      {mine && <YouTag />}
                    </p>
                    <p className="num text-[11px] uppercase tracking-widest text-muted-foreground">
                      {team.abbrev}
                    </p>
                  </td>
                  {rounds.map((round) => {
                    const pick = yearPicks.find(
                      (p) => p.original_team_id === team.id && p.round === round,
                    );
                    if (!pick)
                      return (
                        <td key={round} className="px-2 py-2.5 text-center text-muted-foreground">
                          —
                        </td>
                      );
                    const owner = teamById.get(pick.current_team_id);
                    const traded = pick.current_team_id !== team.id;
                    const highlight = focusTeam && pick.current_team_id === focusTeam;
                    return (
                      <td key={round} className="px-2 py-2.5 text-center">
                        <button
                          disabled={!isCommish}
                          onClick={() => {
                            setEditing(pick.id);
                            setNewOwner(pick.current_team_id);
                          }}
                          className={`num inline-flex min-w-14 items-center justify-center rounded-lg border px-2 py-1.5 text-xs font-semibold transition-colors ${
                            traded
                              ? "border-primary/50 bg-primary/15 text-primary"
                              : "border-border bg-surface-2 text-muted-foreground"
                          } ${highlight ? "ring-1 ring-primary" : ""} ${
                            isCommish ? "hover:border-primary" : "cursor-default"
                          }`}
                        >
                          {owner?.abbrev ?? "?"}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <p className="mt-3 text-xs text-muted-foreground">
        <span className="inline-block h-2.5 w-2.5 translate-y-px rounded-sm bg-primary/60" /> highlighted cells are
        picks that have changed hands. {isCommish && "Tap any cell to reassign ownership."}
      </p>

      <Dialog open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editingPick
                ? `${editingPick.year} Round ${editingPick.round} · ${teamById.get(editingPick.original_team_id)?.name}`
                : "Reassign pick"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-2">
            <label className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
              Current owner
            </label>
            <Select value={newOwner} onValueChange={setNewOwner}>
              <SelectTrigger className="bg-surface-2">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {data.teams.map((t) => (
                  <SelectItem key={t.id} value={t.id}>
                    {t.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button
              onClick={async () => {
                if (!editingPick) return;
                const ok = await run(
                  () => setOwner({ data: { id: editingPick.id, current_team_id: newOwner } }),
                  "Pick ownership updated",
                );
                if (ok) setEditing(null);
              }}
            >
              Save ownership
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={yearOpen} onOpenChange={setYearOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add a draft year</DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Year</label>
              <Input
                type="number"
                value={yearForm.year}
                onChange={(e) => setYearForm({ ...yearForm, year: Number(e.target.value) })}
                className="bg-surface-2"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Rounds</label>
              <Input
                type="number"
                value={yearForm.rounds}
                onChange={(e) => setYearForm({ ...yearForm, rounds: Number(e.target.value) })}
                className="bg-surface-2"
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              onClick={async () => {
                const ok = await run(() => addYear({ data: yearForm }), "Draft year added");
                if (ok) {
                  setYear(yearForm.year);
                  setYearOpen(false);
                }
              }}
            >
              Create picks
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

function SummaryCard({
  title,
  items,
  tone,
}: {
  title: string;
  items: string[];
  tone: "success" | "destructive";
}) {
  return (
    <div className="panel p-4">
      <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">{title}</p>
      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground">None</p>
      ) : (
        <ul className="space-y-1">
          {items.map((item) => (
            <li key={item} className="flex items-center gap-2 text-sm">
              <ArrowRight className={`h-3.5 w-3.5 ${tone === "success" ? "text-success" : "text-destructive"}`} />
              <span className="num">{item}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
