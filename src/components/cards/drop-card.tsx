import { useEffect, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BellRing, Clock, Coins, Package } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { MomentArt, momentGameRef, specFromMoment } from "./card-art-view";
import { MOMENT_PALETTE } from "@/lib/card-art";
import { MOMENT_LABEL, dropPhase, timeLeft } from "@/lib/cards";
import { claimMoment, type DropRow } from "@/lib/cards.functions";
import { myClaimsQuery } from "@/lib/cards-queries";
import { useAuth } from "@/lib/auth";
import { useConfirm } from "./confirm-sheet";
import { haptic } from "@/lib/haptics";
import { celebrateMoment } from "@/components/cards/card-celebrations";

/** Re-render every 30 s so timers and phases stay current. */
export function useNow(intervalMs = 30_000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);
  return now;
}

/** One Moment drop: art, copies left, timer and the claim button. */
export function DropCard({ drop, compact = false }: { drop: DropRow; compact?: boolean }) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const now = useNow();
  const claims = useQuery({ ...myClaimsQuery(), enabled: Boolean(user) });
  const mine = claims.data?.claims.find((c) => c.momentId === drop.id) ?? null;
  const phase = dropPhase(drop, now);
  const left = Math.max(0, drop.copies - drop.claimed);
  const pal = MOMENT_PALETTE[drop.rarity];
  const [confirmNode, confirm] = useConfirm();

  const claim = useMutation({
    mutationFn: () => claimMoment({ data: { momentId: drop.id } }),
    onSuccess: (r) => {
      haptic("success"); celebrateMoment(drop, r.copy_no, r.copies); toast.success(`Claimed copy #${r.copy_no} of ${r.copies}. It's in your Locker.`);
      void qc.invalidateQueries({ queryKey: ["cards"] });
      void qc.invalidateQueries({ queryKey: ["points"] });
    },
    onError: (e: Error) => {
      toast.error(e.message);
      void qc.invalidateQueries({ queryKey: ["cards", "drops"] });
    },
  });

  let action: ReactNode;
  if (mine) {
    action = <p className="flex h-10 items-center justify-center rounded-md bg-muted text-[12px] font-semibold">Yours · #{mine.copyNo} of {drop.copies}</p>;
  } else if (phase === "sold_out") {
    action = <p className="flex h-10 items-center justify-center rounded-md bg-muted text-[12px] font-semibold text-muted-foreground">All {drop.copies} copies claimed</p>;
  } else if (phase === "closed") {
    action = <p className="flex h-10 items-center justify-center rounded-md bg-muted text-[12px] font-semibold text-muted-foreground">Closed · {drop.claimed} of {drop.copies} claimed</p>;
  } else if (!user) {
    action = <Button asChild className="h-10 w-full"><Link to="/login">Sign in to claim</Link></Button>;
  } else if (phase === "soon") {
    action = (
      <p className="flex h-10 items-center justify-center gap-1.5 rounded-md bg-muted text-[12px] font-semibold text-muted-foreground">
        <BellRing className="h-3.5 w-3.5" /> Claiming opens in {timeLeft(drop.opensAt, now)}
      </p>
    );
  } else {
    action = (
      <Button
        type="button"
        className="h-10 w-full"
        disabled={claim.isPending}
        onClick={async () => {
          const ok = await confirm({
            title: `Claim this ${MOMENT_LABEL[drop.rarity]} Moment Card?`,
            body: `1 of ${drop.copies} copies of ${drop.athleteName}'s game, for ${drop.price.toLocaleString()} BB Points.`,
            confirm: `Claim · ${drop.price.toLocaleString()}`,
          });
          if (ok) claim.mutate();
        }}
      >
        <Coins className="h-4 w-4" /> Claim for {drop.price.toLocaleString()}
      </Button>
    );
  }

  return (
    <div className="rounded-3xl bg-gradient-to-b from-surface-2/90 to-surface-1 shadow-[0_18px_40px_-24px_rgba(0,0,0,0.9)] ring-1 ring-inset ring-border/70 p-3">
      <div className="mb-2 flex items-center justify-between gap-2 text-[11px] font-semibold uppercase tracking-wide">
        <span className="flex min-w-0 items-center gap-1.5">
          <span style={{ color: pal.accent }}>{MOMENT_LABEL[drop.rarity]} · {drop.sport.toUpperCase()}</span>
          <Link to="/live/player/$sport/$playerId" params={{ sport: drop.sport, playerId: drop.athleteId }} search={{ date: undefined }} className="truncate normal-case text-primary">{drop.athleteName}</Link>
        </span>
        {phase === "owners" || phase === "open" ? (
          <span className="flex items-center gap-1 text-muted-foreground"><Clock className="h-3.5 w-3.5" /> {timeLeft(drop.closesAt, now)} left</span>
        ) : phase === "soon" ? (
          <span className="flex items-center gap-1 text-muted-foreground"><Clock className="h-3.5 w-3.5" /> Opens in {timeLeft(drop.opensAt, now)}</span>
        ) : null}
      </div>
      <MomentArt spec={specFromMoment(drop, mine?.copyNo ?? null)} width={compact ? 360 : 560} interactive={false} className="mx-auto" game={momentGameRef(drop)} />
      <div className="mt-2 flex items-center justify-between text-[12px]">
        <span className="font-semibold">{left > 0 && phase !== "sold_out" && phase !== "closed" ? `${left} of ${drop.copies} claimable left` : `${drop.claimed} of ${drop.copies} claimed`}</span>
        <span className="flex items-center gap-1 text-muted-foreground"><Package className="h-3.5 w-3.5" /> {Math.max(0, drop.packCopies - drop.packPulled)} of {drop.packCopies} still in packs</span>
      </div>
      {/* Copy slots */}
      <div className="mt-1.5 flex gap-1" aria-hidden>
        {Array.from({ length: drop.copies }, (_, i) => (
          <span key={i} className="h-1.5 flex-1 rounded-full" style={{ background: i < drop.claimed ? pal.accent : "var(--muted)" }} />
        ))}
      </div>
      <div className="mt-2.5">{action}</div>
      {confirmNode}
    </div>
  );
}
