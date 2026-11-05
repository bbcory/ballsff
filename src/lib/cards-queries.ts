import { queryOptions } from "@tanstack/react-query";
import {
  getCardIntro,
  getCardMarket,
  getCardShowcase,
  getCardsHome,
  getDrops,
  getMyCardFor,
  getMyClaims,
  getMyLocker,
  getOwnedAthletes,
  getPublicLocker,
} from "./cards.functions";

/** All card queries live under ["cards", ...] so one invalidate refreshes every screen. */
export const CARDS_KEY = ["cards"] as const;

export const cardMarketQuery = (sport: string, athleteId: string) =>
  queryOptions({ queryKey: ["cards", "market", sport, athleteId], queryFn: () => getCardMarket({ data: { sport, athleteId } }), staleTime: 30_000 });

export const myCardForQuery = (sport: string, athleteId: string) =>
  queryOptions({ queryKey: ["cards", "mine", sport, athleteId], queryFn: () => getMyCardFor({ data: { sport, athleteId } }), staleTime: 30_000 });

export const myLockerQuery = () =>
  queryOptions({ queryKey: ["cards", "locker"], queryFn: () => getMyLocker(), staleTime: 30_000 });

export const publicLockerQuery = (userId: string) =>
  queryOptions({ queryKey: ["cards", "public", userId], queryFn: () => getPublicLocker({ data: { userId } }), staleTime: 60_000 });

export const cardShowcaseQuery = (userId: string) =>
  queryOptions({ queryKey: ["cards", "showcase", userId], queryFn: () => getCardShowcase({ data: { userId } }), staleTime: 60_000 });

export const ownedAthletesQuery = (sport: string) =>
  queryOptions({ queryKey: ["cards", "owned", sport], queryFn: () => getOwnedAthletes({ data: { sport } }), staleTime: 120_000 });

export const dropsQuery = () =>
  queryOptions({ queryKey: ["cards", "drops"], queryFn: () => getDrops(), staleTime: 15_000, refetchInterval: 30_000 });

export const myClaimsQuery = () =>
  queryOptions({ queryKey: ["cards", "claims"], queryFn: () => getMyClaims(), staleTime: 15_000 });

export const cardsHomeQuery = () =>
  queryOptions({ queryKey: ["cards", "home"], queryFn: () => getCardsHome(), staleTime: 60_000 });

export const cardIntroQuery = () =>
  queryOptions({ queryKey: ["cards", "intro"], queryFn: () => getCardIntro(), staleTime: Infinity });
