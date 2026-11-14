import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Play, RotateCcw, Save, Search, Trash2, Zap } from "lucide-react";

import { PageHeader } from "@/components/league/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useLeague, useMyLeagueTeam } from "@/lib/league-hooks";
import {
  deleteMockDraft,
  listMockDrafts,
  saveMockDraft,
} from "@/lib/mock-draft.functions";
import {
  addToRoster,
  aiPick,
  buildLineup,
  makeTeamNoise,
  normalizePosition,
  picksForSlot,
  roundForPick,
  slotForPick,
  type BoardPlayer,
  type MockPick,
} from "@/lib/mock-draft";
import { getMockBoard } from "@/lib/draft-room.functions";
import type { DraftBoardPlayer } from "@/lib/draft-board.server";
import { PlayerCard } from "@/components/draft/player-list";
import { cn } from "@/lib/utils";
import { useActiveLeague } from "@/lib/active-league";

export const Route = createFileRoute("/_league/mock-draft")({
  head: () => ({
    meta: [
      { title: "Mock Draft — BB Sports" },
      {
        name: "description",
        content:
          "Run a full 16-round snake mock draft against AI managers that pick off the league board with real roster needs.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:title", content: "Mock Draft — BB Sports" },
      {
        property: "og:description",
        content: "Pick your draft slot and mock against the rest of the league.",
      },
    ],
  }),
  component: MockDraftPage,
});

const POS_COLORS: Record<string, string> = {
  QB: "text-rose-300",
  RB: "text-emerald-300",
  WR: "text-sky-300",
  TE: "text-amber-300",
  K: "text-violet-300",
  DEF: "text-slate-300",
};

function ownerKeyFromStorage() {
  if (typeof window === "undefined") return "";
  return (window.localStorage.getItem("league-my-name") ?? "").trim();
}

const isSpecial = (pos: string) => pos === "K" || pos === "DEF";

/** K / DEF are ranked on separate boards, so push them below every skill player. */
function sortKey(p: { rank: number; position: string }) {
  return (isSpecial(normalizePosition(p.position)) ? 10000 : 0) + p.rank;
}

function MockDraftPage() {
  const league = useLeague();
  const { activeLeagueId, activeLeague } = useActiveLeague();
  const { espnTeamId, team: myTeam } = useMyLeagueTeam();
  const queryClient = useQueryClient();

  const saveFn = useServerFn(saveMockDraft);
  const deleteFn = useServerFn(deleteMockDraft);

  const [ownerName, setOwnerName] = useState("");
  useEffect(() => setOwnerName(ownerKeyFromStorage()), []);
  const ownerKey = ownerName.trim().toLowerCase();

  const savedQuery = useQuery({
    queryKey: ["mock-drafts", ownerKey],
    queryFn: () => listMockDrafts({ data: { ownerKey } }),
    enabled: ownerKey.length > 0,
  });

  const teams = useMemo(
    () => [...league.teams].sort((a, b) => a.sort_order - b.sort_order),
    [league.teams],
  );
  const teamCount = teams.length || 10;
  const rounds = 16;
  const totalPicks = teamCount * rounds;

  const mockBoardFn = useServerFn(getMockBoard);
  const { data: enriched = [], isPending: boardLoading, error: boardError } = useQuery({
    queryKey: ["mock-board", activeLeagueId],
    queryFn: () => mockBoardFn(),
    staleTime: 60_000,
  });
  const board = useMemo<BoardPlayer[]>(() => enriched.map((p) => ({
    id: p.id, rank: p.rank, name: p.name,
    position: normalizePosition(p.position), nfl_team: p.nflTeam,
  })), [enriched]);
  const displayById = useMemo(
    () => new Map(enriched.map((p) => [p.id, p])),
    [enriched],
  );
  const displayFor = (p: BoardPlayer): DraftBoardPlayer =>
    displayById.get(p.id) ?? {
      id: p.id, name: p.name, position: p.position, nflTeam: p.nfl_team,
      injury: "", headshot: null, rank: p.rank, adp: null, proj: 0, vor: 0,
      tier: 4, tierLabel: "Depth", bye: null, form: [], rookieLabel: null,
    };

  // Positional rank (QB1, RB2, …) derived from the board order within each position.
  const posRanks = useMemo(() => {
    const counts: Record<string, number> = {};
    const map: Record<string, string> = {};
    for (const p of board) {
      counts[p.position] = (counts[p.position] ?? 0) + 1;
      map[p.id] = `${p.position}${counts[p.position]}`;
    }
    return map;
  }, [board]);

  const mySlotDefault = Math.max(
    1,
    teams.findIndex((t) => t.id === myTeam?.id) + 1 || 1,
  );

  const [slot, setSlot] = useState(mySlotDefault);
  useEffect(() => setSlot(mySlotDefault), [mySlotDefault]);

  const [started, setStarted] = useState(false);
  const [picks, setPicks] = useState<MockPick[]>([]);
  const [noise, setNoise] = useState<number[]>([]);
  const [query, setQuery] = useState("");
  const [posFilter, setPosFilter] = useState("ALL");
  const [title, setTitle] = useState("");
  const [saving, setSaving] = useState(false);

  const takenIds = useMemo(() => new Set(picks.map((p) => p.player.name)), [picks]);
  const available = useMemo(
    () => board.filter((p) => !takenIds.has(p.name)),
    [board, takenIds],
  );

  const overall = picks.length + 1;
  const complete = started && (picks.length >= totalPicks || available.length === 0);
  const onClockSlot = complete ? 0 : slotForPick(overall, teamCount);
  const yourTurn = started && !complete && onClockSlot === slot;

  const rosters = useMemo(() => {
    const map: Record<number, MockPick[]> = {};
    for (const p of picks) (map[p.slot] ??= []).push(p);
    return map;
  }, [picks]);

  const start = () => {
    if (board.length < teamCount * 2) {
      toast.error("Import more players on the Player Rankings page first.");
      return;
    }
    setPicks([]);
    setNoise(makeTeamNoise(teamCount));
    setTitle("");
    setStarted(true);
  };

  const makePick = useCallback(
    (player: BoardPlayer, pickSlot: number, pickOverall: number) => {
      const team = teams[pickSlot - 1];
      const entry: MockPick = {
        overall: pickOverall,
        round: roundForPick(pickOverall, teamCount),
        slot: pickSlot,
        teamName: team?.name ?? `Team ${pickSlot}`,
        isUser: pickSlot === slot,
        player: {
          name: player.name,
          position: normalizePosition(player.position),
          nfl_team: player.nfl_team,
          rank: player.rank,
        },
      };
      setPicks((prev) => [...prev, entry]);
    },
    [teams, teamCount, slot],
  );

  // AI runs the clock whenever it isn't your turn.
  useEffect(() => {
    if (!started || complete || yourTurn) return;
    const timer = setTimeout(() => {
      const pool = available;
      if (pool.length === 0) return;
      const roster: Record<string, number> = {};
      for (const p of rosters[onClockSlot] ?? []) addToRoster(roster, p.player.position);

      // AI teams always spend their final two picks on a defense and a kicker.
      const picksLeft = picksForSlot(onClockSlot, teamCount, rounds).filter(
        (o) => o >= overall,
      ).length;
      const missing = (["DEF", "K"] as const).filter((pos) => (roster[pos] ?? 0) < 1);
      if (missing.length > 0 && picksLeft <= missing.length) {
        const want = missing[0]!;
        const forced = pool.find((p) => normalizePosition(p.position) === want);
        if (forced) {
          makePick(forced, onClockSlot, overall);
          return;
        }
      }

      const choice = aiPick(
        pool,
        roster,
        roundForPick(overall, teamCount),
        rounds,
        noise[onClockSlot - 1] ?? 1,
      );
      if (choice) makePick(choice, onClockSlot, overall);
    }, 260);
    return () => clearTimeout(timer);
  }, [
    started,
    complete,
    yourTurn,
    available,
    rosters,
    onClockSlot,
    overall,
    teamCount,
    noise,
    makePick,
  ]);

  const myRoster = rosters[slot] ?? [];
  const myLineup = useMemo(() => buildLineup(myRoster), [myRoster]);

  // Same rule the AI follows: your last picks must fill DEF and K if you still need them.
  const forcedPos = useMemo(() => {
    if (!started || complete) return null;
    const have = new Set(myRoster.map((p) => p.player.position));
    const missing = (["DEF", "K"] as const).filter((pos) => !have.has(pos));
    if (missing.length === 0) return null;
    const picksLeft = picksForSlot(slot, teamCount, rounds).filter((o) => o >= overall).length;
    return picksLeft <= missing.length ? missing[0]! : null;
  }, [started, complete, myRoster, slot, teamCount, rounds, overall]);

  const term = query.trim().toLowerCase();
  const listed = available
    .filter((p) => (forcedPos ? p.position === forcedPos : true))
    .filter((p) => (posFilter === "ALL" || forcedPos ? true : p.position === posFilter))
    .filter((p) =>
      !term ? true : p.name.toLowerCase().includes(term) || p.nfl_team.toLowerCase().includes(term),
    )
    .slice(0, 120);


  const save = async () => {
    if (!ownerKey) {
      toast.error("Add your name below so the mock saves under you.");
      return;
    }
    setSaving(true);
    try {
      await saveFn({
        data: {
          ownerKey,
          ownerName,
          espnTeamId: espnTeamId ?? null,
          title: title || `Slot ${slot} mock`,
          slot,
          rounds,
          teamCount,
          picks,
        },
      });
      toast.success("Mock draft saved.");
      await queryClient.invalidateQueries({ queryKey: ["mock-drafts", ownerKey] });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't save that mock.");
    }
    setSaving(false);
  };

  const remove = async (id: string) => {
    await deleteFn({ data: { id, ownerKey } });
    await queryClient.invalidateQueries({ queryKey: ["mock-drafts", ownerKey] });
  };

  return (
    <>
      <PageHeader
        eyebrow="Draft prep"
        title="Mock Draft"
        description="Pick a slot and mock 16 rounds against AI managers that draft off the league board and fill real roster needs. Every run is different."
      />

      <Link to="/dynasty-mock" className="mb-4 flex items-center justify-between gap-2 rounded-xl border border-dynasty/40 bg-dynasty/10 px-3 py-2.5">
        <span className="min-w-0">
          <span className="block text-sm font-bold">{activeLeague?.isDynasty ? "Dynasty league? Mock your startup here" : "Dynasty mock draft"}</span>
          <span className="block text-[11px] text-muted-foreground">Uses the live dynasty rankings: age, trade market and your league's scoring.</span>
        </span>
        <span className="shrink-0 text-xs font-black uppercase text-dynasty">Open</span>
      </Link>

      {!started ? (
        <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
          <section className="panel p-5">
            <h2 className="text-sm font-bold uppercase tracking-widest text-muted-foreground">
              Pick your draft slot
            </h2>
            <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-4">
              {teams.map((t, i) => (
                <button
                  key={t.id}
                  onClick={() => setSlot(i + 1)}
                  className={cn(
                    "rounded-lg border border-border bg-surface-2 px-2 py-2.5 text-left transition-colors hover:border-primary/60",
                    slot === i + 1 && "border-primary bg-primary/10",
                  )}
                >
                  <div className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
                    Pick {i + 1}
                  </div>
                  <div className="truncate text-sm font-semibold">{t.abbrev || t.name}</div>
                </button>
              ))}
            </div>
            <p className="mt-4 text-xs text-muted-foreground">
              {boardLoading ? "Loading draft board…" : boardError ? "Draft board unavailable — please try again." : `${board.length} players on the board`} · {teamCount} teams · {rounds} rounds ·{" "}
              {totalPicks} total picks
              {!boardLoading && !boardError && board.length < totalPicks && (
                <span className="text-warning">
                  {" "}
                  — the available pool cannot fill every round.
                </span>
              )}
            </p>
            <Button className="mt-4" onClick={start} disabled={boardLoading || !!boardError || board.length < teamCount * 2}>
              <Play className="h-4 w-4" /> Start mock draft
            </Button>
          </section>

          <section className="panel p-5">
            <h2 className="text-sm font-bold uppercase tracking-widest text-muted-foreground">
              Your saved mocks
            </h2>
            <div className="mt-3 space-y-1.5">
              <label className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                Saving as
              </label>
              <Input
                value={ownerName}
                maxLength={60}
                placeholder="Your name"
                onChange={(e) => setOwnerName(e.target.value)}
              />
            </div>
            <div className="mt-4 space-y-2">
              {(savedQuery.data ?? []).length === 0 && (
                <p className="text-sm text-muted-foreground">
                  Nothing saved yet — finish a mock and save it here.
                </p>
              )}
              {(savedQuery.data ?? []).map((m) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-border bg-surface-2 px-3 py-2"
                >
                  <button
                    className="min-w-0 flex-1 text-left"
                    onClick={() => {
                      setPicks(m.picks ?? []);
                      setSlot(m.slot);
                      setStarted(true);
                    }}
                  >
                    <div className="truncate text-sm font-semibold">{m.title}</div>
                    <div className="text-xs text-muted-foreground">
                      Slot {m.slot} · {(m.picks ?? []).length} picks ·{" "}
                      {new Date(m.created_at).toLocaleDateString()}
                    </div>
                  </button>
                  <button
                    className="text-muted-foreground transition-colors hover:text-destructive"
                    onClick={() => void remove(m.id)}
                    aria-label="Delete mock"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </section>
        </div>
      ) : (
        <div className="space-y-4">
          <section className="panel flex flex-wrap items-center justify-between gap-3 p-4">
            <div>
              <div className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
                {complete ? "Draft complete" : `Round ${roundForPick(overall, teamCount)} · Pick ${overall}`}
              </div>
              <div className="text-lg font-extrabold uppercase tracking-tight">
                {complete
                  ? `${myRoster.length} players drafted`
                  : yourTurn
                    ? "You're on the clock"
                    : `${teams[onClockSlot - 1]?.name ?? "AI"} is picking…`}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {complete && (
                <>
                  <Input
                    value={title}
                    maxLength={80}
                    placeholder="Name this mock"
                    className="w-44"
                    onChange={(e) => setTitle(e.target.value)}
                  />
                  <Button onClick={() => void save()} disabled={saving}>
                    <Save className="h-4 w-4" /> {saving ? "Saving…" : "Save"}
                  </Button>
                </>
              )}
              <Button variant="outline" onClick={() => setStarted(false)}>
                <RotateCcw className="h-4 w-4" /> New mock
              </Button>
            </div>
          </section>

          <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
            <section className="panel p-4">
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative flex-1 min-w-40">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    className="pl-9"
                    value={query}
                    placeholder="Search available players"
                    onChange={(e) => setQuery(e.target.value)}
                  />
                </div>
                <div className="flex gap-1">
                  {["ALL", "QB", "RB", "WR", "TE", "K", "DEF"].map((p) => (
                    <button
                      key={p}
                      onClick={() => setPosFilter(p)}
                      className={cn(
                        "rounded-md border border-border px-2 py-1.5 text-xs font-semibold",
                        posFilter === p ? "border-primary bg-primary/10" : "bg-surface-2",
                      )}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>

              {forcedPos && (
                <p className="mt-3 rounded-md border border-amber-400/40 bg-amber-400/10 px-3 py-2 text-xs font-semibold text-amber-200">
                  Roster requirement: you're out of spare picks, so this pick must be a{" "}
                  {forcedPos === "DEF" ? "defense" : "kicker"}.
                </p>
              )}

              <ul className="mt-3 max-h-[560px] space-y-1.5 overflow-y-auto pr-1">
                {listed.map((p) => {
                  const d = displayFor(p);
                  return (
                    <li key={p.id}>
                      <PlayerCard
                        player={d}
                        queued={false}
                        queueIndex={-1}
                        myTurn={yourTurn}
                        onQueueToggle={() => {}}
                        onDraft={() => (yourTurn ? makePick(p, slot, overall) : toast.error("Wait for your pick"))}
                      />
                    </li>
                  );
                })}
                {listed.length === 0 && (
                  <li className="py-6 text-center text-sm text-muted-foreground">
                    No players left matching that.
                  </li>
                )}
              </ul>
            </section>

            <div className="space-y-4">
              <section className="panel p-4">
                <h2 className="text-sm font-bold uppercase tracking-widest text-muted-foreground">
                  Your roster ({myRoster.length})
                </h2>
                <ul className="mt-2 space-y-1">
                  {myLineup.starters.map((row, i) => (
                    <li
                      key={`${row.label}-${i}`}
                      className={cn(
                        "flex items-center gap-2 rounded-md px-2.5 py-1.5 text-sm",
                        row.pick ? "bg-surface-2" : "border border-dashed border-border",
                      )}
                    >
                      <span className="w-12 text-xs font-bold uppercase tracking-widest text-muted-foreground">
                        {row.label}
                      </span>
                      {row.pick ? (
                        <>
                          <span className="flex-1 truncate font-semibold">
                            {row.pick.player.name}
                          </span>
                          <span className="text-xs text-muted-foreground">R{row.pick.round}</span>
                          <span
                            className={cn(
                              "w-8 text-right text-xs font-bold",
                              POS_COLORS[row.pick.player.position] ?? "text-muted-foreground",
                            )}
                          >
                            {row.pick.player.position}
                          </span>
                        </>
                      ) : (
                        <span className="flex-1 text-xs text-muted-foreground">Empty</span>
                      )}
                    </li>
                  ))}
                </ul>

                <h3 className="mt-4 text-xs font-bold uppercase tracking-widest text-muted-foreground">
                  Bench ({myLineup.bench.length})
                </h3>
                <ul className="mt-2 space-y-1">
                  {myLineup.bench.map((p) => (
                    <li
                      key={p.overall}
                      className="flex items-center gap-2 rounded-md bg-surface-2 px-2.5 py-1.5 text-sm"
                    >
                      <span className="w-12 text-xs text-muted-foreground">BN</span>
                      <span className="flex-1 truncate font-semibold">{p.player.name}</span>
                      <span className="text-xs text-muted-foreground">R{p.round}</span>
                      <span
                        className={cn(
                          "w-8 text-right text-xs font-bold",
                          POS_COLORS[p.player.position] ?? "text-muted-foreground",
                        )}
                      >
                        {p.player.position}
                      </span>
                    </li>
                  ))}
                  {myLineup.bench.length === 0 && (
                    <li className="py-2 text-sm text-muted-foreground">No bench players yet.</li>
                  )}
                </ul>
              </section>


              <section className="panel p-4">
                <h2 className="flex items-center gap-1.5 text-sm font-bold uppercase tracking-widest text-muted-foreground">
                  <Zap className="h-3.5 w-3.5" /> Draft log
                </h2>
                <ul className="mt-2 max-h-72 space-y-1 overflow-y-auto pr-1">
                  {[...picks].reverse().map((p) => (
                    <li
                      key={p.overall}
                      className={cn(
                        "flex items-center gap-2 rounded-md px-2.5 py-1.5 text-xs",
                        p.isUser ? "bg-primary/10 text-foreground" : "bg-surface-2",
                      )}
                    >
                      <span className="w-10 text-muted-foreground">
                        {p.round}.{String(((p.overall - 1) % teamCount) + 1).padStart(2, "0")}
                      </span>
                      <span className="w-20 truncate text-muted-foreground">{p.teamName}</span>
                      <span className="flex-1 truncate font-semibold">{p.player.name}</span>
                      <span className={cn("font-bold", POS_COLORS[p.player.position] ?? "")}>
                        {p.player.position}
                      </span>
                    </li>
                  ))}
                  {picks.length === 0 && (
                    <li className="py-3 text-sm text-muted-foreground">Draft hasn't started.</li>
                  )}
                </ul>
              </section>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
