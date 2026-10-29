import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeftRight, ChevronRight } from "lucide-react";
import { leagueTradesQuery } from "@/lib/engine-queries";
import { tradeHubQuery } from "@/lib/trade-block-queries";

/** Small home-page indicator for trade offers waiting on you (or that you sent). Hidden when there are none. */
export function TradeOffersStrip({ leagueId }: { leagueId: string | null }) {
  const trades = useQuery(leagueTradesQuery(leagueId));
  const hub = useQuery(tradeHubQuery(leagueId));
  const me = hub.data?.myTeamId;
  if (!me || !trades.data) return null;
  const pending = trades.data.trades.filter((t) => t.status === "pending");
  const incoming = pending.filter((t) => t.toTeamId === me).length;
  const outgoing = pending.filter((t) => t.fromTeamId === me).length;
  if (!incoming && !outgoing) return null;
  return (
    <Link
      to="/trades"
      search={{ tab: "offers" }}
      className="panel flex items-center gap-3 p-3 transition-colors hover:bg-surface-2"
    >
      <ArrowLeftRight className="h-4 w-4 shrink-0 text-primary" />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold">Trade offers</p>
        <p className="text-[11px] text-muted-foreground">
          {[incoming && `${incoming} waiting on you`, outgoing && `${outgoing} sent`].filter(Boolean).join(" · ")}
        </p>
      </div>
      {incoming > 0 && (
        <span className="rounded-full bg-primary px-2 py-0.5 text-[11px] font-bold text-primary-foreground">{incoming}</span>
      )}
      <ChevronRight className="h-4 w-4 text-muted-foreground" />
    </Link>
  );
}
