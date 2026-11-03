import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";

import { PageHeader } from "@/components/league/page-header";
import { ChampionCard, ChopNowButton, ChoppingBlock, Graveyard, LootDrop } from "@/components/league/knockout-panels";
import { KnockoutGuideButton } from "@/components/league/knockout-guide";
import { useActiveLeague } from "@/lib/active-league";
import { knockoutBoardQuery } from "@/lib/knockout-queries";

export const Route = createFileRoute("/_league/knockout")({
  head: () => ({
    meta: [
      { title: "Chopping Block — BB Sports" },
      { name: "description", content: "Live knockout standings, the projected cut line, the Graveyard and the Loot Drop." },
      { property: "og:title", content: "Chopping Block — BB Sports" },
      { property: "og:description", content: "Who's on the block this week in your knockout league." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: KnockoutPage,
});

const TABS = [
  { key: "block", label: "Chopping Block" },
  { key: "graveyard", label: "Graveyard" },
  { key: "loot", label: "Loot Drop" },
] as const;

function KnockoutPage() {
  const { activeLeagueId } = useActiveLeague();
  const [tab, setTab] = useState<(typeof TABS)[number]["key"]>("block");
  const q = useQuery(knockoutBoardQuery(activeLeagueId));
  const b = q.data;
  return (
    <div className="space-y-3">
      <PageHeader title="Knockout" description="Don't finish last." action={<KnockoutGuideButton />} />
      {q.isLoading && <div className="panel h-64 animate-pulse" aria-hidden />}
      {q.isError && <p className="panel px-4 py-8 text-center text-sm text-muted-foreground">Couldn't load the Chopping Block. Pull to refresh.</p>}
      {b && !b.enabled && <p className="panel px-4 py-8 text-center text-sm text-muted-foreground">This isn't a knockout league. Commissioners can switch formats in league settings before the season.</p>}
      {b?.enabled && (
        <>
          <ChampionCard board={b} />
          <div className="flex items-center justify-between gap-2">
            <div className="flex gap-1 rounded-lg bg-surface-2 p-1" role="tablist">
              {TABS.map((t) => (
                <button key={t.key} role="tab" aria-selected={tab === t.key} type="button" onClick={() => setTab(t.key)}
                  className={`rounded-md px-2.5 py-1 text-xs font-semibold ${tab === t.key ? "bg-background text-foreground shadow-sm" : "text-muted-foreground"}`}>
                  {t.label}{t.key === "graveyard" && b.graveyard.length ? ` (${b.graveyard.length})` : ""}
                </button>
              ))}
            </div>
            <ChopNowButton board={b} />
          </div>
          {tab === "block" && <ChoppingBlock board={b} />}
          {tab === "graveyard" && <Graveyard board={b} />}
          {tab === "loot" && (b.loot.players.length ? <LootDrop board={b} limit={30} /> : <p className="panel px-4 py-8 text-center text-sm text-muted-foreground">No loot yet — the first knocked-out roster lands here.</p>)}
        </>
      )}
    </div>
  );
}
