import { Star, ArrowLeftRight } from "lucide-react";

import { PlayerHead, PosChip, InjuryDot } from "@/components/draft/shared";
import { BLOCK_LABELS, BLOCK_TONE, type HubPlayer } from "@/lib/trade-block-types";
import { ValueGrade } from "./value-grade";

export function StatusChip({ status }: { status: HubPlayer["status"] }) {
  if (!status) return null;
  return (
    <span
      className={`shrink-0 rounded-full border px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-widest ${BLOCK_TONE[status]}`}
    >
      {BLOCK_LABELS[status]}
    </span>
  );
}

/** One player line on the block, with the owner and quick actions. */
export function HubPlayerRow({
  player,
  ownerName,
  targeted,
  canAct,
  onOffer,
  onTarget,
  maxValue,
}: {
  player: HubPlayer;
  ownerName: string;
  targeted: boolean;
  canAct: boolean;
  onOffer: () => void;
  onTarget: () => void;
  maxValue: number;
}) {
  return (
    <div className="flex items-center gap-2.5 px-3 py-2">
      <PlayerHead
        name={player.name}
        headshot={player.headshot}
        position={player.position}
        nflTeam={player.nflTeam}
        size={36}
        round
      />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <span className="truncate text-[14px] font-semibold">{player.name}</span>
          <InjuryDot status={player.injury} />
        </div>
        <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-muted-foreground">
          <PosChip position={player.position} />
          <span className="truncate">
            {player.nflTeam} · {ownerName}
          </span>
        </div>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1">
        <div className="flex items-center gap-1.5">
          <StatusChip status={player.status} />
          <ValueGrade value={player.value} maxValue={maxValue} compact />
        </div>
        {canAct && (
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onTarget}
              aria-label="Target this player"
              className={`flex h-7 w-7 items-center justify-center rounded-md border ${
                targeted ? "border-amber-500/50 bg-amber-500/15 text-amber-400" : "border-border text-muted-foreground"
              }`}
            >
              <Star className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onOffer}
              aria-label="Build an offer"
              className="flex h-7 items-center gap-1 rounded-md border border-primary/50 bg-primary/15 px-2 text-[11px] font-semibold text-primary"
            >
              <ArrowLeftRight className="h-3 w-3" /> Offer
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
