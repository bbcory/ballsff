import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Lock, Sparkles, X } from "lucide-react";
import { toast } from "sonner";

import { placePick, type MarketRow, type Wallet } from "@/lib/predict.functions";
import { pointsLabel } from "./bank";

const STEPS = [25, 50, 100, 200];

function maxStake(balance: number) {
  return Math.max(0, Math.min(200, Math.floor((balance * 0.2) / 25) * 25));
}

/** Pick sheet: free pick for the streak, or a points play for the return. */
export function MarketSheet({
  market,
  wallet,
  boost = 1,
  boostNote,
  onClose,
}: {
  market: MarketRow;
  wallet: Wallet;
  boost?: number;
  boostNote?: string;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const [side, setSide] = useState<string | null>(null);
  const [mode, setMode] = useState<"free" | "play">("free");
  const cap = maxStake(wallet.balance);
  const [stake, setStake] = useState(Math.min(25, cap));

  const mult = side === market.sideAKey ? market.multA : market.multB;
  const potential = Math.floor(stake * mult * boost);

  const place = useMutation({
    mutationFn: () =>
      placePick({
        data: {
          marketId: market.id,
          mode,
          side: side ?? "",
          stake: mode === "play" ? stake : 0,
          boost,
        },
      }),
    onSuccess: () => {
      toast.success(mode === "free" ? "Free pick locked in." : `Locked in for ${pointsLabel(stake)}.`);
      void qc.invalidateQueries({ queryKey: ["predict"] });
      onClose();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="fixed inset-0 z-[80] flex items-end bg-black/70" onClick={onClose}>
      <div
        className="w-full rounded-t-2xl border-t border-border bg-background p-4 pb-[max(1rem,var(--safe-bottom))]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <p className="truncate font-display text-lg uppercase leading-tight">{market.title}</p>
            <p className="truncate text-[12px] text-muted-foreground">{market.subtitle}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="p-1 text-muted-foreground">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2">
          {[
            { key: market.sideAKey, label: market.sideA, mult: market.multA },
            { key: market.sideBKey, label: market.sideB, mult: market.multB },
          ].map((s) => (
            <button
              key={s.key}
              type="button"
              onClick={() => setSide(s.key)}
              className={`rounded-lg border p-3 text-left ${
                side === s.key ? "border-primary bg-primary/10" : "border-border bg-surface-2"
              }`}
            >
              <p className="truncate text-[13px] font-semibold">{s.label}</p>
              <p className="text-[11px] text-muted-foreground">BB Line {s.mult.toFixed(2)}x</p>
            </button>
          ))}
        </div>

        <div className="mt-3 flex gap-1 rounded-md border border-border bg-surface-2 p-0.5">
          {(["free", "play"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={`h-8 flex-1 rounded-[5px] text-[12px] font-semibold uppercase ${
                mode === m ? "bg-primary text-primary-foreground" : "text-muted-foreground"
              }`}
            >
              {m === "free" ? "Free pick" : "Points play"}
            </button>
          ))}
        </div>

        {mode === "free" ? (
          <p className="mt-2 text-[12px] leading-relaxed text-muted-foreground">
            No points in. Hit it and you get paid off your streak — {wallet.freeStreak} in a row right now.
            {wallet.freeRewarded >= 12 && " You've hit today's 12 paid free picks, so this one is for the streak only."}
          </p>
        ) : (
          <div className="mt-2">
            <div className="flex gap-2">
              {STEPS.filter((s) => s <= Math.max(25, cap)).map((s) => (
                <button
                  key={s}
                  type="button"
                  disabled={s > cap}
                  onClick={() => setStake(s)}
                  className={`h-9 flex-1 rounded-md border text-[12px] font-semibold disabled:opacity-40 ${
                    stake === s ? "border-primary bg-primary/10 text-foreground" : "border-border bg-surface-2"
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
            <p className="mt-2 text-[12px] text-muted-foreground">
              Max play right now is {pointsLabel(cap)}. Back {pointsLabel(stake)} to return{" "}
              <span className="font-semibold text-foreground">{pointsLabel(potential)}</span>.
            </p>
          </div>
        )}

        {boost > 1 && (
          <p className="mt-2 flex items-center gap-1 text-[12px] text-amber-300">
            <Sparkles className="h-3.5 w-3.5" />
            {boostNote ?? `${boost.toFixed(2)}x boost applied`}
          </p>
        )}

        <button
          type="button"
          disabled={!side || place.isPending || (mode === "play" && (cap < 25 || stake > wallet.balance))}
          onClick={() => place.mutate()}
          className="mt-3 flex h-11 w-full items-center justify-center gap-2 rounded-md bg-primary text-[14px] font-semibold text-primary-foreground disabled:bg-surface-3 disabled:text-muted-foreground"
        >
          <Lock className="h-4 w-4" />
          {side ? "Lock it in" : "Pick a side"}
        </button>
      </div>
    </div>
  );
}
