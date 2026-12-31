import { askConfirm } from "@/components/confirm-host";
import { useAskBeforeLeaving } from "@/lib/leave-guard";
import { OddsChip, usePlayoffOdds } from "@/components/league/playoff-odds";
import { useActiveLeague } from "@/lib/active-league";
import { toast } from "sonner";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMemo, useState } from "react";
import { ChevronDown, ChevronUp, Pencil, Plus, Sparkles, Trash2 } from "lucide-react";

import { useCommish } from "@/lib/commish";
import { useLeague, useLeagueActions, useMyLeagueTeam } from "@/lib/league-hooks";
import { deleteRankingWeek, generateRankingWeek, saveRankingWeek } from "@/lib/league.functions";
import { MINE_ROW, YouTag } from "@/components/league/you-tag";
import { PowerStats, powerStatsOf, type PowerStatsRow } from "@/components/league/power-stats";
import { PageHeader } from "@/components/league/page-header";
import { ShareButton } from "@/components/chat/share-button";
import type { ShareInput } from "@/lib/chat-share";
import { Movement } from "./index";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

export const Route = createFileRoute("/_league/rankings")({
  head: () => ({
    meta: [
      { title: "Power Rankings — BB Sports" },
      {
        name: "description",
        content: "Weekly commissioner power rankings with week-over-week movement and notes for every team.",
      },
      { property: "og:title", content: "Power Rankings — BB Sports" },
      { property: "og:description", content: "Weekly rankings, movement and commissioner notes." },
    ],
  }),
  component: RankingsPage,
});

type DraftEntry = { team_id: string; note: string; stats?: PowerStatsRow | null };

function RankingsPage() {
  const data = useLeague();
  const { run } = useLeagueActions();
  const saveWeek = useServerFn(saveRankingWeek);
  const removeWeek = useServerFn(deleteRankingWeek);
  const generate = useServerFn(generateRankingWeek);
  const [writing, setWriting] = useState(false);

  const isCommish = useCommish();
  const teamById = new Map(data.teams.map((t) => [t.id, t]));
  const { teamId: myTeamId } = useMyLeagueTeam();
  const { activeLeagueId: oddsLeagueId } = useActiveLeague();
  const odds = usePlayoffOdds(oddsLeagueId);
  const oddsByName = new Map((odds.data?.teams ?? []).map((t) => [t.name.trim().toLowerCase(), t.playoffPct]));
  const [selectedId, setSelectedId] = useState<string | undefined>(data.weeks[0]?.id);
  const selected = data.weeks.find((w) => w.id === selectedId) ?? data.weeks[0];
  const selectedIndex = selected ? data.weeks.findIndex((w) => w.id === selected.id) : -1;
  const previous = selectedIndex >= 0 ? data.weeks[selectedIndex + 1] : undefined;

  const entries = useMemo(
    () =>
      selected
        ? data.entries.filter((e) => e.week_id === selected.id).sort((a, b) => a.rank - b.rank)
        : [],
    [data.entries, selected],
  );
  const prevRanks = new Map(
    previous ? data.entries.filter((e) => e.week_id === previous.id).map((e) => [e.team_id, e.rank]) : [],
  );

  const powerShare = (): ShareInput => ({
    kind: "power",
    path: "/rankings",
    leagueId: oddsLeagueId,
    kicker: "Power rankings",
    title: selected ? `Week ${selected.week} power rankings` : "Power rankings",
    rows: entries.slice(0, 10).map((entry) => {
      const team = teamById.get(entry.team_id);
      const prev = prevRanks.get(entry.team_id);
      const move = prev ? prev - entry.rank : 0;
      return {
        label: `${entry.rank}. ${team?.name ?? "Team"}`,
        sub: entry.note ? entry.note.slice(0, 60) : null,
        value: move > 0 ? `▲${move}` : move < 0 ? `▼${-move}` : "–",
        highlight: myTeamId !== null && entry.team_id === myTeamId,
      };
    }),
  });

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingWeekId, setEditingWeekId] = useState<string | null>(null);
  const [meta, setMeta] = useState({ season: new Date().getFullYear(), week: 1, intro: "" });
  const [order, setOrder] = useState<DraftEntry[]>([]);
  /** What the editor held when it opened; a written-for-him draft was never saved at all. */
  const [opened, setOpened] = useState("");
  useAskBeforeLeaving(editorOpen && JSON.stringify([meta, order]) !== opened);

  function startNewWeek() {
    const base =
      entries.length > 0
        ? entries.map((e) => ({ team_id: e.team_id, note: "" }))
        : data.teams.map((t) => ({ team_id: t.id, note: "" }));
    const next = {
      season: selected?.season ?? new Date().getFullYear(),
      week: (selected?.week ?? 0) + 1,
      intro: "",
    };
    setOrder(base);
    setMeta(next);
    setOpened(JSON.stringify([next, base]));
    setEditingWeekId(null);
    setEditorOpen(true);
  }

  function startEditWeek() {
    if (!selected) return;
    const rows = entries.map((e) => ({ team_id: e.team_id, note: e.note, stats: powerStatsOf(e) }));
    const next = { season: selected.season, week: selected.week, intro: selected.intro };
    setOrder(rows);
    setMeta(next);
    setOpened(JSON.stringify([next, rows]));
    setEditingWeekId(selected.id);
    setEditorOpen(true);
  }

  function move(index: number, direction: -1 | 1) {
    const next = [...order];
    const target = index + direction;
    if (target < 0 || target >= next.length) return;
    const a = next[index]!;
    const b = next[target]!;
    next[index] = b;
    next[target] = a;
    setOrder(next);
  }

  return (
    <>
      <PageHeader
        eyebrow="Weekly"
        title="Power Rankings"
        description="Record and points count, but so do rosters, injuries and recent form."
        action={
          isCommish ? (
            <div className="flex flex-wrap justify-end gap-2">
              {entries.length > 0 && <ShareButton share={powerShare} />}
              <Button
                size="sm"
                variant="outline"
                disabled={writing}
                onClick={async () => {
                  setWriting(true);
                  try {
                    const d = await generate();
                    setOrder(d.entries);
                    setOpened("");
                    setMeta({ season: d.season, week: d.week, intro: d.intro });
                    setEditingWeekId(d.existingId);
                    setEditorOpen(true);
                    toast.success(d.existingId ? `Draft ready — posting replaces your Week ${d.week} rankings.` : "Draft ready — review it, then post.");
                  } catch (e) {
                    toast.error(e instanceof Error ? e.message : "Could not write rankings.");
                  } finally {
                    setWriting(false);
                  }
                }}
              >
                <Sparkles className="mr-1.5 h-3.5 w-3.5" /> {writing ? "Writing…" : "Write them for me"}
              </Button>
              {selected && (
                <Button size="sm" variant="outline" onClick={startEditWeek}>
                  <Pencil className="mr-1.5 h-3.5 w-3.5" /> Edit week
                </Button>
              )}
              <Button size="sm" onClick={startNewWeek}>
                <Plus className="mr-1.5 h-3.5 w-3.5" /> New week
              </Button>
            </div>
          ) : entries.length > 0 ? (
            <ShareButton label="Send" share={powerShare} />
          ) : undefined
        }
      />

      {editorOpen && (
        <section className="panel mb-6 p-5">
          <div className="mb-4 flex flex-wrap items-end gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Season</label>
              <Input
                type="number"
                value={meta.season}
                onChange={(e) => setMeta({ ...meta, season: Number(e.target.value) })}
                className="w-28 bg-surface-2"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Week</label>
              <Input
                type="number"
                value={meta.week}
                onChange={(e) => setMeta({ ...meta, week: Number(e.target.value) })}
                className="w-24 bg-surface-2"
              />
            </div>
            <div className="min-w-60 flex-1 space-y-1.5">
              <label className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                Intro (optional)
              </label>
              <Textarea
                value={meta.intro}
                onChange={(e) => setMeta({ ...meta, intro: e.target.value })}
                placeholder="Chaos week. Read it and weep."
                rows={2}
                className="bg-surface-2"
              />
            </div>
          </div>

          <ol className="mb-4 space-y-2">
            {order.map((entry, index) => (
              <li key={entry.team_id} className="flex items-start gap-2 rounded-lg border border-border bg-surface-2 p-2">
                <span className="num w-7 text-center text-sm font-bold text-primary">{index + 1}</span>
                <div className="min-w-0 flex-1 space-y-1">
                <span className="block truncate text-sm font-semibold">
                  {teamById.get(entry.team_id)?.name}
                </span>
                <Textarea
                  rows={2}
                  value={entry.note}
                  placeholder="Short note…"
                  onChange={(e) => {
                    const next = [...order];
                    next[index] = { ...entry, note: e.target.value };
                    setOrder(next);
                  }}
                  className="min-h-0 bg-card text-sm"
                />
                </div>
                <div className="flex shrink-0 flex-col">
                  <button
                    onClick={() => move(index, -1)}
                    className="text-muted-foreground transition-colors hover:text-foreground"
                    aria-label="Move up"
                  >
                    <ChevronUp className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => move(index, 1)}
                    className="text-muted-foreground transition-colors hover:text-foreground"
                    aria-label="Move down"
                  >
                    <ChevronDown className="h-4 w-4" />
                  </button>
                </div>
              </li>
            ))}
          </ol>

          <div className="flex gap-2">
            <Button
              onClick={async () => {
                const ok = await run(
                  () =>
                    saveWeek({
                      data: {
                        ...(editingWeekId ? { id: editingWeekId } : {}),
                        season: meta.season,
                        week: meta.week,
                        intro: meta.intro,
                        entries: order.map((e, i) => ({ team_id: e.team_id, rank: i + 1, note: e.note, stats: e.stats ?? null })),
                      },
                    }),
                  "Rankings published",
                );
                if (ok) setEditorOpen(false);
              }}
            >
              Publish rankings
            </Button>
            <Button variant="ghost" onClick={() => setEditorOpen(false)}>
              Cancel
            </Button>
          </div>
        </section>
      )}

      {data.weeks.length === 0 ? (
        <p className="panel px-6 py-14 text-center text-sm text-muted-foreground">
          No rankings posted yet.
        </p>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[220px_1fr]">
          <aside className="flex gap-2 overflow-x-auto lg:flex-col lg:overflow-visible">
            {data.weeks.map((week) => (
              <button
                key={week.id}
                onClick={() => setSelectedId(week.id)}
                className={`shrink-0 rounded-xl border px-4 py-3 text-left transition-colors ${
                  week.id === selected?.id
                    ? "border-primary/60 bg-primary/10"
                    : "border-border bg-surface hover:border-primary/40"
                }`}
              >
                <p className="num text-sm font-bold">Week {week.week}</p>
                <p className="num text-[11px] uppercase tracking-widest text-muted-foreground">{week.season}</p>
              </button>
            ))}
          </aside>

          <section className="panel overflow-hidden">
            <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
              <div>
                <h2 className="text-lg font-bold uppercase tracking-tight">
                  {selected?.season} · Week {selected?.week}
                </h2>
                {selected?.intro && <p className="mt-1 text-sm text-muted-foreground">{selected.intro}</p>}
                {selected?.auto_generated && (
                  <p className="mt-1.5 inline-flex items-center gap-1 text-[11px] uppercase tracking-widest text-primary">
                    <Sparkles className="h-3 w-3" /> Written by BB Sports{isCommish ? " · tap Edit week to change" : ""}
                  </p>
                )}
              </div>
              {isCommish && selected && (
                <button
                  className="text-muted-foreground transition-colors hover:text-destructive"
                  aria-label="Delete week"
                  onClick={async () => { if (await askConfirm({ title: "Delete this week's rankings?", confirmLabel: "Delete week", cancelLabel: "Keep it", destructive: true })) run(() => removeWeek({ data: { id: selected.id } }), "Week deleted"); }}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
            <ol className="divide-y divide-border">
              {entries.map((entry) => {
                const prev = prevRanks.get(entry.team_id);
                const team = teamById.get(entry.team_id);
                const mine = myTeamId !== null && entry.team_id === myTeamId;
                return (
                  <li
                    key={entry.id}
                    className={`flex items-start gap-4 px-5 py-3 ${mine ? MINE_ROW : ""}`}
                  >
                    <span className="num w-8 shrink-0 text-right text-xl font-bold text-primary">{entry.rank}</span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold">{team?.name}</span>
                        {mine && <YouTag />}
                        <span className="num text-[11px] uppercase tracking-widest text-muted-foreground">
                          {team?.abbrev}
                        </span>
                        <Movement delta={prev ? prev - entry.rank : 0} hasPrev={prev !== undefined} />
                        {selected?.id === data.weeks[0]?.id && <OddsChip pct={oddsByName.get((team?.name ?? "").trim().toLowerCase())} />}
                      </div>
                      {entry.note && <p className="mt-0.5 text-sm text-muted-foreground">{entry.note}</p>}
                      <PowerStats stats={powerStatsOf(entry)} />
                    </div>
                  </li>
                );
              })}
            </ol>
          </section>
        </div>
      )}
    </>
  );
}
