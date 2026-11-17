/**
 * Hooks that fire the full-screen celebration for Player Card moments:
 * a new card, a claimed Moment Card, and a level-up spotted in the Locker.
 */
import { useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";

import { celebrate } from "@/components/celebration";
import { momentShare, playerCardShare } from "@/components/cards/card-share";
import { MomentArt, PlayerCardArt, specFromCard, specFromMoment } from "@/components/cards/card-art-view";
import { cardImage, momentImage } from "@/lib/card-art";
import { TIER_LABEL, tierIndex } from "@/lib/cards";
import { multLabel } from "@/lib/card-pay";
import { cardArrive } from "@/lib/card-sound3";
import { myCardForQuery } from "@/lib/cards-queries";
import type { DropRow, LockerCard } from "@/lib/cards.functions";

function cardHero(card: LockerCard, levelUpFrom?: LockerCard["tier"]) {
  const spec = specFromCard(card);
  const levelUp = levelUpFrom ? { from: levelUpFrom, token: Date.now() } : undefined;
  return { hero: <div className="mx-auto w-[240px]"><PlayerCardArt spec={spec} width={240} interactive reveal={!levelUp} levelUp={levelUp} /></div>, image: () => cardImage(spec), filename: `${card.name.replace(/\s+/g, "-").toLowerCase()}-card.png`, share: playerCardShare(spec, "me") };
}

/** The tier-up reveal: the old stone cracks, shatters and recrystallizes as the new one. */
export function celebrateLevelUp(card: LockerCard, from: LockerCard["tier"]) {
  celebrate({ kicker: "Level up", title: `${TIER_LABEL[card.tier]} ${card.name}`, sub: `Now earns ${multLabel(card.tier)} BB Points every game · up from ${TIER_LABEL[from]}`, ...cardHero(card, from) });
}

/** After a buy: waits for the card to land, then celebrates it once. */
export function useNewCardCelebration(sport: string, athleteId: string, armed: boolean) {
  const mine = useQuery({ ...myCardForQuery(sport, athleteId), enabled: armed });
  const fired = useRef(false);
  useEffect(() => {
    const card = mine.data?.card;
    if (!armed || !card || fired.current) return;
    fired.current = true;
    cardArrive();
    celebrate({ kicker: card.mint === 1 ? "First mint" : "New card", title: card.name, sub: `${TIER_LABEL[card.tier]} · Mint #${card.mint.toLocaleString()} · Earns ${multLabel(card.tier)} BB Points every game`, ...cardHero(card) });
  }, [armed, mine.data]);
}

/** After a Moment claim. */
export function celebrateMoment(drop: DropRow, copyNo: number, copies: number) {
  const spec = specFromMoment(drop, copyNo);
  celebrate({
    kicker: "Moment Card claimed",
    title: drop.athleteName,
    sub: `${drop.headline} · Copy ${copyNo} of ${copies}`,
    hero: <div className="mx-auto w-[220px]"><MomentArt spec={spec} width={220} /></div>,
    image: () => momentImage(spec),
    filename: `${drop.athleteName.replace(/\s+/g, "-").toLowerCase()}-moment.png`,
    share: momentShare(spec, "me"),
  });
}

const KEY = "bb-card-tiers-v2";
/** In the Locker: a card whose tier rose since the last visit gets a level-up. */
export function useLevelUpWatch(cards: LockerCard[] | undefined) {
  useEffect(() => {
    if (!cards?.length) return;
    let seen: Record<string, string> = {};
    try { seen = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Record<string, string>; } catch { seen = {}; }
    const first = Object.keys(seen).length === 0;
    const next: Record<string, string> = {};
    for (const c of cards) {
      next[c.id] = c.tier;
      const prev = seen[c.id];
      if (!first && prev && tierIndex(c.tier) > tierIndex(prev as LockerCard["tier"])) {
        celebrateLevelUp(c, prev as LockerCard["tier"]);
      }
    }
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* fine */ }
  }, [cards]);
}
