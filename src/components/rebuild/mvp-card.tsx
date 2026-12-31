/** Your man (or you) is MVP: the pick card again, once, as the season's review opens. Finals MVP follows it. */
import { useEffect } from "react";
import { pickCard, type Card } from "./pick-card";

export function MvpCards({ cards, store }: { cards: Card[]; /** Where "seen" is kept: one key per save and season. */ store: string }) {
  useEffect(() => {
    if (!cards.length) return;
    try {
      if (localStorage.getItem(store)) return;
      localStorage.setItem(store, "1");
    } catch {
      return; // private mode: better no card than the same card every visit
    }
    pickCard(cards.reduceRight<Card | undefined>((next, c) => ({ ...c, ...(next ? { next } : {}) }), undefined)!);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store]);
  return null;
}
