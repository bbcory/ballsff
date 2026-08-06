import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { Check, Plus, Trash2, X } from "lucide-react";

import { useCommish } from "@/lib/commish";
import { useLeague, useLeagueActions, useMyLeagueTeam } from "@/lib/league-hooks";
import { deleteTrade, proposeTrade, resolveTrade } from "@/lib/league.functions";
import { PageHeader } from "@/components/league/page-header";
import { StatusBadge } from "./index";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export const Route = createFileRoute("/_league/trades")({
  head: () => ({
    meta: [
      { title: "Trade Center — Balls League" },
      {
        name: "description",
        content: "Propose trades with players and draft picks, then let the commissioner approve and auto-update ownership.",
      },
      { property: "og:title", content: "Trade Center — Balls League" },
      { property: "og:description", content: "Propose, review and approve league trades." },
    ],
  }),
  component: TradesPage,
});

type Selection = Record<string, boolean>;

function TradesPage() {
  const data = useLeague();
  const { run } = useLeagueActions();
  const propose = useServerFn(proposeTrade);
  const resolve = useServerFn(resolveTrade);
  const remove = useServerFn(deleteTrade);

  const isCommish = useCommish();
  const { teamId: myTeamId } = useMyLeagueTeam();
  const teamById = new Map(data.teams.map((t) => [t.id, t]));

  const [open, setOpen] = useState(false);
  const [teamA, setTeamA] = useState(data.teams[0]?.id ?? "");
  const [teamB, setTeamB] = useState(data.teams[1]?.id ?? "");
  const [proposedBy, setProposedBy] = useState("");
  const [note, setNote] = useState("");
  const [selected, setSelected] = useState<Selection>({});
  const [touchedTeamA, setTouchedTeamA] = useState(false);

  // Default the proposing side to the team this device claimed.
  useEffect(() => {
    if (touchedTeamA || !myTeamId) return;
    setTeamA(myTeamId);
    setTeamB((prev) => (prev === myTeamId ? (data.teams.find((t) => t.id !== myTeamId)?.id ?? prev) : prev));
  }, [myTeamId, touchedTeamA, data.teams]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const saved = window.localStorage.getItem("league-my-name");
    if (saved) setProposedBy((prev) => prev || saved);
  }, []);

  const pending = data.trades.filter((t) => t.status === "pending");
  const settled = data.trades.filter((t) => t.status !== "pending");

  function assetsFor(teamId: string) {
    return {
      players: data.players.filter((p) => p.team_id === teamId),
      picks: data.picks
        .filter((p) => p.current_team_id === teamId)
        .sort((a, b) => a.year - b.year || a.round - b.round),
    };
  }

  function toggle(key: string) {
    setSelected((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  async function submit() {
    const items: {
      kind: "player" | "pick";
      id: string;
      label: string;
      from_team_id: string;
      to_team_id: string;
    }[] = [];
    for (const [from, to] of [
      [teamA, teamB],
      [teamB, teamA],
    ] as const) {
      const assets = assetsFor(from);
      for (const player of assets.players) {
        if (selected[`player:${player.id}`]) {
          items.push({
            kind: "player",
            id: player.id,
            label: `${player.name}${player.position ? ` (${player.position})` : ""}`,
            from_team_id: from,
            to_team_id: to,
          });
        }
      }
      for (const pick of assets.picks) {
        if (selected[`pick:${pick.id}`]) {
          items.push({
            kind: "pick",
            id: pick.id,
            label: `${pick.year} Round ${pick.round} (${teamById.get(pick.original_team_id)?.abbrev})`,
            from_team_id: from,
            to_team_id: to,
          });
        }
      }
    }
    const ok = await run(
      () =>
        propose({
          data: { team_a_id: teamA, team_b_id: teamB, proposed_by: proposedBy, note, items },
        }),
      "Trade proposed",
    );
    if (ok) {
      setSelected({});
      setNote("");
      setOpen(false);
    }
  }

  return (
    <>
      <PageHeader
        eyebrow="Trade center"
        title="Trades"
        description="Propose deals with players and picks. Approved trades move rosters and pick ownership automatically."
        action={
          <Button size="sm" onClick={() => setOpen((v) => !v)}>
            <Plus className="mr-1.5 h-3.5 w-3.5" /> {open ? "Close" : "Propose trade"}
          </Button>
        }
      />

      {open && (
        <section className="panel mb-6 p-5">
          <div className="mb-4 grid gap-3 sm:grid-cols-2">
            <TeamPicker
              label="Team A"
              value={teamA}
              onChange={(v) => {
                setTouchedTeamA(true);
                setTeamA(v);
              }}
              teams={data.teams}
            />
            <TeamPicker label="Team B" value={teamB} onChange={setTeamB} teams={data.teams} />
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {[teamA, teamB].map((teamId) => {
              const assets = assetsFor(teamId);
              const other = teamId === teamA ? teamB : teamA;
              return (
                <div key={teamId} className="rounded-xl border border-border bg-surface-2 p-4">
                  <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                    {teamById.get(teamId)?.name} sends to {teamById.get(other)?.abbrev}
                  </p>
                  <div className="max-h-64 space-y-1.5 overflow-y-auto pr-1">
                    {assets.players.map((player) => (
                      <AssetRow
                        key={player.id}
                        checked={!!selected[`player:${player.id}`]}
                        onToggle={() => toggle(`player:${player.id}`)}
                        label={player.name}
                        meta={player.position}
                      />
                    ))}
                    {assets.picks.map((pick) => (
                      <AssetRow
                        key={pick.id}
                        checked={!!selected[`pick:${pick.id}`]}
                        onToggle={() => toggle(`pick:${pick.id}`)}
                        label={`${pick.year} Round ${pick.round}`}
                        meta={
                          pick.original_team_id === teamId
                            ? "own"
                            : `via ${teamById.get(pick.original_team_id)?.abbrev}`
                        }
                      />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <Input
              value={proposedBy}
              onChange={(e) => setProposedBy(e.target.value)}
              placeholder="Your name"
              className="bg-surface-2"
            />
            <Input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Note (optional)"
              className="bg-surface-2"
            />
          </div>
          <Button className="mt-4" disabled={teamA === teamB} onClick={submit}>
            Submit proposal
          </Button>
          {teamA === teamB && (
            <p className="mt-2 text-xs text-destructive">Pick two different teams.</p>
          )}
        </section>
      )}

      <section className="mb-6">
        <h2 className="mb-3 text-sm font-bold uppercase tracking-widest text-muted-foreground">
          Pending · {pending.length}
        </h2>
        {pending.length === 0 ? (
          <p className="panel px-5 py-10 text-center text-sm text-muted-foreground">No pending trades.</p>
        ) : (
          <div className="space-y-3">
            {pending.map((trade) => (
              <TradeCard
                key={trade.id}
                trade={trade}
                items={data.tradeItems.filter((i) => i.trade_id === trade.id)}
                teamById={teamById}
                actions={
                  isCommish ? (
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        onClick={() => run(() => resolve({ data: { id: trade.id, accept: true } }), "Trade approved — rosters and picks updated")}
                      >
                        <Check className="mr-1 h-3.5 w-3.5" /> Approve
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => run(() => resolve({ data: { id: trade.id, accept: false } }), "Trade rejected")}
                      >
                        <X className="mr-1 h-3.5 w-3.5" /> Reject
                      </Button>
                    </div>
                  ) : null
                }
              />
            ))}
          </div>
        )}
      </section>

      <section>
        <h2 className="mb-3 text-sm font-bold uppercase tracking-widest text-muted-foreground">
          Trade log · {settled.length}
        </h2>
        {settled.length === 0 ? (
          <p className="panel px-5 py-10 text-center text-sm text-muted-foreground">No completed trades yet.</p>
        ) : (
          <div className="space-y-3">
            {settled.map((trade) => (
              <TradeCard
                key={trade.id}
                trade={trade}
                items={data.tradeItems.filter((i) => i.trade_id === trade.id)}
                teamById={teamById}
                actions={
                  isCommish ? (
                    <button
                      className="text-muted-foreground transition-colors hover:text-destructive"
                      aria-label="Delete trade"
                      onClick={() => run(() => remove({ data: { id: trade.id } }), "Trade removed")}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  ) : null
                }
              />
            ))}
          </div>
        )}
      </section>
    </>
  );
}

function TeamPicker({
  label,
  value,
  onChange,
  teams,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  teams: { id: string; name: string }[];
}) {
  return (
    <div className="space-y-1.5">
      <label className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">{label}</label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger className="bg-surface-2">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {teams.map((t) => (
            <SelectItem key={t.id} value={t.id}>
              {t.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function AssetRow({
  checked,
  onToggle,
  label,
  meta,
}: {
  checked: boolean;
  onToggle: () => void;
  label: string;
  meta: string;
}) {
  return (
    <label className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 transition-colors hover:bg-card">
      <Checkbox checked={checked} onCheckedChange={onToggle} />
      <span className="flex-1 truncate text-sm">{label}</span>
      <span className="num text-[11px] uppercase tracking-widest text-muted-foreground">{meta}</span>
    </label>
  );
}

function TradeCard({
  trade,
  items,
  teamById,
  actions,
}: {
  trade: { id: string; status: string; proposed_by: string; note: string; created_at: string; team_a_id: string; team_b_id: string };
  items: { id: string; label: string; from_team_id: string; to_team_id: string }[];
  teamById: Map<string, { abbrev: string; name: string }>;
  actions: React.ReactNode;
}) {
  return (
    <article className="panel p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="font-bold">
            {teamById.get(trade.team_a_id)?.abbrev} ↔ {teamById.get(trade.team_b_id)?.abbrev}
          </span>
          <StatusBadge status={trade.status} />
        </div>
        <span className="text-[11px] uppercase tracking-widest text-muted-foreground">
          {trade.proposed_by ? `${trade.proposed_by} · ` : ""}
          {new Date(trade.created_at).toLocaleDateString()}
        </span>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {[trade.team_a_id, trade.team_b_id].map((teamId) => {
          const received = items.filter((i) => i.to_team_id === teamId);
          return (
            <div key={teamId} className="rounded-lg border border-border bg-surface-2 p-3">
              <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-widest text-primary">
                {teamById.get(teamId)?.abbrev} receives
              </p>
              {received.length === 0 ? (
                <p className="text-sm text-muted-foreground">Nothing</p>
              ) : (
                <ul className="space-y-0.5 text-sm">
                  {received.map((item) => (
                    <li key={item.id}>{item.label}</li>
                  ))}
                </ul>
              )}
            </div>
          );
        })}
      </div>
      {trade.note && <p className="mt-3 text-sm text-muted-foreground">{trade.note}</p>}
      {actions && <div className="mt-3 flex justify-end">{actions}</div>}
    </article>
  );
}
