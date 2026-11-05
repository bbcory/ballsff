/**
 * Hooks that fire the full-screen celebration for Player Card moments:
 * a new card, a claimed Moment Card, and a level-up spotted in the Locker.
 */
import { useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";

import { celebrate } from "@/components/celebration";
import { MomentArt, PlayerCardArt, specFromCard, specFromMoment } from "@/components/cards/card-art-view";
import { cardImage, momentImage } from "@/lib/card-art";
import { TIER_LABEL, tierIndex } from "@/lib/cards";
import { myCardForQuery } from "@/lib/cards-queries";
import type { DropRow, LockerCard } from "@/lib/cards.functions";

function cardHero(card: LockerCard) {
  const spec = specFromCard(card);
  return { hero: <div className="mx-auto w-[220px]"><PlayerCardArt spec={spec} width={220} interactive reveal /></div>, image: () => cardImage(spec), filename: `${card.name.replace(/\s+/g, "-").toLowerCase()}-card.png` };
}

/** After a buy: waits for the card to land, then celebrates it once. */
export function useNewCardCelebration(sport: string, athleteId: string, armed: boolean) {
  const mine = useQuery({ ...myCardForQuery(sport, athleteId), enabled: armed });
  const fired = useRef(false);
  useEffect(() => {
    const card = mine.data?.card;
    if (!armed || !card || fired.current) return;
    fired.current = true;
    celebrate({ kicker: card.mint === 1 ? "First mint" : "New card", title: card.name, sub: `${TIER_LABEL[card.tier]} · Mint #${card.mint.toLocaleString()} · Levels up from real games`, ...cardHero(card) });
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
  });
}

const KEY = "bb-card-tiers";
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
        celebrate({ kicker: "Level up", title: `${TIER_LABEL[c.tier]} ${c.name}`, sub: `${Math.floor(c.xp).toLocaleString()} XP · up from ${TIER_LABEL[prev as LockerCard["tier"]]}`, ...cardHero(c) });
      }
    }
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* fine */ }
  }, [cards]);
}
