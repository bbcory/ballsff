import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

import { useActiveLeague } from "@/lib/active-league";
import { tradeHubQuery } from "@/lib/trade-block-queries";
import { toggleTargetFn } from "@/lib/trade-block.functions";
import { BlockTab } from "@/components/trade/block-tab";
import { TeamsTab } from "@/components/trade/teams-tab";
import { MyBlockTab } from "@/components/trade/my-block-tab";
import { OffersTab } from "@/components/trade/offers-tab";
import { OfferBuilder, emptyDraft, type OfferDraft } from "@/components/trade/offer-builder";
import { TradeNewsArchive } from "@/components/league/trade-news-archive";
import { HistoryTab } from "@/components/trade/history-tab";
import { TradeCalculator } from "@/components/trade/calc-tab";


export const Route = createFileRoute("/_league/trades")({
  head: () => ({
    meta: [
      { title: "Trade Hub — BB Sports" },
      {
        name: "description",
        content:
          "See who is available across your league, browse any team's block and untouchables, and build an offer that grades itself.",
      },
      { property: "og:title", content: "Trade Hub — BB Sports" },
      {
        property: "og:description",
        content: "The trade block, team shop windows and the offer builder in one place.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  validateSearch: (s: Record<string, unknown>): { tab?: TabKey; team?: string } => ({
    ...(typeof s["tab"] === "string" && ["block", "teams", "mine", "offers", "calc", "grades", "history"].includes(s["tab"]) ? { tab: s["tab"] as TabKey } : {}),
    ...(typeof s["team"] === "string" ? { team: s["team"] } : {}),
  }),
  component: FootballTradeHubPage,
});

type TabKey = "block" | "teams" | "mine" | "offers" | "calc" | "grades" | "history";

const TABS: { key: TabKey; label: string }[] = [
  { key: "block", label: "Block" },
  { key: "teams", label: "Teams" },
  { key: "mine", label: "Mine" },
  { key: "offers", label: "Offers" },
  { key: "calc", label: "Calculator" },
  { key: "grades", label: "Alerts" },
  { key: "history", label: "History" },
];

function FootballTradeHubPage() {
  const { activeLeagueId: leagueId, isCommish } = useActiveLeague();
  const hubQuery = useQuery(tradeHubQuery(leagueId));
  const target = useServerFn(toggleTargetFn);
  const search = Route.useSearch();
  const qc = useQueryClient();

  const [tab, setTab] = useState<TabKey>(search.tab ?? "block");
  const [draft, setDraft] = useState<OfferDraft>(emptyDraft);
  const [builderOpen, setBuilderOpen] = useState(false);

  if (!leagueId) {
    return <p className="panel px-6 py-12 text-center text-sm text-muted-foreground">Pick a league first.</p>;
  }

  const hub = hubQuery.data;

  function openOffer(teamId: string, playerId: string) {
    setDraft({ ...emptyDraft, otherTeam: teamId, receive: [playerId] });
    setBuilderOpen(true);
    setTab("offers");
  }

  async function onTarget(playerId: string) {
    if (!hub?.myTeamId) return;
    try {
      const res = await target({ data: { leagueId: leagueId!, teamId: hub.myTeamId, playerId } });
      toast.success(res.targeting ? "Added to your targets" : "Removed from your targets");
      await qc.invalidateQueries({ queryKey: ["engine", "trade-hub", leagueId] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "That did not work.");
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h1 className="font-display text-lg uppercase leading-none">Trade hub</h1>
        <Link to="/lab/trade" search={{ give: undefined, get: undefined }} className="text-[11px] font-semibold text-lab">Get advice in Lab ›</Link>
      </div>

      {hub && (
        <div className="grid grid-cols-4 gap-1.5">
          {[
            { label: "Available", value: hub.counts.onBlock },
            { label: "Untouchable", value: hub.counts.untouchable },
            { label: "You listed", value: hub.counts.myListed },
            { label: "Offers in", value: hub.counts.offersForMe },
          ].map((c) => (
            <div key={c.label} className="rounded-lg border border-border bg-surface-2 px-2 py-1.5 text-center">
              <p className="num text-base font-bold leading-none">{c.value}</p>
              <p className="mt-0.5 text-[9px] uppercase tracking-widest text-muted-foreground">{c.label}</p>
            </div>
          ))}
        </div>
      )}

      <div className="relative -mx-1">
        <div className="flex gap-1.5 overflow-x-auto px-1 pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`h-8 shrink-0 rounded-full px-3.5 text-[11px] font-semibold uppercase tracking-wide ${
                tab === t.key ? "bg-primary text-primary-foreground" : "bg-surface-2 text-muted-foreground"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="pointer-events-none absolute inset-y-0 right-0 w-6 bg-gradient-to-l from-background to-transparent" />
      </div>

      {hubQuery.isLoading || !hub ? (
        <p className="panel px-4 py-10 text-center text-sm text-muted-foreground">Loading the league…</p>
      ) : tab === "block" ? (
        <BlockTab hub={hub} onOffer={openOffer} onTarget={onTarget} />
      ) : tab === "teams" ? (
        <TeamsTab hub={hub} onOffer={openOffer} onTarget={onTarget} />
      ) : tab === "mine" ? (
        <MyBlockTab leagueId={leagueId} hub={hub} />
      ) : tab === "calc" ? (
        <TradeCalculator showHeader={false} onSent={() => setTab("offers")} />
      ) : tab === "history" ? (
        <HistoryTab leagueId={leagueId} myTeamId={hub.myTeamId ?? null} isCommish={isCommish} initialTeam={search.team} />
      ) : tab === "grades" ? (
        <div className="space-y-3">
          <TradeNewsArchive mode="all" limit={30} />
          <p className="px-2 text-center text-[11px] text-muted-foreground">
            Every completed trade in this league, graded for both sides.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {hub.myTeamId && (
            <>
              <Button type="button" className="h-10 w-full text-[12px] uppercase" onClick={() => setBuilderOpen((v) => !v)}>
                {builderOpen ? "Hide offer builder" : "Build an offer"}
              </Button>
              {builderOpen && (
                <OfferBuilder
                  leagueId={leagueId}
                  myTeamId={hub.myTeamId}
                  hub={hub}
                  draft={draft}
                  setDraft={setDraft}
                  onSent={() => setBuilderOpen(false)}
                />
              )}
            </>
          )}
          <OffersTab leagueId={leagueId} hub={hub} />
        </div>
      )}
    </div>
  );
}
