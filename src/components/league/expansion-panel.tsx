import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Crown, Shield, ShieldCheck, Sparkles } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  cancelExpansionFn,
  getExpansion,
  getExpansionDefaults,
  makeExpansionPickFn,
  saveProtectionsFn,
  startExpansionDraftFn,
  startExpansionFn,
} from "@/lib/expansion.functions";
import { ROOKIE_ENTRY_LABELS, type RookieEntry } from "@/lib/expansion";

const key = (leagueId: string) => ["engine", "expansion", leagueId];

export function ExpansionPanel({ leagueId, isCommish }: { leagueId: string | null; isCommish: boolean }) {
  const fetchState = useServerFn(getExpansion);
  const q = useQuery({
    queryKey: key(leagueId ?? ""),
    queryFn: () => fetchState({ data: { leagueId: leagueId! } }),
    enabled: Boolean(leagueId),
    refetchInterval: (query) => (query.state.data?.expansion?.status === "draft" ? 5000 : false),
  });
  if (!leagueId) return null;
  if (q.isLoading) return <p className="text-sm text-muted-foreground">Loading expansion…</p>;
  if (q.error || !q.data) return <p className="text-sm text-destructive">{(q.error as Error)?.message ?? "Couldn't load expansion."}</p>;
  const s = q.data;
  const exp = s.expansion;
  const teamName = (id: string) => s.teams.find((t) => t.id === id)?.name ?? "Team";

  return (
    <div className="space-y-3">
      <ExplainCard />
      {(!exp || exp.status === "complete") && isCommish && <StartCard leagueId={leagueId} />}
      {!exp && !isCommish && (
        <p className="rounded-xl border border-border bg-surface p-3 text-sm text-muted-foreground">
          No expansion right now. Your commissioner can start one in the offseason.
        </p>
      )}
      {exp && exp.status === "protect" && "myRoster" in s && (
        <ProtectStage leagueId={leagueId} isCommish={isCommish} state={s} teamName={teamName} />
      )}
      {exp && exp.status === "draft" && "pool" in s && <DraftStage leagueId={leagueId} isCommish={isCommish} state={s} teamName={teamName} />}
      {exp && exp.status !== "protect" && "picks" in s && <Results state={s} teamName={teamName} />}
    </div>
  );
}

type State = NonNullable<Awaited<ReturnType<typeof getExpansion>>>;
type Full = Extract<State, { myRoster: unknown }>;

function ExplainCard() {
  return (
    <div className="rounded-xl border border-dynasty/30 bg-dynasty/5 p-3 text-sm">
      <div className="mb-1 flex items-center gap-2 font-semibold text-dynasty">
        <Crown className="h-4 w-4" /> League expansion
      </div>
      <ol className="list-decimal space-y-0.5 pl-5 text-muted-foreground">
        <li>The commissioner adds 1–4 new franchises in the offseason.</li>
        <li>Every existing team protects its core (7–8 by default). Taxi players are safe automatically.</li>
        <li>New teams draft from everyone left unprotected. Each existing team can lose only one player.</li>
        <li>New teams get 3 years of their own picks and join the rookie draft.</li>
      </ol>
    </div>
  );
}

function StartCard({ leagueId }: { leagueId: string }) {
  const qc = useQueryClient();
  const loadDefaults = useServerFn(getExpansionDefaults);
  const start = useServerFn(startExpansionFn);
  const [addTeams, setAddTeams] = useState(2);
  const [protect, setProtect] = useState<number | null>(null);
  const [rounds, setRounds] = useState<number | null>(null);
  const [entry, setEntry] = useState<RookieEntry>("lottery");
  const defaults = useQuery({
    queryKey: [...key(leagueId), "defaults", addTeams],
    queryFn: () => loadDefaults({ data: { leagueId, addTeams } }),
  });
  useEffect(() => {
    if (defaults.data) {
      setProtect(defaults.data.protectCount);
      setRounds(defaults.data.rounds);
    }
  }, [defaults.data]);
  const m = useMutation({
    mutationFn: () => start({ data: { leagueId, addTeams, protectCount: protect ?? undefined, rounds: rounds ?? undefined, rookieEntry: entry } }),
    onSuccess: () => {
      toast.success("Expansion started — teams can now set protection lists.");
      qc.invalidateQueries({ queryKey: ["engine"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const maxRounds = defaults.data ? Math.max(1, Math.floor(defaults.data.teamCount / addTeams)) : 12;

  return (
    <div className="space-y-3 rounded-xl border border-border bg-surface p-3">
      <div className="text-sm font-semibold">Start an expansion</div>
      <Field label="New teams">
        <select className="h-9 rounded-md border border-border bg-background px-2 text-sm" value={addTeams} onChange={(e) => setAddTeams(Number(e.target.value))}>
          {[1, 2, 3, 4].map((n) => (
            <option key={n} value={n}>{n}</option>
          ))}
        </select>
      </Field>
      <Field label="Players each team protects" hint={defaults.data ? `Suggested ${defaults.data.protectCount} for ${defaults.data.teamCount} teams, ${defaults.data.rosterSize}-man rosters` : undefined}>
        <input type="number" min={3} max={20} className="h-9 w-20 rounded-md border border-border bg-background px-2 text-sm" value={protect ?? ""} onChange={(e) => setProtect(Number(e.target.value))} />
      </Field>
      <Field label="Expansion draft rounds" hint={`Max ${maxRounds} — each team can lose only one player`}>
        <input type="number" min={1} max={maxRounds} className="h-9 w-20 rounded-md border border-border bg-background px-2 text-sm" value={rounds ?? ""} onChange={(e) => setRounds(Number(e.target.value))} />
      </Field>
      <Field label="Rookie draft entry">
        <select className="h-9 rounded-md border border-border bg-background px-2 text-sm" value={entry} onChange={(e) => setEntry(e.target.value as RookieEntry)}>
          {(Object.keys(ROOKIE_ENTRY_LABELS) as RookieEntry[]).map((k) => (
            <option key={k} value={k}>{ROOKIE_ENTRY_LABELS[k]}</option>
          ))}
        </select>
      </Field>
      <p className="text-xs text-muted-foreground">
        New teams start without owners — invite managers from Leagues → Invite. Regenerate the schedule in settings afterward so they get games.
      </p>
      <Button className="w-full" disabled={m.isPending || !protect || !rounds} onClick={() => m.mutate()}>
        <Sparkles className="mr-1 h-4 w-4" /> Add {addTeams} team{addTeams > 1 ? "s" : ""}
      </Button>
    </div>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string | undefined; children: React.ReactNode }) {
  return (
    <label className="flex items-center justify-between gap-3">
      <span className="text-sm">
        {label}
        {hint && <span className="block text-xs text-muted-foreground">{hint}</span>}
      </span>
      {children}
    </label>
  );
}

function ProtectStage({ leagueId, isCommish, state, teamName }: { leagueId: string; isCommish: boolean; state: Full; teamName: (id: string) => string }) {
  const exp = state.expansion!;
  const qc = useQueryClient();
  const save = useServerFn(saveProtectionsFn);
  const startDraft = useServerFn(startExpansionDraftFn);
  const cancel = useServerFn(cancelExpansionFn);
  const [picked, setPicked] = useState<string[]>(state.myProtected);
  useEffect(() => setPicked(state.myProtected), [state.myProtected]);
  const isExpansionTeam = !!state.myTeamId && exp.newTeamIds.includes(state.myTeamId);
  const existing = state.teams.filter((t) => !exp.newTeamIds.includes(t.id));
  const refresh = () => qc.invalidateQueries({ queryKey: key(leagueId) });

  const saveM = useMutation({
    mutationFn: () => save({ data: { leagueId, teamId: state.myTeamId!, playerIds: picked } }),
    onSuccess: () => { toast.success("Protection list saved."); refresh(); },
    onError: (e: Error) => toast.error(e.message),
  });
  const draftM = useMutation({
    mutationFn: () => startDraft({ data: { leagueId } }),
    onSuccess: () => { toast.success("Expansion draft is live."); refresh(); },
    onError: (e: Error) => toast.error(e.message),
  });
  const cancelM = useMutation({
    mutationFn: () => cancel({ data: { leagueId } }),
    onSuccess: () => { toast.success("Expansion cancelled."); qc.invalidateQueries({ queryKey: ["engine"] }); },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-border bg-surface p-3 text-sm">
        <div className="font-semibold">Protection window</div>
        <p className="text-muted-foreground">
          Joining: {exp.newTeamIds.map(teamName).join(", ")} · {exp.rounds} rounds · {ROOKIE_ENTRY_LABELS[exp.rookieEntry]}
        </p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {existing.map((t) => (
            <span key={t.id} className={`rounded-full border px-2 py-0.5 text-xs ${exp.submittedTeamIds.includes(t.id) ? "border-primary/50 text-primary" : "border-border text-muted-foreground"}`}>
              {exp.submittedTeamIds.includes(t.id) ? "✓ " : ""}{t.abbr || t.name}
            </span>
          ))}
        </div>
        <p className="mt-2 text-xs text-muted-foreground">Lists stay secret until the draft starts. Teams that don't submit get their top {exp.protectCount} by dynasty value protected.</p>
      </div>

      {state.myTeamId && !isExpansionTeam && (
        <div className="rounded-xl border border-border bg-surface p-3">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-sm font-semibold">Your protected list</span>
            <span className={`text-xs font-semibold ${picked.length > exp.protectCount ? "text-destructive" : "text-muted-foreground"}`}>
              {picked.length}/{exp.protectCount}
            </span>
          </div>
          <ul className="divide-y divide-border">
            {state.myRoster.map((p) => {
              const on = picked.includes(p.id);
              return (
                <li key={p.id}>
                  <button
                    className="flex w-full items-center gap-2 py-2 text-left"
                    onClick={() => setPicked((cur) => (on ? cur.filter((x) => x !== p.id) : cur.length < exp.protectCount ? [...cur, p.id] : cur))}
                  >
                    {on ? <ShieldCheck className="h-4 w-4 text-dynasty" /> : <Shield className="h-4 w-4 text-muted-foreground" />}
                    <span className="w-8 text-xs text-muted-foreground">{p.position}</span>
                    <span className="flex-1 truncate text-sm">{p.name}</span>
                    <span className="text-xs text-muted-foreground">{p.age ? `${p.age}y · ` : ""}{p.value.toLocaleString()}</span>
                  </button>
                </li>
              );
            })}
          </ul>
          {state.myTaxi.length > 0 && (
            <p className="mt-2 text-xs text-muted-foreground">Taxi squad (safe): {state.myTaxi.map((p) => p.name).join(", ")}</p>
          )}
          <Button className="mt-2 w-full" disabled={saveM.isPending} onClick={() => saveM.mutate()}>Save protections</Button>
        </div>
      )}
      {isExpansionTeam && <p className="rounded-xl border border-dynasty/30 p-3 text-sm">You're an expansion team — sit tight while the league sets its lists.</p>}

      {isCommish && (
        <div className="flex gap-2">
          <Button className="flex-1" disabled={draftM.isPending} onClick={() => draftM.mutate()}>Lock lists & start draft</Button>
          <Button variant="outline" disabled={cancelM.isPending} onClick={() => cancelM.mutate()}>Cancel</Button>
        </div>
      )}
    </div>
  );
}

function DraftStage({ leagueId, isCommish, state, teamName }: { leagueId: string; isCommish: boolean; state: Full; teamName: (id: string) => string }) {
  const exp = state.expansion!;
  const qc = useQueryClient();
  const pick = useServerFn(makeExpansionPickFn);
  const [pos, setPos] = useState("ALL");
  const myTurn = exp.onClock === state.myTeamId;
  const canPick = myTurn || isCommish;
  const m = useMutation({
    mutationFn: (playerId: string) => pick({ data: { leagueId, playerId } }),
    onSuccess: (r) => {
      toast.success(r.finished ? "Expansion draft complete!" : "Pick in.");
      qc.invalidateQueries({ queryKey: ["engine"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const positions = useMemo(() => ["ALL", ...new Set(state.pool.map((p) => p.position).filter(Boolean))], [state.pool]);
  const pool = state.pool.filter((p) => pos === "ALL" || p.position === pos);

  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-dynasty/40 bg-dynasty/10 p-3 text-sm">
        <div className="font-semibold">Pick {exp.currentPick + 1} of {exp.totalPicks}</div>
        <div className="text-muted-foreground">On the clock: {exp.onClock ? teamName(exp.onClock) : "—"}{myTurn ? " (you)" : ""}</div>
      </div>
      <div className="flex gap-1.5 overflow-x-auto">
        {positions.map((p) => (
          <button key={p} onClick={() => setPos(p)} className={`h-8 shrink-0 rounded-lg border px-2.5 text-xs font-semibold ${pos === p ? "border-primary/60 bg-primary/15 text-primary" : "border-border text-muted-foreground"}`}>{p}</button>
        ))}
      </div>
      <ul className="divide-y divide-border rounded-xl border border-border bg-surface">
        {pool.length === 0 && <li className="p-3 text-sm text-muted-foreground">No eligible players left.</li>}
        {pool.map((p) => (
          <li key={p.id} className="flex items-center gap-2 px-3 py-2">
            <span className="w-8 text-xs text-muted-foreground">{p.position}</span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm">{p.name}</span>
              <span className="text-xs text-muted-foreground">from {teamName(p.fromTeamId)} · {p.age ? `${p.age}y · ` : ""}{p.value.toLocaleString()}</span>
            </span>
            {canPick && <Button size="sm" disabled={m.isPending} onClick={() => m.mutate(p.id)}>Draft</Button>}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Results({ state, teamName }: { state: Full; teamName: (id: string) => string }) {
  const exp = state.expansion!;
  return (
    <div className="space-y-3">
      {state.picks.length > 0 && (
        <div className="rounded-xl border border-border bg-surface p-3">
          <div className="mb-1 text-sm font-semibold">Expansion picks</div>
          <ul className="space-y-1 text-sm">
            {state.picks.map((p) => (
              <li key={p.pickNo} className="flex gap-2">
                <span className="w-6 text-muted-foreground">{p.pickNo}</span>
                <span className="flex-1 truncate">{teamName(p.teamId)}: {p.player.name} <span className="text-muted-foreground">({p.player.position})</span></span>
                <span className="text-xs text-muted-foreground">from {teamName(p.fromTeamId)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {exp.lists.length > 0 && (
        <details className="rounded-xl border border-border bg-surface p-3 text-sm">
          <summary className="cursor-pointer font-semibold">Protected lists</summary>
          <div className="mt-2 space-y-2">
            {exp.lists.map((l) => (
              <div key={l.teamId}>
                <div className="text-xs font-semibold">{teamName(l.teamId)}{l.autoFilled ? " (auto)" : ""}</div>
                <div className="text-xs text-muted-foreground">{l.players.map((p) => p.name).join(", ")}</div>
              </div>
            ))}
          </div>
        </details>
      )}
      {exp.status === "complete" && (
        <p className="text-xs text-muted-foreground">Done. Expansion teams join the rookie draft via {ROOKIE_ENTRY_LABELS[exp.rookieEntry].toLowerCase()} when you set the order.</p>
      )}
    </div>
  );
}
