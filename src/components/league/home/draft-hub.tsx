import { said } from "@/lib/shown-toasts";
import { InviteMembersButton } from "@/components/league/invite-sheet";
import { useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Check, Copy, ListOrdered, Search, Users } from "lucide-react";

import { SectionCard } from "@/components/league/section-card";
import { LeagueStartGuide } from "@/components/league/home/league-start-guide";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useActiveLeague } from "@/lib/active-league";
import { draftStateQuery, leagueBundleQuery, leagueSettingsQuery, myDraftQueueQuery, teamOwnersQuery } from "@/lib/engine-queries";
import { minDraftRounds } from "@/lib/league-settings";
import { ClockPicker, RoundsStepper } from "@/components/league/clock-picker";
import { DraftTimeCard } from "@/components/draft/draft-time-card";
import { PlayoffLeagueCard } from "@/components/league/playoff-league-card";
import { claimTeam, saveDraftQueue, startLeagueDraft } from "@/lib/engine.functions";

const POS = ["ALL", "QB", "RB", "WR", "TE", "K", "DEF"];

/** Personal draft order lives on this device for this draft only. */
function usePersonalOrder(key: string) {
  const [order, setOrder] = useState<string[]>([]);
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const raw = window.sessionStorage.getItem(key);
      setOrder(raw ? (JSON.parse(raw) as string[]) : []);
    } catch {
      setOrder([]);
    }
  }, [key]);
  const save = (next: string[]) => {
    setOrder(next);
    if (typeof window !== "undefined") window.sessionStorage.setItem(key, JSON.stringify(next));
  };
  return [order, save] as const;
}

export function DraftHub() {
  const { activeLeagueId, activeLeague, isCommish } = useActiveLeague();
  const bundle = useQuery(leagueBundleQuery(activeLeagueId));
  const state = useQuery(draftStateQuery(activeLeagueId, { withBoard: true }));
  const queue = useQuery(myDraftQueueQuery(activeLeagueId));
  // Commissioners see who manages each team (username) so they know who still needs to join.
  const owners = useQuery({ ...teamOwnersQuery(activeLeagueId), enabled: Boolean(activeLeagueId && isCommish) });
  const qc = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const [rounds, setRounds] = useState(15);
  const [seconds, setSeconds] = useState(90);
  // Start from the league's saved draft settings; rounds never below starters + bench.
  const leagueSettings = useQuery(leagueSettingsQuery(activeLeagueId));
  const minRounds = leagueSettings.data ? minDraftRounds(leagueSettings.data.settings.slots) : 1;
  useEffect(() => {
    const d = leagueSettings.data?.settings.draft;
    if (!d) return;
    setRounds(Math.max(minDraftRounds(leagueSettings.data!.settings.slots), d.rounds));
    setSeconds(d.seconds_per_pick);
  }, [leagueSettings.data]);
  const [pos, setPos] = useState("ALL");
  const [q, setQ] = useState("");
  const [copied, setCopied] = useState(false);

  const draft = state.data?.draft ?? null;
  const teams = bundle.data?.teams ?? [];
  const myTeamId = bundle.data?.myTeamId ?? null;
  const [personal, setPersonal] = usePersonalOrder(`bb-draft-order-${activeLeagueId ?? "none"}-${draft?.id ?? "pre"}`);

  const invalidate = () => void qc.invalidateQueries({ queryKey: ["engine"] });

  const start = useMutation({
    mutationFn: () => startLeagueDraft({ data: { leagueId: activeLeagueId!, rounds: Math.max(minRounds, rounds), secondsPerPick: seconds } }),
    onSuccess: () => { setError(null); invalidate(); },
    onError: (e: Error) => setError((said(e.message) as string)),
  });
  const claim = useMutation({
    mutationFn: (teamId: string) => claimTeam({ data: { leagueId: activeLeagueId!, teamId } }),
    onSuccess: invalidate,
    onError: (e: Error) => setError((said(e.message) as string)),
  });
  const saveQueue = useMutation({
    mutationFn: (playerIds: string[]) => saveDraftQueue({ data: { leagueId: activeLeagueId!, playerIds } }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["engine", "draft-queue"] }),
    onError: (e: Error) => setError((said(e.message) as string)),
  });

  const queued = queue.data?.playerIds ?? [];
  const boardAll = state.data?.board ?? [];
  const byId = useMemo(() => new Map(boardAll.map((p) => [p.id, p])), [boardAll]);

  const board = useMemo(() => {
    const rank = new Map(personal.map((id, i) => [id, i]));
    const needle = q.trim().toLowerCase();
    return boardAll
      .filter((p) => (pos === "ALL" ? true : p.position === pos))
      .filter((p) => (needle ? p.name.toLowerCase().includes(needle) : true))
      .slice()
      .sort((a, b) => (rank.get(a.id) ?? 9999) - (rank.get(b.id) ?? 9999))
      .slice(0, 80);
  }, [boardAll, personal, pos, q]);

  const bump = (playerId: string, dir: -1 | 1) => {
    const list = personal.includes(playerId) ? personal.slice() : [...personal, playerId];
    const i = list.indexOf(playerId);
    const j = Math.min(Math.max(i + dir, 0), list.length - 1);
    [list[i], list[j]] = [list[j]!, list[i]!];
    setPersonal(list);
  };

  const toggleQueue = (playerId: string) => {
    const next = queued.includes(playerId) ? queued.filter((id) => id !== playerId) : [...queued, playerId];
    saveQueue.mutate(next);
  };

  const moveQueue = (index: number, dir: -1 | 1) => {
    const next = queued.slice();
    const j = index + dir;
    if (j < 0 || j >= next.length) return;
    [next[index], next[j]] = [next[j]!, next[index]!];
    saveQueue.mutate(next);
  };

  const live = draft && (draft.status === "live" || draft.status === "paused");
  const unclaimed = teams.filter((t) => !t.owner_user_id);
  const recent = (state.data?.picks ?? []).filter((p) => p.playerId).slice(-6).reverse();

  return (
    <>
      <PlayoffLeagueCard leagueId={activeLeagueId} inDraftHub />
      <LeagueStartGuide teams={teams} isCommish={!!isCommish} myTeamId={myTeamId} draftLive={!!live} queueSize={queued.length} />
      {!live && draft?.status !== "complete" && activeLeagueId && leagueSettings.data && (
        <DraftTimeCard
          leagueId={activeLeagueId}
          isCommish={!!isCommish}
          scheduledAt={leagueSettings.data.settings.draft.scheduled_at ?? null}
          autoStart={Boolean(leagueSettings.data.settings.draft.auto_start)}
          football={(activeLeague?.sport ?? "nfl") === "nfl"}
        />
      )}
      <SectionCard title={live ? "Draft is running" : "Draft setup"} eyebrow={activeLeague?.name ?? "League"} icon={ListOrdered}>
        {error && <p className="mb-3 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}

        {live ? (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Round {Math.floor((draft!.current_overall_pick - 1) / Math.max(teams.length, 1)) + 1}, pick {draft!.current_overall_pick}
              {draft!.status === "paused" ? " — paused by the commissioner." : "."}
            </p>
            <Button asChild><Link to="/draft">Open the draft room</Link></Button>
            {recent.length > 0 && (
              <ul className="divide-y divide-border rounded-lg border border-border">
                {recent.map((p) => (
                  <li key={p.id} className="flex items-center gap-2 px-3 py-2 text-xs">
                    <span className="num w-10 text-muted-foreground">{p.round}.{p.pickInRound}</span>
                    <span className="min-w-0 flex-1 truncate font-semibold">{p.playerName}</span>
                    <span className="text-muted-foreground">{p.position}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : isCommish ? (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Your league hasn't drafted yet. Get everyone in a seat, then start the snake draft.
            </p>

            {activeLeague?.inviteCode && (
              <div className="flex items-center gap-2 rounded-lg border border-border bg-surface-2 px-3 py-2">
                <span className="text-[11px] font-bold uppercase text-muted-foreground">Invite code</span>
                <span className="num flex-1 truncate font-semibold tracking-widest">{activeLeague.inviteCode}</span>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    void navigator.clipboard?.writeText(activeLeague.inviteCode!);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 1500);
                  }}
                >
                  {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                </Button>
                <InviteMembersButton leagueId={activeLeague.id} leagueName={activeLeague.name} inviteCode={activeLeague.inviteCode} />
              </div>
            )}

            <div>
              <p className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase text-muted-foreground">
                <Users className="h-3 w-3" /> Teams ({teams.length})
              </p>
              <ul className="divide-y divide-border rounded-lg border border-border">
                {teams.map((t) => {
                  const o = owners.data?.teams.find((x) => x.id === t.id);
                  const showName = o?.ownerName && o.ownerName !== o.ownerUsername ? o.ownerName : null;
                  return (
                    <li key={t.id} className="flex items-center gap-2 px-3 py-2 text-sm">
                      <span className="num w-6 text-muted-foreground">{t.draft_slot ?? "—"}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold">{t.name}</span>
                        <span className="block truncate text-[11px] text-muted-foreground">
                          {t.owner_user_id
                            ? o
                              ? <>{o.ownerUsername ? <span className="font-semibold text-foreground">@{o.ownerUsername}</span> : "No username"}{showName ? ` · ${showName}` : ""}</>
                              : "Loading…"
                            : "No manager yet — needs someone to join"}
                        </span>
                      </span>
                      <span className={`text-[11px] uppercase ${t.owner_user_id ? "text-success" : "text-muted-foreground"}`}>
                        {t.owner_user_id ? "Claimed" : "Open"}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between gap-3">
                <span className="min-w-0">
                  <span className="block text-sm">Rounds</span>
                  <span className="block text-[11px] text-muted-foreground">At least {minRounds}: one per starter and bench spot.</span>
                </span>
                <RoundsStepper min={minRounds} value={Math.max(minRounds, rounds)} onChange={setRounds} />
              </div>
              <div className="space-y-1.5">
                <span className="block text-sm">Pick clock</span>
                <ClockPicker value={seconds} onChange={setSeconds} />
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button onClick={() => start.mutate()} disabled={start.isPending}>
                {start.isPending ? "Setting the board…" : "Start snake draft"}
              </Button>
              <Button variant="outline" asChild><Link to="/league-settings">League settings</Link></Button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Waiting for the commissioner to start the draft. Build your queue below — if your clock runs out, your top queued
              player is drafted for you.
            </p>
            {!myTeamId && unclaimed.length > 0 && (
              <div>
                <p className="mb-2 text-sm font-semibold">Pick your seat</p>
                <div className="flex flex-wrap gap-2">
                  {unclaimed.map((t) => (
                    <Button key={t.id} size="sm" variant="outline" onClick={() => claim.mutate(t.id)}>
                      {t.draft_slot}. {t.name}
                    </Button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </SectionCard>

      {myTeamId && (
        <SectionCard title="Your queue" eyebrow="Auto-drafts in this order" icon={ListOrdered}>
          {queued.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nobody queued yet. Add players from the board below.</p>
          ) : (
            <ol className="divide-y divide-border rounded-lg border border-border">
              {queued.map((id, i) => {
                const p = byId.get(id);
                return (
                  <li key={id} className="flex items-center gap-2 px-3 py-2 text-sm">
                    <span className="num w-5 text-muted-foreground">{i + 1}</span>
                    <span className="min-w-0 flex-1 truncate font-semibold">{p?.name ?? "Drafted"}</span>
                    <span className="text-[11px] uppercase text-muted-foreground">{p?.position ?? ""}</span>
                    <Button size="icon" variant="ghost" className="h-9 w-9" aria-label="Move up" onClick={() => moveQueue(i, -1)}><ArrowUp className="h-3.5 w-3.5" /></Button>
                    <Button size="icon" variant="ghost" className="h-9 w-9" aria-label="Move down" onClick={() => moveQueue(i, 1)}><ArrowDown className="h-3.5 w-3.5" /></Button>
                    <Button size="sm" variant="ghost" className="text-destructive" onClick={() => toggleQueue(id)}>Remove</Button>
                  </li>
                );
              })}
            </ol>
          )}
        </SectionCard>
      )}

      <SectionCard title="Draft board" eyebrow="Your own order, only on this device" icon={Search}>
        <div className="relative mb-2">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search players…" className="h-11 bg-surface-2 pl-9" />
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
        <ul className="max-h-[55vh] divide-y divide-border overflow-y-auto rounded-lg border border-border">
          {board.map((p) => (
            <li key={p.id} className="flex items-center gap-1.5 px-2 py-2">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">{p.name}</span>
                <span className="block text-[11px] text-muted-foreground">{p.position} · {p.nflTeam}{p.injury ? ` · ${p.injury}` : ""}</span>
              </span>
              <Button size="icon" variant="ghost" className="h-9 w-9" aria-label="Rank higher for me" onClick={() => bump(p.id, -1)}><ArrowUp className="h-3.5 w-3.5" /></Button>
              <Button size="icon" variant="ghost" className="h-9 w-9" aria-label="Rank lower for me" onClick={() => bump(p.id, 1)}><ArrowDown className="h-3.5 w-3.5" /></Button>
              {myTeamId && (
                <Button size="sm" variant={queued.includes(p.id) ? "secondary" : "outline"} onClick={() => toggleQueue(p.id)}>
                  {queued.includes(p.id) ? "Queued" : "Queue"}
                </Button>
              )}
            </li>
          ))}
          {board.length === 0 && <li className="px-3 py-6 text-center text-sm text-muted-foreground">Nobody matches that search.</li>}
        </ul>
        {personal.length > 0 && (
          <button onClick={() => setPersonal([])} className="mt-2 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
            Reset my order
          </button>
        )}
      </SectionCard>
    </>
  );
}
