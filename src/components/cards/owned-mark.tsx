import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth";
import { ownedAthletesQuery } from "@/lib/cards-queries";
import { TIER_PALETTE } from "@/lib/card-art";
import { TIER_LABEL, isCardSport, type CardTier } from "@/lib/cards";

/** Map of athlete ID → tier for the signed-in user's cards in a sport. */
export function useOwnedCards(sport: string): Map<string, CardTier> {
  const { user } = useAuth();
  const q = useQuery({ ...ownedAthletesQuery(sport), enabled: Boolean(user) && isCardSport(sport) });
  return new Map((q.data?.owned ?? []).map((o) => [o.athleteId, o.tier]));
}

/** Small tier-colored card icon shown next to players you own. */
export function OwnedCardMark({ tier }: { tier: CardTier | undefined }) {
  if (!tier) return null;
  const pal = TIER_PALETTE[tier];
  return (
    <span
      title={`You own this player's card · ${TIER_LABEL[tier]}`}
      aria-label={`Your card: ${TIER_LABEL[tier]}`}
      className="inline-block h-3 w-[9px] shrink-0 rounded-[2px] border align-[-1px]"
      style={{ background: `linear-gradient(135deg, ${pal.metal[0]}, ${pal.metal[1]})`, borderColor: pal.accent }}
    />
  );
}
