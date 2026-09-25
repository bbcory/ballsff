import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Sparkles, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { PlayerHead, PosChip } from "@/components/draft/shared";
import { leagueRostersQuery } from "@/lib/engine-queries";
import { dynastyOverviewQuery } from "@/lib/dynasty-queries";
import { pickLabel } from "@/lib/dynasty";
import { proposeLeagueTrade } from "@/lib/engine.functions";
import { gradeTrade } from "@/lib/trade.functions";
import { suggestPackagesFn } from "@/lib/trade-block.functions";
import { logAction } from "@/lib/activity";
import type { PackageSuggestion, TradeHubData } from "@/lib/trade-block-types";

export interface OfferDraft {
  otherTeam: string;
  send: string[];
  receive: string[];
  sendPicks: string[];
  receivePicks: string[];
}

export const emptyDraft: OfferDraft = {
  otherTeam: "",
  send: [],
  receive: [],
  sendPicks: [],
  receivePicks: [],
};

/**
 * One offer builder shared by the whole hub. Anything tapped anywhere in the
 * hub lands here already filled in, and the fairness read updates on every
 * change.
 */
export function OfferBuilder({
  leagueId,
  myTeamId,
  hub,
  draft,
  setDraft,
  onSent,
}: {
  leagueId: string;
  myTeamId: string;
  hub: TradeHubData | undefined;
  draft: OfferDraft;
  setDraft: (next: OfferDraft) => void;
  onSent: () => void;
}) {
  const qc = useQueryClient();
  const rosters = useQuery(leagueRostersQuery(leagueId));
  const dynasty = useQuery(dynastyOverviewQuery(leagueId));
  const propose = useServerFn(proposeLeagueTrade);
  const grade = useServerFn(gradeTrade);
  const suggest = useServerFn(suggestPackagesFn);

  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [ideas, setIdeas] = useState<PackageSuggestion[]>([]);

  const teams = hub?.teams ?? [];
  const rows = useMemo(() => rosters.data?.rows ?? [], [rosters.data]);
  const teamName = (id: string) => teams.find((t) => t.id === id)?.name ?? "Team";

  const rosterOf = (id: string) => rows.filter((r) => r.teamId === id).sort((a, b) => a.rank - b.rank);
  const picksOf = (id: string) =>
    (dynasty.data?.enabled ? dynasty.data.picks : []).filter((p) => p.currentTeamId === id && !p.used);

  const valueOf = (id: string) => hub?.players.find((p) => p.playerId === id)?.value ?? 0;
  const sendValue = draft.send.reduce((s, id) => s + valueOf(id), 0);
  const receiveValue = draft.receive.reduce((s, id) => s + valueOf(id), 0);
  const hasPieces =
    draft.send.length + draft.receive.length + draft.sendPicks.length + draft.receivePicks.length > 0;

  const untouchable = (id: string) =>
    hub?.players.find((p) => p.playerId === id)?.status === "untouchable";

  // Fairness read, refreshed whenever the pieces change.
  const gradeQuery = useQuery({
    queryKey: ["trade-hub-grade", leagueId, myTeamId, draft.otherTeam, draft.send, draft.receive],
    queryFn: () =>
      grade({
        data: {
          leagueId,
          teamAId: myTeamId,
          teamBId: draft.otherTeam,
          sendA: draft.send,
          sendB: draft.receive,
        },
      }),
    enabled: Boolean(draft.otherTeam) && draft.send.length > 0 && draft.receive.length > 0,
    staleTime: 60_000,
  });

  // Balancing ideas whenever they are sending more than we are.
  useEffect(() => {
    const wantValue = Math.round((receiveValue - sendValue) * 10) / 10;
    if (!draft.otherTeam || draft.receive.length === 0 || wantValue <= 1) {
      setIdeas([]);
      return;
    }
    let live = true;
    void suggest({ data: { leagueId, myTeamId, wantValue, excludeIds: draft.send } })
      .then((r) => {
        if (live) setIdeas(r.options);
      })
      .catch(() => {
        if (live) setIdeas([]);
      });
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leagueId, myTeamId, draft.otherTeam, draft.send.join(","), draft.receive.join(",")]);

  useEffect(() => {
    if (!draft.otherTeam && teams.length > 0) {
      const first = teams.find((t) => t.id !== myTeamId);
      if (first) setDraft({ ...draft, otherTeam: first.id });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [teams, myTeamId, draft.otherTeam]);

  const toggle = (key: keyof Omit<OfferDraft, "otherTeam">, id: string) => {
    const list = draft[key];
    setDraft({
      ...draft,
      [key]: list.includes(id) ? list.filter((x) => x !== id) : [...list, id],
    });
  };

  async function submit() {
    setBusy(true);
    try {
      await propose({
        data: {
          leagueId,
          fromTeamId: myTeamId,
          toTeamId: draft.otherTeam,
          sendPlayerIds: draft.send,
          receivePlayerIds: draft.receive,
          sendPickIds: draft.sendPicks,
          receivePickIds: draft.receivePicks,
          note,
        },
      });
      logAction("Trade proposed");
      toast.success("Offer sent");
      setNote("");
      setDraft({ ...emptyDraft, otherTeam: draft.otherTeam });
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["engine", "trades", leagueId] }),
        qc.invalidateQueries({ queryKey: ["engine", "trade-hub", leagueId] }),
      ]);
      onSent();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not send that offer.");
    } finally {
      setBusy(false);
    }
  }

  const g = gradeQuery.data;
  const favorsMe = g ? g.favors === "a" : false;

  return (
    <section className="panel space-y-4 p-4">
      <div className="space-y-1.5">
        <p className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">Trade with</p>
        <Select
          value={draft.otherTeam}
          onValueChange={(v) => setDraft({ ...draft, otherTeam: v, receive: [], receivePicks: [] })}
        >
          <SelectTrigger className="h-10 bg-surface-2">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {teams
              .filter((t) => t.id !== myTeamId)
              .map((t) => (
                <SelectItem key={t.id} value={t.id}>
                  {t.name}
                </SelectItem>
              ))}
          </SelectContent>
        </Select>
      </div>

      {/* Running fairness read */}
      <div className="rounded-xl border border-border bg-surface-2 p-3">
        <div className="flex items-center justify-between text-[11px] uppercase tracking-widest text-muted-foreground">
          <span>You give</span>
          <span>They give</span>
        </div>
        <div className="mt-1 flex items-center justify-between">
          <span className="num text-lg font-bold">{Math.round(sendValue * 10) / 10}</span>
          <span className="num text-lg font-bold">{Math.round(receiveValue * 10) / 10}</span>
        </div>
        <p className="mt-2 text-center text-[12px]">
          {!hasPieces ? (
            <span className="text-muted-foreground">Add players or picks to see how it grades.</span>
          ) : gradeQuery.isFetching ? (
            <span className="text-muted-foreground">Grading…</span>
          ) : g ? (
            <span className="block space-y-1">
              <span className={favorsMe ? "text-success" : g.favors ? "text-amber-400" : "text-muted-foreground"}>
                {g.verdict}
                {g.favors ? ` · favors ${favorsMe ? "you" : teamName(draft.otherTeam)}` : " · fit decides it"}
              </span>
              <span className="block text-left text-xs normal-case leading-relaxed text-muted-foreground">
                {g.analysis.a}
              </span>
            </span>
          ) : (
            <span className="text-muted-foreground">Pick pieces on both sides for a full grade.</span>
          )}
        </p>
      </div>

      {ideas.length > 0 && (
        <div className="rounded-xl border border-primary/30 bg-primary/5 p-3">
          <p className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-primary">
            <Sparkles className="h-3.5 w-3.5" /> Packages that balance it
          </p>
          <div className="space-y-1.5">
            {ideas.map((o) => (
              <button
                key={o.playerIds.join("|")}
                type="button"
                onClick={() => setDraft({ ...draft, send: [...new Set([...draft.send, ...o.playerIds])] })}
                className="flex w-full items-center justify-between gap-2 rounded-lg border border-border bg-card px-3 py-2 text-left"
              >
                <span className="min-w-0 flex-1 truncate text-[13px]">{o.names.join(" + ")}</span>
                <span className="shrink-0 text-[10px] uppercase tracking-widest text-muted-foreground">
                  {o.label}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="grid gap-3 md:grid-cols-2">
        {[
          { title: "You send", teamId: myTeamId, key: "send" as const, pickKey: "sendPicks" as const },
          {
            title: `${teamName(draft.otherTeam)} sends`,
            teamId: draft.otherTeam,
            key: "receive" as const,
            pickKey: "receivePicks" as const,
          },
        ].map((side) => (
          <div key={side.key} className="rounded-xl border border-border bg-surface-2 p-3">
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
              {side.title}
            </p>
            <div className="max-h-64 space-y-0.5 overflow-y-auto pr-1">
              {rosterOf(side.teamId).length === 0 ? (
                <p className="py-6 text-center text-xs text-muted-foreground">No players yet.</p>
              ) : (
                rosterOf(side.teamId).map((p) => {
                  const on = draft[side.key].includes(p.playerId);
                  const locked = untouchable(p.playerId);
                  return (
                    <button
                      key={p.playerId}
                      type="button"
                      onClick={() => toggle(side.key, p.playerId)}
                      className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left ${
                        on ? "bg-primary/15 ring-1 ring-primary/40" : ""
                      }`}
                    >
                      <PosChip position={p.position} />
                      <span className="min-w-0 flex-1 truncate text-[13px]">{p.name}</span>
                      {locked && (
                        <span className="shrink-0 text-[9px] font-bold uppercase tracking-widest text-rose-400">
                          Untouchable
                        </span>
                      )}
                      <span className="num shrink-0 text-[11px] text-muted-foreground">
                        {Math.round(valueOf(p.playerId) * 10) / 10}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
            {picksOf(side.teamId).length > 0 && (
              <div className="mt-2 border-t border-border pt-2">
                <p className="mb-1.5 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                  Draft picks
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {picksOf(side.teamId).map((p) => {
                    const on = draft[side.pickKey].includes(p.id);
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => toggle(side.pickKey, p.id)}
                        className={`rounded-lg border px-2 py-1 text-[11px] font-semibold ${
                          on
                            ? "border-primary/60 bg-primary/15 text-primary"
                            : "border-border bg-card text-muted-foreground"
                        }`}
                      >
                        {pickLabel(p)}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

      {(draft.send.length > 0 || draft.receive.length > 0) && (
        <div className="flex flex-wrap gap-1.5">
          {[...draft.send, ...draft.receive].map((id) => {
            const p = hub?.players.find((x) => x.playerId === id);
            if (!p) return null;
            return (
              <span
                key={id}
                className="flex items-center gap-1.5 rounded-full border border-border bg-surface-2 py-0.5 pl-0.5 pr-2 text-[12px]"
              >
                <PlayerHead
                  name={p.name}
                  headshot={p.headshot}
                  position={p.position}
                  nflTeam={p.nflTeam}
                  size={22}
                  round
                />
                {p.name}
                <X
                  className="h-3 w-3 text-muted-foreground"
                  onClick={() => toggle(draft.send.includes(id) ? "send" : "receive", id)}
                />
              </span>
            );
          })}
        </div>
      )}

      <Input
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder="Note (optional)"
        className="h-10 bg-surface-2"
      />
      <Button className="w-full" disabled={busy || !draft.otherTeam || !hasPieces} onClick={submit}>
        Send offer
      </Button>
    </section>
  );
}
