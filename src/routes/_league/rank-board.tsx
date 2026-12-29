import { useAskBeforeLeaving } from "@/lib/leave-guard";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Wand2 } from "lucide-react";
import { ChevronDown, ChevronUp, GripVertical, Plus, RotateCcw, Save, Search, Shield, X } from "lucide-react";
import { toast } from "sonner";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

import { useAuth } from "@/lib/auth";
import { overallFromAssist } from "@/lib/overall-board";
import { InjuryTag } from "@/components/league/injury-tag";
import { injuryInfo } from "@/lib/injury";
import { PageHeader } from "@/components/league/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { projectionBoardQuery, rankingBoardQuery } from "@/lib/rankings-queries";
import {
  resetRankingBoard,
  listBoardBackups,
  saveRankingBoard,
  searchRankablePlayers,
  getRankAssist,
  type BoardPlayer,
} from "@/lib/rankings.functions";
import { LoadingLine } from "@/components/loading";

export const Route = createFileRoute("/_league/rank-board")({
  head: () => ({
    meta: [
      { title: "Ranking Board — BB Sports" },
      {
        name: "description",
        content: "Build your own overall and positional player rankings and publish them to the league.",
      },
      { property: "og:title", content: "Ranking Board — BB Sports" },
      { property: "og:description", content: "Drag players into the order you believe in." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: RankBoardPage,
});

const TABS = ["ALL", "QB", "RB", "WR", "TE", "K", "DEF"] as const;
type Tab = (typeof TABS)[number];

function RankBoardPage() {
  const { isSiteAdmin: allowed } = useAuth();
  if (!allowed) {
    return (
      <div className="mx-auto max-w-sm pt-10">
        <div className="panel p-6">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-border bg-surface-2">
            <Shield className="h-5 w-5 text-primary" />
          </span>
          <h1 className="mt-4 text-xl font-extrabold">Site admin only</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            This master ranking board belongs to the platform owner.
          </p>
        </div>
      </div>
    );
  }
  return <RankBoardEditor />;
}

function RankBoardEditor() {
  const queryClient = useQueryClient();
  const board = useQuery(rankingBoardQuery);
  const projections = useQuery({ ...projectionBoardQuery, enabled: false });
  const save = useServerFn(saveRankingBoard);
  const reset = useServerFn(resetRankingBoard);
  const search = useServerFn(searchRankablePlayers);
  const assistFn = useServerFn(getRankAssist);
  const assist = useQuery({ queryKey: ["rank-assist"], queryFn: () => assistFn(), staleTime: 30 * 60_000 });
  const refById = useMemo(() => new Map((assist.data?.rows ?? []).map((r) => [r.player_id, r])), [assist.data]);
  const [autoOpen, setAutoOpen] = useState(false);
  const backupsFn = useServerFn(listBoardBackups);
  const [historyOpen, setHistoryOpen] = useState(false);
  const backups = useQuery({ queryKey: ["ranking-board", "backups"], queryFn: () => backupsFn(), enabled: historyOpen });
  const [undoStack, setUndoStack] = useState<BoardPlayer[][]>([]);

  const [draft, setDraft] = useState<BoardPlayer[] | null>(null);
  const [tab, setTab] = useState<Tab>("ALL");
  const [limit, setLimit] = useState(75);
  const [term, setTerm] = useState("");
  const [results, setResults] = useState<BoardPlayer[]>([]);
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  useAskBeforeLeaving(dirty);
  const [injuredOnly, setInjuredOnly] = useState(false);

  const players = draft ?? board.data?.players ?? [];

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const visible = useMemo(() => {
    const base = tab === "ALL" ? players : players.filter((p) => p.position === tab);
    return injuredOnly ? base.filter((p) => injuryInfo(p.injury_status)) : base;
  }, [players, tab, injuredOnly]);
  const injuredCount = useMemo(
    () => players.filter((p) => injuryInfo(p.injury_status)).length,
    [players],
  );
  const shown = visible.slice(0, limit);

  /** Reordering inside a position tab keeps the overall board in sync. */
  function applyOrder(nextVisible: BoardPlayer[]) {
    if (tab === "ALL") {
      setDraft(nextVisible.concat(players.slice(nextVisible.length)));
    } else {
      const slots: number[] = [];
      players.forEach((p, i) => {
        if (p.position === tab) slots.push(i);
      });
      const next = [...players];
      nextVisible.forEach((p, i) => {
        const slot = slots[i];
        if (slot !== undefined) next[slot] = p;
      });
      setDraft(next);
    }
    setDirty(true);
  }

  function reorderVisible(from: number, to: number) {
    if (to < 0 || to >= visible.length || from === to) return;
    applyOrder(arrayMove(visible, from, to));
  }

  function onDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const from = visible.findIndex((p) => p.player_id === active.id);
    const to = visible.findIndex((p) => p.player_id === over.id);
    reorderVisible(from, to);
  }

  function removePlayer(id: string) {
    setDraft(players.filter((p) => p.player_id !== id));
    setDirty(true);
  }

  function addPlayer(player: BoardPlayer) {
    if (players.some((p) => p.player_id === player.player_id)) {
      toast.info(`${player.full_name} is already on the board.`);
      return;
    }
    setDraft([...players, player]);
    setDirty(true);
    setResults([]);
    setTerm("");
    toast.success(`${player.full_name} added at the bottom — drag them up.`);
  }

  /**
   * Re-sort players inside their positions by the engine rank while keeping
   * every position's slots on the overall board where they are.
   * keepTop: how many of your own top guys per position stay untouched.
   */
  /** Whole board from scratch: our position order, placed overall near where each position is drafted. */
  function rebuildOverall() {
    const rows = assist.data?.rows ?? [];
    if (!rows.length) { toast.error("Reference rankings haven't loaded yet."); return; }
    const have = new Map(players.map((p) => [p.player_id, p]));
    const ordered = overallFromAssist(rows, assist.data?.anchors).slice(0, 300);
    const used = new Set<string>();
    const next = ordered.map((r) => {
      used.add(r.player_id);
      return have.get(r.player_id) ?? { player_id: r.player_id, overall_rank: 0, position: r.position, position_rank: 0, note: "", prev_overall_rank: null, full_name: r.full_name, nfl_team: r.nfl_team, headshot_url: r.headshot_url, injury_status: r.injury_status, proj_ppr: r.proj_ppr };
    });
    for (const p of players) if (!used.has(p.player_id)) next.push(p);
    setUndoStack((u) => [players, ...u].slice(0, 5));
    setDraft(next);
    setDirty(true);
    setAutoOpen(false);
    toast.success("Board rebuilt — QBs placed near where they're drafted. Review, then Save.");
  }

  function autoRank(positions: string[], keepTop: Record<string, number>, addMissing: boolean) {
    const rows = assist.data?.rows ?? [];
    if (!rows.length) { toast.error("Reference rankings haven't loaded yet."); return; }
    let next = [...players];
    let moved = 0;
    for (const pos of positions) {
      const engine = rows.filter((r) => r.position === pos).sort((a, b) => a.enginePosRank - b.enginePosRank);
      if (addMissing) {
        const have = new Set(next.map((p) => p.player_id));
        const limit = pos === "K" || pos === "DEF" ? 32 : 0;
        for (const r of engine.slice(0, limit)) {
          if (have.has(r.player_id)) continue;
          next.push({ player_id: r.player_id, overall_rank: 0, position: pos, position_rank: 0, note: "", prev_overall_rank: null, full_name: r.full_name, nfl_team: r.nfl_team, headshot_url: r.headshot_url, injury_status: r.injury_status, proj_ppr: r.proj_ppr });
        }
      }
      const slots: number[] = [];
      next.forEach((p, i) => { if (p.position === pos) slots.push(i); });
      const keep = keepTop[pos] ?? 0;
      const fixed = slots.slice(0, keep).map((i) => next[i]!);
      const rest = slots.slice(keep).map((i) => next[i]!);
      const er = new Map(engine.map((r) => [r.player_id, r.enginePosRank]));
      const sorted = [...rest].sort((a, b) => (er.get(a.player_id) ?? 999) - (er.get(b.player_id) ?? 999));
      sorted.forEach((p, i) => { if (rest[i]!.player_id !== p.player_id) moved++; });
      const ordered = [...fixed, ...sorted];
      const copy = [...next];
      slots.forEach((slot, i) => (copy[slot] = ordered[i]!));
      next = copy;
    }
    setUndoStack((u) => [players, ...u].slice(0, 5));
    setDraft(next);
    setDirty(true);
    setAutoOpen(false);
    toast.success(`${moved} players re-ranked. Review, then Save.`);
  }

  async function runSearch() {
    if (term.trim().length < 2) return;
    const res = await search({ data: { search: term } });
    setResults(res.players);
  }

  async function onSave() {
    setBusy(true);
    try {
      const res = await save({
        data: { players: players.map((p) => ({ player_id: p.player_id, note: p.note })) },
      });
      await queryClient.invalidateQueries({ queryKey: ["ranking-board"] });
      await queryClient.invalidateQueries({ queryKey: ["auto-team-ranks"] });
      setDraft(null);
      setDirty(false);
      toast.success(`Saved ${res.count} players. The league sees it now.`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save the board.");
    } finally {
      setBusy(false);
    }
  }

  async function onReset() {
    setBusy(true);
    try {
      void reset;
      const fresh = await queryClient.fetchQuery(projectionBoardQuery);
      setUndoStack((u) => [players, ...u].slice(0, 5));
      setDraft(fresh.players);
      setDirty(true);
      toast.success("Loaded the projection order. Nothing changes until you Save — Undo brings yours back.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not reset the board.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader
        eyebrow="Commissioner"
        title="Ranking Board"
        description={
          board.data?.source === "custom"
            ? "Your board is live across the app."
            : "Starting from the projection order — move anyone and save."
        }
        action={
          <div className="flex gap-2">
            <Button size="sm" variant="outline" disabled={busy} onClick={onReset}>
              <RotateCcw className="mr-1.5 h-3.5 w-3.5" /> Reset
            </Button>
            <Button size="sm" disabled={busy || !dirty} onClick={onSave}>
              <Save className="mr-1.5 h-3.5 w-3.5" /> Save
            </Button>
          </div>
        }
      />

      <div className="mb-4 flex gap-1 overflow-x-auto pb-1">
        {TABS.map((t) => (
          <button
            key={t}
            onClick={() => {
              setTab(t);
              setLimit(75);
            }}
            className={`h-9 shrink-0 rounded-md border px-3 text-xs font-bold uppercase tracking-widest ${
              tab === t
                ? "border-primary bg-primary/15 text-primary"
                : "border-border bg-surface-2 text-muted-foreground"
            }`}
          >
            {t === "ALL" ? "Overall" : t}
          </button>
        ))}
        <button
          onClick={() => {
            setInjuredOnly((v) => !v);
            setLimit(75);
          }}
          className={`h-9 shrink-0 rounded-md border px-3 text-xs font-bold uppercase tracking-widest ${
            injuredOnly
              ? "border-destructive bg-destructive/15 text-destructive"
              : "border-border bg-surface-2 text-muted-foreground"
          }`}
        >
          Injured {injuredCount}
        </button>
      </div>

      <div className="panel mb-3 p-3">
        <button className="flex w-full items-center justify-between text-left" onClick={() => setAutoOpen((v) => !v)}>
          <span className="flex items-center gap-2 text-sm font-bold"><Wand2 className="h-4 w-4 text-primary" /> Auto-rank</span>
          <span className="text-[11px] text-muted-foreground">
            {assist.isLoading ? "Loading references…" : assist.data?.sourceOk ? `Sleeper + our engine + production · wk ${assist.data.week}` : "Projections + production"}
          </span>
        </button>
        {undoStack.length > 0 && (
          <Button size="sm" variant="outline" className="mt-3 w-full" onClick={() => {
            const [prev, ...rest] = undoStack;
            setDraft(prev!);
            setUndoStack(rest);
            setDirty(rest.length > 0 || draft !== null);
            toast.success("Undone.");
          }}>
            <RotateCcw className="mr-1.5 h-3.5 w-3.5" /> Undo last auto-rank / reset
          </Button>
        )}
        {autoOpen && (
          <div className="mt-3 space-y-2">
            <p className="text-xs text-muted-foreground">
              Blends Sleeper's projections for the next four weeks, our engine's projection for this week and actual fantasy points per game (weighted more as the season goes on). Refreshes every week, arrows show movement since last week. Injured players slide down. Nothing is live until you hit Save.
            </p>
            <Button size="sm" variant="secondary" className="w-full justify-start" disabled={!assist.data} onClick={() => autoRank(["K", "DEF"], {}, true)}>
              Kickers & defenses — fully automatic
            </Button>
            <Button size="sm" variant="secondary" className="w-full justify-start" disabled={!assist.data} onClick={() => autoRank(["QB", "RB", "WR", "TE", "K", "DEF"], { QB: 15, RB: 30, WR: 36, TE: 12 }, true)}>
              Depth only — keep my top starters, sort everyone below
            </Button>
            <Button size="sm" variant="outline" className="w-full justify-start" disabled={!assist.data} onClick={() => (tab === "ALL" ? rebuildOverall() : autoRank([tab], {}, true))}>
              {tab === "ALL" ? "Rebuild the whole overall board" : `Re-rank ${tab} completely`}
            </Button>
          </div>
        )}
      </div>

      <div className="panel mb-3 p-3">
        <button className="flex w-full items-center justify-between text-left" onClick={() => setHistoryOpen((v) => !v)}>
          <span className="text-sm font-bold">Recent versions</span>
          <span className="text-[11px] text-muted-foreground">Bring back an earlier board</span>
        </button>
        {historyOpen && (
          <div className="mt-3 space-y-2">
            {backups.isLoading && <LoadingLine className="text-xs text-muted-foreground">Loading…</LoadingLine>}
            {backups.data?.length === 0 && <p className="text-xs text-muted-foreground">No earlier versions yet — one is kept every time the board gets replaced.</p>}
            {backups.data?.map((b) => (
              <div key={b.at} className="flex items-center justify-between gap-2 rounded-md border border-border bg-surface-2 px-3 py-2">
                <div className="min-w-0">
                  <div className="text-xs font-bold">{new Date(b.at).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</div>
                  <div className="truncate text-[11px] text-muted-foreground">{b.reason} · {b.players.length} players · {b.players.slice(0, 3).map((p) => p.full_name).join(", ")}</div>
                </div>
                <Button size="sm" variant="secondary" onClick={() => {
                  setUndoStack((u) => [players, ...u].slice(0, 5));
                  setDraft(b.players);
                  setDirty(true);
                  toast.success("Loaded that version. Hit Save to make it live.");
                }}>Load</Button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="panel mb-4 space-y-2 p-3">
        <div className="flex gap-2">
          <Input
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") void runSearch();
            }}
            placeholder="Add a player by name…"
            className="h-10 bg-surface-2"
          />
          <Button size="sm" variant="outline" className="h-10" onClick={() => void runSearch()}>
            <Search className="h-4 w-4" />
          </Button>
        </div>
        {results.length > 0 && (
          <ul className="space-y-1">
            {results.map((p) => (
              <li key={p.player_id} className="flex items-center gap-2 rounded-md border border-border bg-surface-2 p-2">
                <span className="min-w-0 flex-1 truncate text-sm font-medium">{p.full_name}</span>
                <span className="shrink-0 text-[11px] uppercase tracking-widest text-muted-foreground">
                  {p.position} {p.nfl_team}
                </span>
                <button
                  onClick={() => addPlayer(p)}
                  className="flex h-9 w-9 items-center justify-center rounded-md border border-border text-primary"
                  aria-label={`Add ${p.full_name}`}
                >
                  <Plus className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {board.isLoading && <LoadingLine className="text-sm text-muted-foreground">Loading the board…</LoadingLine>}

      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={shown.map((p) => p.player_id)} strategy={verticalListSortingStrategy}>
          <ol className="space-y-1.5">
            {shown.map((player, index) => (
              <SortableRow
                key={player.player_id}
                player={player}
                index={index}
                displayRank={tab === "ALL" ? index + 1 : index + 1}
                overallRank={players.findIndex((p) => p.player_id === player.player_id) + 1}
                onMove={(dir) => reorderVisible(index, index + dir)}
                onJump={(target) => reorderVisible(index, target - 1)}
                onRemove={() => removePlayer(player.player_id)}
                reference={refById.get(player.player_id)}
              />
            ))}
          </ol>
        </SortableContext>
      </DndContext>

      {visible.length > shown.length && (
        <Button variant="outline" className="mt-3 w-full" onClick={() => setLimit(limit + 75)}>
          Show more ({visible.length - shown.length} left)
        </Button>
      )}
    </>
  );
}

function SortableRow({
  player,
  displayRank,
  overallRank,
  onMove,
  onJump,
  onRemove,
  reference,
}: {
  reference?: { sleeperPosRank: number | null; enginePosRank: number; engineMove: number | null; ppg: number | null } | undefined;
  player: BoardPlayer;
  index: number;
  displayRank: number;
  overallRank: number;
  onMove: (dir: -1 | 1) => void;
  onJump: (rank: number) => void;
  onRemove: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: player.player_id,
  });
  const [rankText, setRankText] = useState("");

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`flex items-center gap-2 rounded-lg border border-border bg-surface-2 p-2 ${
        isDragging ? "opacity-70 ring-1 ring-primary" : ""
      }`}
    >
      <button
        {...attributes}
        {...listeners}
        className="flex h-10 w-7 shrink-0 touch-none items-center justify-center text-muted-foreground"
        aria-label={`Drag ${player.full_name}`}
      >
        <GripVertical className="h-4 w-4" />
      </button>

      <Input
        value={rankText}
        onChange={(e) => setRankText(e.target.value.replace(/\D/g, ""))}
        onBlur={() => {
          const n = Number(rankText);
          if (n > 0) onJump(n);
          setRankText("");
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") (e.target as HTMLInputElement).blur();
        }}
        inputMode="numeric"
        placeholder={String(displayRank)}
        className="h-10 w-12 shrink-0 bg-card px-1 text-center text-sm font-bold tabular-nums"
        aria-label={`Rank for ${player.full_name}`}
      />

      {player.headshot_url ? (
        <img decoding="async"
          src={player.headshot_url}
          alt=""
          loading="lazy"
          className="h-9 w-9 shrink-0 rounded-full border border-border object-cover"
        />
      ) : (
        <span className="h-9 w-9 shrink-0 rounded-full border border-border bg-card" />
      )}

      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5">
          <span className="min-w-0 truncate text-sm font-semibold">{player.full_name}</span>
          <InjuryTag status={player.injury_status} />
        </span>
        <span className="block text-[11px] uppercase tracking-widest text-muted-foreground">
          {player.position} {player.nfl_team} · overall {overallRank}
          {injuryInfo(player.injury_status) ? ` · ${injuryInfo(player.injury_status)!.label}` : ""}
        </span>
        {reference && (
          <span className="mt-0.5 flex gap-2 text-[10px] font-semibold tabular-nums text-muted-foreground">
            <span>Sleeper {reference.sleeperPosRank ? `${player.position}${reference.sleeperPosRank}` : "—"}</span>
            <span className="text-primary">
              Engine {player.position}{reference.enginePosRank}
              {reference.engineMove ? (
                <span className={reference.engineMove > 0 ? "ml-0.5 text-success" : "ml-0.5 text-destructive"}>
                  {reference.engineMove > 0 ? `▲${reference.engineMove}` : `▼${-reference.engineMove}`}
                </span>
              ) : null}
            </span>
            <span>{reference.ppg != null ? `${reference.ppg} ppg` : "no games"}</span>
          </span>
        )}
      </span>

      <span className="flex shrink-0 flex-col">
        <button onClick={() => onMove(-1)} className="px-1 text-muted-foreground" aria-label="Move up">
          <ChevronUp className="h-4 w-4" />
        </button>
        <button onClick={() => onMove(1)} className="px-1 text-muted-foreground" aria-label="Move down">
          <ChevronDown className="h-4 w-4" />
        </button>
      </span>

      <button
        onClick={onRemove}
        className="flex h-10 w-8 shrink-0 items-center justify-center text-muted-foreground"
        aria-label={`Remove ${player.full_name}`}
      >
        <X className="h-4 w-4" />
      </button>
    </li>
  );
}
