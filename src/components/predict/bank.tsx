import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Coins, Flame, Gift, Info } from "lucide-react";
import { toast } from "sonner";

import { ackPredictAge, claimCheckin, type Wallet } from "@/lib/predict.functions";

export function pointsLabel(n: number) {
  return n.toLocaleString();
}

/** Balance, streak and the daily check-in. Sits at the top of Predict. */
export function Bank({ wallet }: { wallet: Wallet }) {
  const qc = useQueryClient();
  const claimed = wallet.lastCheckin === wallet.today;

  const checkin = useMutation({
    mutationFn: () => claimCheckin(),
    onSuccess: (res) => {
      const paid = (res.result as { paid?: number })?.paid ?? 0;
      toast.success(paid ? `+${paid} points. Day ${res.wallet.checkinStreak}.` : "Already claimed today.");
      void qc.invalidateQueries({ queryKey: ["predict"] });
    },
    onError: () => toast.error("Couldn't claim that right now."),
  });

  return (
    <div className="rounded-xl border border-border/70 bg-surface-2 p-3">
      <div className="flex items-center gap-3">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <Coins className="h-5 w-5 shrink-0 text-amber-300" />
          <div className="min-w-0">
            <p className="font-display text-xl leading-none">{pointsLabel(wallet.balance)}</p>
            <p className="text-[11px] text-muted-foreground">points</p>
          </div>
        </div>
        {wallet.freeStreak > 0 && (
          <div className="flex items-center gap-1 rounded-md bg-orange-500/15 px-2 py-1 text-[11px] font-semibold text-orange-300">
            <Flame className="h-3.5 w-3.5" />
            {wallet.freeStreak} hot
          </div>
        )}
        <button
          type="button"
          disabled={claimed || checkin.isPending}
          onClick={() => checkin.mutate()}
          className="flex h-9 shrink-0 items-center gap-1.5 rounded-md bg-primary px-3 text-[12px] font-semibold text-primary-foreground disabled:bg-surface-3 disabled:text-muted-foreground"
        >
          <Gift className="h-4 w-4" />
          {claimed ? `Day ${wallet.checkinStreak}` : "Claim"}
        </button>
      </div>
      <div className="mt-2 flex items-center justify-between text-[11px] text-muted-foreground">
        <span>
          {wallet.freeRewarded}/12 free picks paid today · {wallet.dailyRisked}/500 played
        </span>
        <Link to="/predict/how" className="flex items-center gap-1 text-primary">
          <Info className="h-3.5 w-3.5" />
          How points work
        </Link>
      </div>
    </div>
  );
}

/** One-time confirmation that the person is 18 or older. */
export function AgeGate({ onDone }: { onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  return (
    <div className="rounded-xl border border-border/70 bg-surface-2 p-4">
      <h2 className="font-display text-lg uppercase">Before you play</h2>
      <p className="mt-2 text-[13px] leading-relaxed text-muted-foreground">
        Predict is a points game. Points are free, have no cash value, and can never be bought, sold or
        cashed out. Nothing here is real money. You need to be 18 or older to play.
      </p>
      <div className="mt-3 flex gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              await ackPredictAge();
              onDone();
            } finally {
              setBusy(false);
            }
          }}
          className="h-10 flex-1 rounded-md bg-primary text-[13px] font-semibold text-primary-foreground"
        >
          I'm 18 or older
        </button>
        <Link
          to="/live"
          search={{ sport: "nfl" as const, date: undefined, tab: "scores" as const }}
          className="flex h-10 items-center rounded-md border border-border px-4 text-[13px] font-semibold text-muted-foreground"
        >
          Not now
        </Link>
      </div>
    </div>
  );
}
