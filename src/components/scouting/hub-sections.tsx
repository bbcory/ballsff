/**
 * Scouting hub sections that reuse the Prospects and league-mock pieces INSIDE the hub, so
 * nothing in the hub leaves for the older Prospects or Scouting screens (Cory, Dec 8, 2026:
 * "it should operate fully on its own screens"). Each section gets the hub's own top bar and
 * back arrow; a player always opens at /trades?hub=player&p=<id>.
 */
import { useState } from "react";

import { RookieMockTab } from "@/components/draft-night/scouting-screen";
import { ComparePage, MineTab, StockTab } from "@/components/prospects/prospect-tools";
import { PastTab, ProspectPage } from "@/components/prospects/prospects-screen";
import { useActiveLeague } from "@/lib/active-league";
import { prospectsSignedIn } from "@/lib/prospects.functions";
import { Top } from "./my-picks";

export type HubKey = "home" | "board" | "picks" | "teams" | "mock" | "week" | "mine" | "past" | "player";
export const HUB_KEYS: HubKey[] = ["home", "board", "picks", "teams", "mock", "week", "mine", "past", "player"];
export type HubGo = (search: { hub?: HubKey; p?: string; vs?: string }) => void;

export function HubSection({ hub, p, vs, go, back }: { hub: "mock" | "week" | "mine" | "past" | "player"; p?: string | undefined; vs?: string | undefined; go: HubGo; back: () => void }) {
  const { activeLeagueId, activeLeague } = useActiveLeague();
  // The hub is only reached signed in: use the signed-in door for every Prospects read.
  prospectsSignedIn(true);
  const open = (id: string) => go({ hub: "player", p: id });
  const [picking, setPicking] = useState(false);
  const [year, setYear] = useState<number | undefined>(undefined);
  const [pos, setPos] = useState<string | undefined>(undefined);
  const league = activeLeague?.name ?? "";

  if (hub === "player") {
    if (!p) return <Top title="Player" sub="Pick a player from the board" onBack={back} />;
    return vs && vs !== p
      ? <ComparePage id={p} vs={vs} onBack={() => go({ hub: "player", p })} onChange={() => { setPicking(true); go({ hub: "player", p }); }} open={open} />
      : <ProspectPage id={p} onBack={() => { setPicking(false); if (window.history.length > 1) window.history.back(); else back(); }} picking={picking} setPicking={setPicking} onVs={(v) => go({ hub: "player", p, vs: v })} />;
  }
  return (
    <div className="space-y-3">
      {hub === "mock" && <><Top title="Mock Draft" sub={`Your league's rookie draft · ${league}`} onBack={back} />{activeLeagueId && <RookieMockTab leagueId={activeLeagueId} leagueName={league} sport="nfl" />}</>}
      {hub === "week" && <><Top title="This Week" sub="Who moved up and down the board" onBack={back} /><StockTab sport="nfl" open={open} /></>}
      {hub === "mine" && <><Top title="My Board" sub="Your own ranking and starred players. Only you see it." onBack={back} /><MineTab sport="nfl" open={open} /></>}
      {hub === "past" && <><Top title="Class History" sub="Past classes and what they became" onBack={back} /><PastTab sport="nfl" year={year} pos={pos} setYear={setYear} setPos={setPos} /></>}
    </div>
  );
}
