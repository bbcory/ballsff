import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMemo, useState } from "react";
import { ChevronDown, ChevronUp, Pencil, Plus, Trash2 } from "lucide-react";

import { useCommish } from "@/lib/commish";
import { useLeague, useLeagueActions, useMyLeagueTeam } from "@/lib/league-hooks";
import { deletePositionalEdition, savePositionalEdition, setPositionalPublished } from "@/lib/league.functions";
import { useQuery } from "@tanstack/react-query";
import { useActiveLeague } from "@/lib/active-league";
import { toast } from "sonner";
import { autoTeamRanksQuery } from "@/lib/rankings-queries";
import { refreshMarketValueCache } from "@/lib/rankings.functions";

import {
  POSITION_GROUPS,
  POSITION_GROUP_LABELS,
  RANKED_GROUPS,
  type PositionGroup,
  type RankedGroup,
} from "@/lib/league-types";
import { computeComposite, scoreTone } from "@/lib/positional-composite";
import { MINE_ROW, YouTag } from "@/components/league/you-tag";
import { PageHeader } from "@/components/league/page-header";
import { Movement } from "@/components/league/movement";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/_league/position-ranks")({
  head: () => ({
    meta: [
      { title: "Position Rankings — BB Fantasy" },
      {
        name: "description",
        content:
          "Team-by-team position group rankings: who has the best quarterbacks, running backs, receivers, tight ends and bench in the league.",
      },
      { property: "og:title", content: "Position Rankings — BB Fantasy" },
      {
        property: "og:description",
        content: "Ranking every roster by position group, from QB room to bench depth.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PositionRanksPage,
});

type DraftEntry = { team_id: string; note: string };
type DraftBoard = Record<RankedGroup, DraftEntry[]>;

function emptyBoard(teamIds: string[]): DraftBoard {
  return Object.fromEntries(
    RANKED_GROUPS.map((g) => [g, teamIds.map((id) => ({ team_id: id, note: "" }))]),
  ) as DraftBoard;
}

function PositionRanksPage() {
  const data = useLeague();
  const { run } = useLeagueActions();
  const isCommish = useCommish();
  const saveEdition = useServerFn(savePositionalEdition);
  const removeEdition = useServerFn(deletePositionalEdition);
  const publishEdition = useServerFn(setPositionalPublished);

  const teamById = useMemo(() => new Map(data.teams.map((t) => [t.id, t])), [data.teams]);
  const { teamId: myTeamId } = useMyLeagueTeam();

  const editions = data.posEditions;
  const [selectedId, setSelectedId] = useState<string | undefined>(editions[0]?.id);
  const selected = editions.find((e) => e.id === selectedId) ?? editions[0];
  const selectedIndex = selected ? editions.findIndex((e) => e.id === selected.id) : -1;
  const previous = selectedIndex >= 0 ? editions[selectedIndex + 1] : undefined;

  const [group, setGroup] = useState<PositionGroup>("OVERALL");
  const [editGroup, setEditGroup] = useState<RankedGroup>("QB");

  const composite = useMemo(
    () => (selected ? computeComposite(data.posEntries, selected.id) : []),
    [data.posEntries, selected],
  );

  const rows = useMemo(() => {
    if (!selected) return [];
    if (group === "OVERALL")
      return composite.map((c) => ({
        id: `composite-${c.team_id}`,
        team_id: c.team_id,
        rank: c.rank,
        note: "",
        score: c.score,
      }));
    return data.posEntries
      .filter((e) => e.edition_id === selected.id && e.position_group === group)
      .sort((a, b) => a.rank - b.rank)
      .map((e) => ({ id: e.id, team_id: e.team_id, rank: e.rank, note: e.note, score: undefined }));
  }, [data.posEntries, selected, group, composite]);

  const prevRanks = useMemo(() => {
    if (!previous) return new Map<string, number>();
    if (group === "OVERALL")
      return new Map(computeComposite(data.posEntries, previous.id).map((c) => [c.team_id, c.rank] as const));
    return new Map(
      data.posEntries
        .filter((e) => e.edition_id === previous.id && e.position_group === group)
        .map((e) => [e.team_id, e.rank] as const),
    );
  }, [data.posEntries, previous, group]);

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [meta, setMeta] = useState({
    season: new Date().getFullYear(),
    label: "Start of season",
    intro: "",
  });
  const [board, setBoard] = useState<DraftBoard>(() => emptyBoard([]));

  function seedFrom(editionId: string | null): DraftBoard {
    const teamIds = data.teams.map((t) => t.id);
    const base = emptyBoard(teamIds);
    if (!editionId) return base;
    for (const g of RANKED_GROUPS) {
      const existing = data.posEntries
        .filter((e) => e.edition_id === editionId && e.position_group === g)
        .sort((a, b) => a.rank - b.rank)
        .filter((e) => teamById.has(e.team_id));
      if (existing.length === 0) continue;
      const listed = new Set(existing.map((e) => e.team_id));
      base[g] = [
        ...existing.map((e) => ({ team_id: e.team_id, note: e.note })),
        ...teamIds.filter((id) => !listed.has(id)).map((id) => ({ team_id: id, note: "" })),
      ];
    }
    return base;
  }

  function startNew() {
    setBoard(seedFrom(selected?.id ?? null));
    setMeta({
      season: selected?.season ?? new Date().getFullYear(),
      label: "",
      intro: "",
    });
    setEditingId(null);
    setEditorOpen(true);
  }

  function startEdit() {
    if (!selected) return;
    setBoard(seedFrom(selected.id));
    setMeta({ season: selected.season, label: selected.label, intro: selected.intro });
    setEditingId(selected.id);
    setEditorOpen(true);
  }

  function move(g: RankedGroup, index: number, direction: -1 | 1) {
    setBoard((prev) => {
      const list = [...prev[g]];
      const target = index + direction;
      if (target < 0 || target >= list.length) return prev;
      const a = list[index]!;
      const b = list[target]!;
      list[index] = b;
      list[target] = a;
      return { ...prev, [g]: list };
    });
  }

  return (
    <>
      <PageHeader
        eyebrow="Roster strength"
        title="Position Rankings"
        description="Who has the best QB room, backfield, receivers and tight ends — each group is led by its best player, with depth adding on top."
        action={
          isCommish ? (
            <div className="flex gap-2">
              {selected && (
                <Button size="sm" variant="outline" onClick={startEdit}>
                  <Pencil className="mr-1.5 h-3.5 w-3.5" /> Edit set
                </Button>
              )}
              <Button size="sm" onClick={startNew}>
                <Plus className="mr-1.5 h-3.5 w-3.5" /> New set
              </Button>
            </div>
          ) : undefined
        }
      />

      {editorOpen && (
        <section className="panel mb-6 p-5">
          <div className="mb-4 flex flex-wrap items-end gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                Season
              </label>
              <Input
                type="number"
                value={meta.season}
                onChange={(e) => setMeta({ ...meta, season: Number(e.target.value) })}
                className="w-28 bg-surface-2"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                Label
              </label>
              <Input
                value={meta.label}
                onChange={(e) => setMeta({ ...meta, label: e.target.value })}
                placeholder="Start of season"
                className="w-56 bg-surface-2"
              />
            </div>
            <div className="min-w-60 flex-1 space-y-1.5">
              <label className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                Intro (optional)
              </label>
              <Input
                value={meta.intro}
                onChange={(e) => setMeta({ ...meta, intro: e.target.value })}
                placeholder="Post-draft look at every roster."
                className="bg-surface-2"
              />
            </div>
          </div>

          <div className="mb-3 flex flex-wrap gap-1.5">
            {RANKED_GROUPS.map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setEditGroup(g)}
                className={`rounded-lg border px-2.5 py-1.5 text-[12px] font-semibold transition-colors ${
                  g === editGroup
                    ? "border-primary/60 bg-primary/10 text-foreground"
                    : "border-border bg-surface-2 text-muted-foreground hover:text-foreground"
                }`}
              >
                {POSITION_GROUP_LABELS[g]}
              </button>
            ))}
          </div>
          <p className="mb-3 text-xs text-muted-foreground">
            Overall roster is calculated automatically from these four groups.
          </p>

          <ol className="mb-4 space-y-2">
            {board[editGroup].map((entry, index) => (
              <li
                key={entry.team_id}
                className="flex items-center gap-2 rounded-lg border border-border bg-surface-2 p-2"
              >
                <span className="num w-7 text-center text-sm font-bold text-primary">{index + 1}</span>
                <span className="w-36 shrink-0 truncate text-sm font-semibold">
                  {teamById.get(entry.team_id)?.name}
                </span>
                <Input
                  value={entry.note}
                  placeholder="Short note…"
                  onChange={(e) =>
                    setBoard((prev) => {
                      const list = [...prev[editGroup]];
                      list[index] = { ...entry, note: e.target.value };
                      return { ...prev, [editGroup]: list };
                    })
                  }
                  className="h-9 flex-1 bg-card"
                />
                <div className="flex shrink-0 flex-col">
                  <button
                    onClick={() => move(editGroup, index, -1)}
                    className="text-muted-foreground transition-colors hover:text-foreground"
                    aria-label="Move up"
                  >
                    <ChevronUp className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => move(editGroup, index, 1)}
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
                const entries = RANKED_GROUPS.flatMap((g) =>
                  board[g].map((e, i) => ({
                    position_group: g,
                    team_id: e.team_id,
                    rank: i + 1,
                    note: e.note,
                  })),
                );
                const ok = await run(
                  () =>
                    saveEdition({
                      data: {
                        ...(editingId ? { id: editingId } : {}),
                        season: meta.season,
                        label: meta.label,
                        intro: meta.intro,
                        entries,
                      },
                    }),
                  "Position rankings published",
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

      <AutoRanksPanel />

      {editions.length === 0 ? (
        <p className="panel px-6 py-14 text-center text-sm text-muted-foreground">
          No position rankings posted yet.
        </p>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[220px_1fr]">
          <aside className="flex gap-2 overflow-x-auto lg:flex-col lg:overflow-visible">
            {editions.map((edition) => (
              <button
                key={edition.id}
                onClick={() => setSelectedId(edition.id)}
                className={`shrink-0 rounded-xl border px-4 py-3 text-left transition-colors ${
                  edition.id === selected?.id
                    ? "border-primary/60 bg-primary/10"
                    : "border-border bg-surface hover:border-primary/40"
                }`}
              >
                <p className="text-sm font-bold">{edition.label || "Position rankings"}</p>
                <p className="num text-[11px] uppercase tracking-widest text-muted-foreground">
                  {edition.season}
                </p>
              </button>
            ))}
          </aside>

          <section className="panel overflow-hidden">
            <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
              <div>
                <h2 className="text-lg font-bold uppercase tracking-tight">
                  {selected?.season} · {selected?.label || "Position rankings"}
                </h2>
                {selected?.intro && (
                  <p className="mt-1 text-sm text-muted-foreground">{selected.intro}</p>
                )}
              </div>
              {isCommish && selected && (
                <div className="flex shrink-0 items-center gap-2">
                <Button
                  size="sm"
                  variant={selected.is_published ? "default" : "outline"}
                  onClick={() =>
                    run(
                      () =>
                        publishEdition({ data: { id: selected.id, published: !selected.is_published } }),
                      selected.is_published
                        ? "Back to automatic rankings"
                        : "This set now shows on the home screen",
                    )
                  }
                >
                  {selected.is_published ? "Using this set" : "Use on home"}
                </Button>
                <button
                  className="text-muted-foreground transition-colors hover:text-destructive"
                  aria-label="Delete set"
                  onClick={() =>
                    run(() => removeEdition({ data: { id: selected.id } }), "Rankings deleted")
                  }
                >
                  <Trash2 className="h-4 w-4" />
                </button>
                </div>
              )}
            </div>

            <div className="flex flex-wrap gap-1.5 border-b border-border px-4 py-3">
              {POSITION_GROUPS.map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGroup(g)}
                  className={`rounded-lg border px-2.5 py-1.5 text-[12px] font-semibold transition-colors ${
                    g === group
                      ? "border-primary/60 bg-primary/10 text-foreground"
                      : "border-border bg-surface-2 text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {POSITION_GROUP_LABELS[g]}
                </button>
              ))}
            </div>

            {rows.length === 0 ? (
              <p className="px-6 py-12 text-center text-sm text-muted-foreground">
                Nothing ranked for {POSITION_GROUP_LABELS[group]} in this set.
              </p>
            ) : (
              <ol className="divide-y divide-border">
                {rows.map((row) => {
                  const team = teamById.get(row.team_id);
                  const prev = prevRanks.get(row.team_id);
                  const mine = myTeamId !== null && row.team_id === myTeamId;
                  return (
                    <li
                      key={row.id}
                      className={`flex items-start gap-4 px-5 py-3 ${mine ? MINE_ROW : ""}`}
                    >
                      <span className="num w-8 shrink-0 text-right text-xl font-bold text-primary">
                        {row.rank}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold">{team?.name}</span>
                          {mine && <YouTag />}
                          <span className="num text-[11px] uppercase tracking-widest text-muted-foreground">
                            {team?.abbrev}
                          </span>
                          <Movement
                            delta={prev ? prev - row.rank : 0}
                            hasPrev={prev !== undefined}
                          />
                          {row.score !== undefined && (
                            <span
                              className={`num rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${scoreTone(row.score).border} ${scoreTone(row.score).bg} ${scoreTone(row.score).text}`}
                              title="Composite grade from QB/RB/WR/TE ranks"
                            >
                              {row.score}
                            </span>
                          )}
                        </div>
                        {row.note && (
                          <p className="mt-0.5 text-sm text-muted-foreground">{row.note}</p>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </section>
        </div>
      )}
    </>
  );
}


/** Automatic team position ranks, calculated from the commissioner's player board. */
function AutoRanksPanel() {
  const { activeLeagueId } = useActiveLeague();
  const auto = useQuery(autoTeamRanksQuery(activeLeagueId));
  const entries = auto.data?.entries ?? [];
  const teams = auto.data?.teams ?? [];
  const [group, setGroup] = useState<RankedGroup | "OVERALL">("OVERALL");
  const [marketBusy, setMarketBusy] = useState(false);
  const refreshMarket = useServerFn(refreshMarketValueCache);
  const isCommish = useCommish();

  if (entries.length === 0) return null;


  const composite = auto.data?.composite ?? [];
  const nameFor = (id: string) => teams.find((t) => t.id === id)?.name ?? "Team";

  type AutoRow = {
    team_id: string;
    rank: number;
    score: number | undefined;
    surplus?: number;
    players: {
      name: string;
      rank: number;
      value: number;
      ros: number;
      role: string;
      offMarket: boolean;
    }[];
  };

  const rows: AutoRow[] =
    group === "OVERALL"
      ? composite.map((c) => ({ team_id: c.team_id, rank: c.rank, score: c.score, players: [] }))
      : entries
          .filter((e) => e.position_group === group)
          .sort((a, b) => a.rank - b.rank)
          .map((e) => ({
            team_id: e.team_id,
            rank: e.rank,
            score: e.score,
            surplus: e.surplus,
            players: e.players,
          }));

  const roleLabel: Record<string, string> = { starter: "Starter", flex: "Flex", insurance: "Depth" };

  return (
    <section className="panel mb-6 overflow-hidden">
      <div className="border-b border-border px-5 py-4">
        <div className="flex items-start gap-3">
          <h2 className="min-w-0 flex-1 text-sm font-bold uppercase tracking-wide">
            Automatic rankings
            <span className="ml-2 text-[11px] font-medium normal-case text-muted-foreground">
              {auto.data?.hasCustomBoard ? "your board + projected points" : "from projected points"}
            </span>
          </h2>
          {isCommish && (
            <Button
              size="sm"
              variant="outline"
              disabled={marketBusy}
              onClick={async () => {
                setMarketBusy(true);
                const res = await refreshMarket({});
                setMarketBusy(false);
                toast[res.error ? "error" : "success"](
                  res.error ? `Market check failed: ${res.error}` : `Market values refreshed (${res.saved})`,
                );
                await auto.refetch();
              }}
            >
              Market check
            </Button>
          )}
        </div>
        <p className="mt-1 text-[11px] text-muted-foreground">
          Value is rest-of-season points above a replacement player, counted by the lineup each team
          actually starts.
        </p>
      </div>

      <div className="flex flex-wrap gap-1.5 border-b border-border px-4 py-3">
        {(["OVERALL", ...RANKED_GROUPS] as const).map((g) => (
          <button
            key={g}
            type="button"
            onClick={() => setGroup(g)}
            className={`rounded-lg border px-2.5 py-1.5 text-[12px] font-semibold transition-colors ${
              g === group
                ? "border-primary/60 bg-primary/10 text-foreground"
                : "border-border bg-surface-2 text-muted-foreground hover:text-foreground"
            }`}
          >
            {POSITION_GROUP_LABELS[g as PositionGroup]}
          </button>
        ))}
      </div>
      <ol className="divide-y divide-border">
        {rows.map((row) => {
          const tone = row.score === undefined ? null : scoreTone(row.score);
          return (
            <li key={row.team_id} className="px-5 py-3">
              <div className="flex items-center gap-3">
                <span className="num w-6 text-right text-sm font-bold text-primary">{row.rank}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{nameFor(row.team_id)}</span>
                  {row.surplus !== undefined && (
                    <span className="block text-[11px] text-muted-foreground">
                      {row.surplus.toFixed(1)} pts above replacement
                    </span>
                  )}
                </span>
                {tone && (
                  <span
                    className={`shrink-0 rounded-md border px-2 py-1 text-xs font-bold tabular-nums ${tone.text} ${tone.bg} ${tone.border}`}
                  >
                    {row.score}
                  </span>
                )}
              </div>
              {row.players.length > 0 && (
                <ul className="mt-2 space-y-1 pl-9">
                  {row.players.map((p) => (
                    <li
                      key={`${row.team_id}-${p.name}`}
                      className="flex items-center gap-2 text-[11px] text-muted-foreground"
                    >
                      <span
                        className={`shrink-0 rounded border px-1 py-0.5 text-[9px] font-bold uppercase ${
                          p.role === "insurance"
                            ? "border-border text-muted-foreground"
                            : "border-primary/50 text-primary"
                        }`}
                      >
                        {roleLabel[p.role] ?? p.role}
                      </span>
                      <span className="min-w-0 flex-1 truncate text-foreground">
                        {p.name}
                        {p.rank ? ` · #${p.rank}` : ""}
                        {p.offMarket && <span title="Far from public market value"> ⚠</span>}
                      </span>
                      <span className="num shrink-0">{p.ros.toFixed(0)} proj</span>
                      <span className="num shrink-0 w-12 text-right text-foreground">
                        +{p.value.toFixed(1)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

