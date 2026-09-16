import { useEffect, useMemo, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pause, Play, Search, Timer, Zap } from "lucide-react";

import { PageHeader } from "@/components/league/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useActiveLeague } from "@/lib/active-league";
import { draftStateQuery, leagueBundleQuery } from "@/lib/engine-queries";
import { autopickNow, claimTeam, makeDraftPick, setDraftStatus, startLeagueDraft, tickDraftClock } from "@/lib/engine.functions";

export const Route = createFileRoute("/_league/draft")({
  head: () => ({
    meta: [
      { title: "Draft Room — BB Sports" },
      { name: "description", content: "Live snake draft room: clock, queue, autopick and the full board for your league." },
      { property: "og:title", content: "Draft Room — BB Sports" },
      { property: "og:description", content: "Run your league's live snake draft right here." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: DraftPage,
});

const POS = ["ALL", "QB", "RB", "WR", "TE", "K", "DEF"];

function DraftPage() {
  const { activeLeagueId, activeLeague, isCommish } = useActiveLeague();
  const bundle = useQuery(leagueBundleQuery(activeLeagueId));
  const state = useQuery(draftStateQuery(activeLeagueId));
  const qc = useQueryClient();
  const [pos, setPos] = useState("ALL");
  const [q, setQ] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [remaining, setRemaining] = useState(0);

  const draft = state.data?.draft ?? null;
  const teams = bundle.data?.teams ?? [];
  const myTeamId = bundle.data?.myTeamId ?? null;
  const onClock = draft?.current_team_id ?? null;
  const myTurn = Boolean(myTeamId && onClock === myTeamId);

  // The moment the last pick is in, everyone lands on the recap.
  const navigate = useNavigate();
  useEffect(() => {
    if (draft?.status === "complete") void navigate({ to: "/draft-recap", replace: true });
  }, [draft?.status, navigate]);



  const invalidate = () => {
    void qc.invalidateQueries({ queryKey: ["engine"] });
  };

  const pick = useMutation({
    mutationFn: (playerId: string) => makeDraftPick({ data: { leagueId: activeLeagueId!, teamId: onClock!, playerId } }),
    onSuccess: () => { setError(null); invalidate(); },
    onError: (e: Error) => setError(e.message),
  });
  const start = useMutation({
    mutationFn: (cfg: { rounds: number; seconds: number }) =>
      startLeagueDraft({ data: { leagueId: activeLeagueId!, rounds: cfg.rounds, secondsPerPick: cfg.seconds } }),
    onSuccess: invalidate,
    onError: (e: Error) => setError(e.message),
  });
  const pause = useMutation({
    mutationFn: (status: "live" | "paused") => setDraftStatus({ data: { leagueId: activeLeagueId!, status } }),
    onSuccess: invalidate,
  });
  const auto = useMutation({
    mutationFn: () => autopickNow({ data: { leagueId: activeLeagueId!, teamId: onClock! } }),
    onSuccess: invalidate,
    onError: (e: Error) => setError(e.message),
  });
  const claim = useMutation({
    mutationFn: (teamId: string) => claimTeam({ data: { leagueId: activeLeagueId!, teamId } }),
    onSuccess: invalidate,
    onError: (e: Error) => setError(e.message),
  });

  // Clock + expiry sweep
  useEffect(() => {
    if (!draft?.pick_expires_at || draft.status !== "live") { setRemaining(0); return; }
    const end = new Date(draft.pick_expires_at).getTime();
    const id = setInterval(() => {
      const left = Math.max(0, Math.round((end - Date.now()) / 1000));
      setRemaining(left);
      if (left === 0 && activeLeagueId) void tickDraftClock({ data: { leagueId: activeLeagueId } }).then(invalidate);
    }, 1000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft?.pick_expires_at, draft?.status, activeLeagueId]);

  const teamName = (id: string | null) => teams.find((t) => t.id === id)?.name ?? "—";

  const board = useMemo(() => {
    const all = state.data?.board ?? [];
    const needle = q.trim().toLowerCase();
    return all
      .filter((p) => (pos === "ALL" ? true : p.position === pos))
      .filter((p) => (needle ? p.name.toLowerCase().includes(needle) : true))
      .slice(0, 120);
  }, [state.data, pos, q]);

  const myRoster = (state.data?.picks ?? []).filter((p) => p.teamId === myTeamId && p.playerId);
  const recent = (state.data?.picks ?? []).filter((p) => p.playerId).slice(-8).reverse();

  if (!activeLeagueId) return <p className="panel px-6 py-14 text-center text-sm text-muted-foreground">Loading your leagues…</p>;

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow={activeLeague?.name ?? "League"}
        title="Draft room"
        description="Snake draft, live clock, autopick if you stall. Everything is saved here the moment a pick is made."
      />

      {error && <p className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}

      {!myTeamId && (
        <div className="panel rounded-lg p-4">
          <p className="mb-2 text-sm font-semibold">Pick your seat</p>
          <div className="flex flex-wrap gap-2">
            {teams.filter((t) => !t.owner_user_id).map((t) => (
              <Button key={t.id} size="sm" variant="outline" onClick={() => claim.mutate(t.id)}>
                {t.draft_slot}. {t.name}
              </Button>
            ))}
          </div>
        </div>
      )}

      {!draft || draft.status === "not_started" ? (
        <div className="panel rounded-lg p-5 text-center">
          <p className="mb-1 text-sm font-semibold">No draft running</p>
          <p className="mb-4 text-xs text-muted-foreground">
            {isCommish ? "Start a 15-round snake draft with a 90 second clock." : "Waiting for the commissioner to start the draft."}
          </p>
          {isCommish && (
            <Button onClick={() => start.mutate({ rounds: 15, seconds: 90 })} disabled={start.isPending}>
              {start.isPending ? "Setting the board…" : "Start draft"}
            </Button>
          )}
        </div>
      ) : (
        <>
          <div className={`panel rounded-lg p-4 ${myTurn ? "border-primary/50 shadow-[var(--shadow-glow)]" : ""}`}>
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase text-muted-foreground">
                  Round {Math.floor((draft.current_overall_pick - 1) / Math.max(teams.length, 1)) + 1} · Pick {draft.current_overall_pick}
                </p>
                <p className="truncate font-display text-2xl uppercase">{myTurn ? "You're on the clock" : teamName(onClock)}</p>
              </div>
              <div className="text-right">
                <p className="num text-3xl font-bold text-primary">{draft.status === "paused" ? "—" : `${remaining}s`}</p>
                <p className="text-[10px] uppercase text-muted-foreground">{draft.status === "paused" ? "Paused" : "On the clock"}</p>
              </div>
            </div>
            {isCommish && (
              <div className="mt-3 flex gap-2">
                <Button size="sm" variant="outline" onClick={() => pause.mutate(draft.status === "paused" ? "live" : "paused")}>
                  {draft.status === "paused" ? <Play className="mr-1.5 h-3.5 w-3.5" /> : <Pause className="mr-1.5 h-3.5 w-3.5" />}
                  {draft.status === "paused" ? "Resume" : "Pause"}
                </Button>
                <Button size="sm" variant="outline" onClick={() => auto.mutate()} disabled={auto.isPending}>
                  <Zap className="mr-1.5 h-3.5 w-3.5" /> Autopick for {teamName(onClock)}
                </Button>
              </div>
            )}
          </div>

          {recent.length > 0 && (
            <div className="panel overflow-hidden rounded-lg">
              <p className="border-b border-border px-3 py-2 text-[10px] font-bold uppercase text-muted-foreground">Latest picks</p>
              <div className="divide-y divide-border">
                {recent.map((p) => (
                  <div key={p.id} className="flex items-center gap-2 px-3 py-2 text-xs">
                    <span className="num w-10 text-muted-foreground">{p.round}.{p.pickInRound}</span>
                    <span className="min-w-0 flex-1 truncate font-semibold">{p.playerName}</span>
                    <span className="text-muted-foreground">{p.position}</span>
                    <span className="w-24 truncate text-right text-muted-foreground">{teamName(p.teamId)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="panel rounded-lg p-3">
            <div className="relative mb-2">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search available players…" className="h-11 bg-surface-2 pl-9" />
            </div>
            <div className="mb-2 flex flex-wrap gap-1.5">
              {POS.map((p) => (
                <button
                  key={p}
                  onClick={() => setPos(p)}
                  className={`min-h-9 rounded-lg border px-3 text-xs font-semibold uppercase transition-colors ${
                    pos === p ? "border-primary/60 bg-primary/15 text-primary" : "border-border bg-surface text-muted-foreground"
                  }`}
                >
                  {p === "DEF" ? "D/ST" : p}
                </button>
              ))}
            </div>
            <div className="max-h-[50vh] divide-y divide-border overflow-y-auto rounded-lg border border-border">
              {board.map((p) => (
                <div key={p.id} className="flex items-center gap-2 px-3 py-2">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{p.name}</span>
                    <span className="block text-[11px] text-muted-foreground">{p.position} · {p.nflTeam}{p.injury ? ` · ${p.injury}` : ""}</span>
                  </span>
                  <Button size="sm" disabled={!myTurn || pick.isPending || draft.status !== "live"} onClick={() => pick.mutate(p.id)}>
                    Draft
                  </Button>
                </div>
              ))}
              {board.length === 0 && <p className="px-3 py-6 text-center text-sm text-muted-foreground">Nobody matches that search.</p>}
            </div>
          </div>

          <div className="panel rounded-lg p-3">
            <p className="mb-2 flex items-center gap-1.5 text-[10px] font-bold uppercase text-muted-foreground">
              <Timer className="h-3 w-3" /> Your roster ({myRoster.length})
            </p>
            <div className="grid gap-1.5">
              {myRoster.map((p) => (
                <div key={p.id} className="flex items-center gap-2 rounded-lg border border-border bg-surface px-3 py-2 text-xs">
                  <span className="w-10 font-bold text-primary">{p.position}</span>
                  <span className="min-w-0 flex-1 truncate">{p.playerName}</span>
                  <span className="text-muted-foreground">{p.nflTeam}</span>
                </div>
              ))}
              {myRoster.length === 0 && <p className="px-1 py-3 text-xs text-muted-foreground">No picks yet.</p>}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
