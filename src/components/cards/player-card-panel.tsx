import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronRight, Coins, Gift, Sparkles } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";
import { cardMarketQuery, myCardForQuery } from "@/lib/cards-queries";
import { buyPlayerCard } from "@/lib/cards.functions";
import { TIER_LABEL, cardSeason, isCardSport, tierProgress, type CardSport } from "@/lib/cards";
import { PlayerCardArt, specFromCard } from "./card-art-view";
import { CardSheet } from "./card-sheet";
import { DropCard } from "./drop-card";
import { useConfirm } from "./confirm-sheet";
import { haptic } from "@/lib/haptics";
import { useNewCardCelebration } from "@/components/cards/card-celebrations";

/** Player page: your copy of this player's card, or the chance to collect it, plus live Moment drops. */
export function PlayerCardPanel({ sport, athleteId, name, position, team, jersey, teamColor }: {
  teamColor?: string | undefined;
  sport: string;
  athleteId: string;
  name: string;
  position: string;
  team: string;
  jersey: string;
}) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const supported = isCardSport(sport);
  const market = useQuery({ ...cardMarketQuery(sport, athleteId), enabled: supported });
  const mine = useQuery({ ...myCardForQuery(sport, athleteId), enabled: supported && Boolean(user) });
  const [open, setOpen] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [confirmNode, confirm] = useConfirm();
  useNewCardCelebration(sport, athleteId, revealed);

  const buy = useMutation({
    mutationFn: () => buyPlayerCard({ data: { sport, athleteId } }),
    onSuccess: (r) => {
      setRevealed(true);
      haptic("success"); toast.success(r.free ? `Your free card: ${name}, mint #${r.mint}.` : `${name} is yours — mint #${r.mint}.`);
      void qc.invalidateQueries({ queryKey: ["cards"] });
      void qc.invalidateQueries({ queryKey: ["points"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (!supported || !market.data || !market.data.supported) return null;
  const { price, minted, drops } = market.data;
  const card = mine.data?.card ?? null;
  const free = mine.data?.freeAvailable ?? false;
  const balance = mine.data?.balance ?? 0;

  return (
    <section className="mt-2 space-y-2">
      {card ? (
        <button type="button" onClick={() => setOpen(true)} className="flex w-full items-center gap-3 rounded-2xl border border-primary/40 bg-surface-2/70 p-2.5 text-left">
          <div className="w-20 shrink-0">
            <PlayerCardArt spec={specFromCard(card)} width={80} interactive={false} reveal={revealed} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-bold uppercase tracking-widest text-primary">Your card</p>
            <p className="font-display text-xl uppercase leading-tight">{TIER_LABEL[card.tier]}</p>
            <p className="text-[11px] text-muted-foreground">
              Mint #{card.mint.toLocaleString()} of {Math.max(card.mint, card.minted).toLocaleString()} · {Math.floor(card.xp).toLocaleString()} XP
            </p>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full bg-primary" style={{ width: `${Math.round(tierProgress(card.xp).pct * 100)}%` }} />
            </div>
            {card.moments.length > 0 && <p className="mt-1 text-[11px] text-muted-foreground">{card.moments.length} Moment Card{card.moments.length === 1 ? "" : "s"} owned</p>}
          </div>
          <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
        </button>
      ) : (
        <div className="flex items-center gap-3 rounded-3xl bg-gradient-to-b from-surface-2/90 to-surface-1 shadow-[0_18px_40px_-24px_rgba(0,0,0,0.9)] ring-1 ring-inset ring-border/70 p-2.5">
          <div className="w-20 shrink-0">
            <PlayerCardArt
              width={80}
              interactive={false}
              spec={{ sport: sport as CardSport, name, position, team, jersey, tier: "base", progress: 0, xp: 0, mint: minted + 1, minted: minted + 1, season: cardSeason(sport as CardSport, new Date()), games: 0, bestScore: 0, moments: [], teamColor }}
            />
          </div>
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest text-primary"><Sparkles className="h-3 w-3" /> Player Card</p>
            <p className="text-[13px] font-semibold leading-snug">
              {minted === 0 ? `Be the first to own ${name}.` : `${minted.toLocaleString()} ${minted === 1 ? "person owns" : "people own"} this card.`}
            </p>
            <p className="text-[11px] text-muted-foreground">You'd be mint #{(minted + 1).toLocaleString()}. It levels up from his real games, for good.</p>
            <div className="mt-2">
              {!user ? (
                <Button asChild size="sm" className="h-8"><Link to="/login">Sign in to collect</Link></Button>
              ) : (
                <Button
                  type="button"
                  size="sm"
                  className="h-8"
                  disabled={buy.isPending || mine.isLoading || (!free && balance < price)}
                  onClick={async () => {
                    const ok = await confirm({
                      title: free ? `Collect ${name} free?` : `Collect ${name}?`,
                      body: free
                        ? `This is your free first card. You'll be mint #${minted + 1}.`
                        : `${price.toLocaleString()} BB Points. You'll be mint #${minted + 1}.`,
                      confirm: free ? "Collect free" : `Collect · ${price.toLocaleString()}`,
                    });
                    if (ok) buy.mutate();
                  }}
                >
                  {free ? <><Gift className="h-3.5 w-3.5" /> Collect free</> : <><Coins className="h-3.5 w-3.5" /> Collect · {price.toLocaleString()}</>}
                </Button>
              )}
              {user && !free && balance < price && !mine.isLoading && (
                <span className="ml-2 text-[11px] text-muted-foreground">{(price - balance).toLocaleString()} more points needed</span>
              )}
            </div>
          </div>
        </div>
      )}

      {drops.map((d) => <DropCard key={d.id} drop={d} compact />)}

      <CardSheet card={card} open={open} onOpenChange={setOpen} editable />
      {confirmNode}
    </section>
  );
}
