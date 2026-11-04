/** Auction draft: the player on the block, the high bid, quick bid buttons and every team's budget. */
import { useState } from "react";
import { Gavel } from "lucide-react";

import type { AuctionView } from "@/lib/auction.server";
import type { DraftRoomTeam } from "@/lib/draft-room.functions";
import { TeamLogo } from "@/components/league/identity";
import { PlayerHead } from "./shared";

export function AuctionBlock({
  auction,
  teams,
  myTeamId,
  nominatorId,
  busy,
  onBid,
}: {
  auction: AuctionView;
  teams: DraftRoomTeam[];
  myTeamId: string | null;
  nominatorId: string | null;
  busy: boolean;
  onBid: (amount: number) => void;
}) {
  const [showBudgets, setShowBudgets] = useState(false);
  const [custom, setCustom] = useState("");
  const name = (id: string | null) => teams.find((t) => t.id === id)?.name ?? "A team";
  const me = auction.teams.find((t) => t.teamId === myTeamId);
  const high = auction.highBid ?? 0;
  const iLead = auction.highTeamId === myTeamId;
  const canBid = !!me && me.open > 0 && !iLead && me.maxBid > high;
  const steps = [1, 5, 10].map((n) => high + n).filter((n) => me && n <= me.maxBid);

  return (
    <div className="shrink-0 border-b border-border px-3 py-2">
      {auction.player ? (
        <div className="flex items-center gap-3">
          <PlayerHead name={auction.player.name} headshot={auction.player.headshot} position={auction.player.position} nflTeam={auction.player.nflTeam ?? ""} size={44} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold">{auction.player.name}</p>
            <p className="truncate text-[11px] text-muted-foreground">{auction.player.position} · {auction.player.nflTeam ?? "FA"}</p>
            <p className="truncate text-xs">
              <span className="num font-black text-primary">${high}</span> <span className={iLead ? "font-semibold text-success" : "text-muted-foreground"}>{iLead ? "your bid leads" : name(auction.highTeamId)}</span>
            </p>
          </div>
        </div>
      ) : (
        <p className="flex items-center gap-2 text-xs font-semibold">
          <Gavel className="h-4 w-4 text-primary" />
          {nominatorId === myTeamId ? "Your turn: pick a player from the list to put up for bid." : `${name(nominatorId)} is choosing a player to nominate.`}
        </p>
      )}

      {auction.player && me && (
        <div className="mt-2 flex gap-1.5">
          {steps.map((n) => (
            <button key={n} type="button" disabled={busy || !canBid} onClick={() => onBid(n)} className="num h-10 flex-1 rounded-lg bg-primary text-sm font-bold text-primary-foreground disabled:opacity-40">
              ${n}
            </button>
          ))}
          <input
            inputMode="numeric"
            aria-label="Custom bid"
            placeholder="$"
            value={custom}
            onChange={(e) => setCustom(e.target.value.replace(/\D/g, ""))}
            className="num h-10 w-16 rounded-lg border border-border bg-surface-2 px-2 text-sm"
          />
          <button type="button" disabled={busy || !canBid || !custom} onClick={() => { onBid(Number(custom)); setCustom(""); }} className="h-10 rounded-lg border border-border px-3 text-xs font-bold uppercase disabled:opacity-40">
            Bid
          </button>
        </div>
      )}

      <button type="button" onClick={() => setShowBudgets((v) => !v)} className="mt-1.5 text-[11px] text-muted-foreground underline">
        {me ? `You: $${me.left} left · ${me.open} spots · max bid $${me.maxBid}` : "Budgets"} — {showBudgets ? "hide" : "all teams"}
      </button>
      {showBudgets && (
        <ul className="mt-1 max-h-40 space-y-1 overflow-y-auto">
          {auction.teams.map((t) => {
            const team = teams.find((x) => x.id === t.teamId);
            return (
              <li key={t.teamId} className="flex items-center gap-2 text-[11px]">
                <TeamLogo name={team?.name ?? "Team"} path={team?.logoUrl ?? null} size={18} />
                <span className="min-w-0 flex-1 truncate">{team?.name ?? "Team"}</span>
                <span className="num text-muted-foreground">${t.left} left · {t.open} open · max ${t.maxBid}</span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
