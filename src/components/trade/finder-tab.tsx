import { useMemo, useState } from "react";
import { ArrowLeftRight, Sparkles } from "lucide-react";

import { PlayerHead } from "@/components/draft/shared";
import { findTradeIdeas, NFL_STARTER_NEEDS, rosterPicture, type StarterNeeds } from "@/lib/trade-multi";
import type { TradeHubData } from "@/lib/trade-block-types";
import { tradeValueGrade } from "@/lib/trade-scale";
import { valueGradeTone } from "./value-grade";

const DAILY_NEEDS: Record<string, StarterNeeds> = {
  nba: { PG: 1, SG: 1, SF: 1, PF: 1, C: 1 },
  nhl: { C: 2, LW: 2, RW: 2, D: 4, G: 1 },
  mlb: { C: 1, "1B": 1, "2B": 1, "3B": 1, SS: 1, OF: 3, SP: 5, RP: 2 },
};

/**
 * Trade Finder: reads every roster, finds where you're deep and thin, and
 * matches you with teams who are the opposite. One tap loads a deal.
 */
export function FinderTab({
  hub,
  onLoad,
}: {
  hub: TradeHubData;
  onLoad: (teamId: string, give: string[], get: string[]) => void;
}) {
  const [partner, setPartner] = useState<string>("all");
  const needs = DAILY_NEEDS[hub.sport] ?? NFL_STARTER_NEEDS;
  const name = (id: string) => hub.teams.find((t) => t.id === id)?.name ?? "Team";
  const maxValue = useMemo(() => Math.max(1, ...hub.players.map((p) => p.value)), [hub.players]);
  const players = useMemo(
    () =>
      hub.players.map((p) => ({
        playerId: p.playerId,
        teamId: p.teamId,
        name: p.name,
        position: p.position.split("/")[0] ?? p.position,
        value: p.value,
        untouchable: p.status === "untouchable",
      })),
    [hub.players],
  );
  const teamIds = hub.teams.map((t) => t.id);
  const ideas = useMemo(
    () => (hub.myTeamId ? findTradeIdeas({ players, teamIds, myTeamId: hub.myTeamId, needs, teamName: name, limit: 24 }) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [players, hub.myTeamId, hub.sport],
  );
  const picture = useMemo(() => rosterPicture(players, teamIds, needs), [players, teamIds.join(), needs]);
  const mine = hub.myTeamId ? picture.get(hub.myTeamId) : undefined;
  const shown = partner === "all" ? ideas : ideas.filter((i) => i.partnerTeamId === partner);
  const byId = new Map(hub.players.map((p) => [p.playerId, p]));

  if (!hub.myTeamId) {
    return <p className="panel px-4 py-10 text-center text-sm text-muted-foreground">Trade Finder works once you manage a team in this league.</p>;
  }

  return (
    <div className="space-y-3">
      {mine && (
        <section className="panel p-3">
          <p className="mb-2 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Your roster vs the league</p>
          <div className="flex flex-wrap gap-1.5">
            {[...mine.values()].map((pic) => {
              const tone = pic.need
                ? "border-destructive/40 bg-destructive/10 text-destructive"
                : pic.surplus
                  ? "border-success/40 bg-success/10 text-success"
                  : "border-border bg-surface-2 text-muted-foreground";
              return (
                <span key={pic.position} className={`rounded-full border px-2.5 py-1 text-[11px] font-bold ${tone}`}>
                  {pic.position} · {pic.need ? "Thin" : pic.surplus ? "Deep" : "Set"}
                </span>
              );
            })}
          </div>
          <p className="mt-2 text-[11px] text-muted-foreground">
            Thin means your starters there trail the league's typical group. Deep means you have a bench piece good enough to start elsewhere.
          </p>
        </section>
      )}

      <div className="flex items-center gap-2">
        <select value={partner} onChange={(e) => setPartner(e.target.value)} className="h-9 flex-1 rounded-lg border border-border bg-surface-2 px-2 text-[13px] font-semibold" aria-label="Trade partner">
          <option value="all">Every team</option>
          {hub.teams.filter((t) => t.id !== hub.myTeamId).map((t) => (<option key={t.id} value={t.id}>{t.name}</option>))}
        </select>
        <span className="text-[11px] text-muted-foreground">{shown.length} ideas</span>
      </div>

      {shown.length === 0 ? (
        <p className="panel px-4 py-10 text-center text-sm text-muted-foreground">
          No clean fits right now. Rosters that are deep where you're thin (and the other way round) show up here as they change.
        </p>
      ) : (
        <ul className="space-y-2">
          {shown.map((idea, k) => (
            <li key={k} className="panel p-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 truncate text-[13px] font-bold">
                  <Sparkles className="h-3.5 w-3.5 text-primary" /> {name(idea.partnerTeamId)}
                </p>
                <span className="shrink-0 rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-bold uppercase text-primary">{idea.label}</span>
              </div>
              <div className="grid grid-cols-[1fr_auto_1fr] items-start gap-2">
                {[idea.give, idea.get].map((ids, side) => (
                  <div key={side} className={side === 1 ? "order-3" : ""}>
                    <p className="mb-1 text-[9px] font-bold uppercase tracking-widest text-muted-foreground">{side === 0 ? "You send" : "You get"}</p>
                    {ids.map((id) => {
                      const p = byId.get(id);
                      if (!p) return null;
                      const g = tradeValueGrade(p.value, maxValue);
                      return (
                        <div key={id} className="mb-1 flex items-center gap-1.5">
                          <PlayerHead name={p.name} headshot={p.headshot} position={p.position} nflTeam={p.nflTeam} size={26} round />
                          <span className="min-w-0 flex-1 truncate text-[12px] font-semibold">{p.name}</span>
                          <span className={`num rounded border px-1 text-[10px] font-black ${valueGradeTone(g)}`}>{g}</span>
                        </div>
                      );
                    })}
                  </div>
                ))}
                <ArrowLeftRight className="order-2 mt-5 h-4 w-4 text-muted-foreground" />
              </div>
              <ul className="mt-1.5 space-y-0.5 text-[11px] text-muted-foreground">
                {idea.reasons.map((r) => (<li key={r}>• {r}</li>))}
              </ul>
              <button type="button" onClick={() => onLoad(idea.partnerTeamId, idea.give, idea.get)} className="mt-2 h-9 w-full rounded-lg border border-primary/50 bg-primary/15 text-[12px] font-bold uppercase text-primary">
                Load this deal
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
