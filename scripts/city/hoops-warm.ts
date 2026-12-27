/**
 * City · what the court behind the Cage's gate is made of, fetched while he walks up to it. Only fetched: nothing is built here that the walk would
 * stand still for (the City is to be without lag, Cory). The court and the two men are made after "Go in", behind the gate's own picture (hoops-cage.tsx).
 */
import { loadStreet } from "@/components/park/clothes/wear";
import { loadAthletes } from "@/components/rebuild/athlete/athlete";
import { loadHero } from "@/components/rebuild/athlete/hero";

export function fetchCage(): void {
  void Promise.all([
    import("@/components/rebuild/nba/gameday/court3d"), import("@/components/park/courts/park-scene"), import("@/components/park/courts/cage"),
    loadAthletes("nba"), loadHero(1), loadHero(2), loadStreet(1), loadStreet(2),
  ]).catch(() => undefined);
}
