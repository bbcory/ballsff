import { createServerFn } from "@tanstack/react-start";
import { queryOptions } from "@tanstack/react-query";

/** Public NASCAR / F1 / golf / tennis endpoints. Work signed out. */

type Sport = "nascar" | "f1" | "golf" | "tennis";
const SPORTS: Sport[] = ["nascar", "f1", "golf", "tennis"];
const clean = (v: unknown, max = 40) => String(v ?? "").replace(/[^\w .'-]/g, "").slice(0, max);
const sportOf = (v: unknown): Sport => (SPORTS.includes(v as Sport) ? (v as Sport) : "f1");

export const getEventBoardFn = createServerFn({ method: "GET" })
  .inputValidator((input: { sport: string; competition?: string }) => ({ sport: sportOf(input?.sport), competition: clean(input?.competition, 12) }))
  .handler(async ({ data }) => {
    const { getEventBoard } = await import("./event-sports.server");
    return getEventBoard(data.sport, data.competition);
  });

export const getEventDetailFn = createServerFn({ method: "GET" })
  .inputValidator((input: { sport: string; competition?: string; eventId: string; session?: string }) => ({
    sport: sportOf(input?.sport),
    competition: clean(input?.competition, 12),
    eventId: clean(input?.eventId, 24),
    session: clean(input?.session, 40),
  }))
  .handler(async ({ data }) => {
    const { getEventDetail } = await import("./event-sports.server");
    return getEventDetail(data.sport, data.competition, data.eventId, data.session);
  });

export const getEventStandingsFn = createServerFn({ method: "GET" })
  .inputValidator((input: { sport: string; competition?: string }) => ({ sport: sportOf(input?.sport), competition: clean(input?.competition, 12) }))
  .handler(async ({ data }) => {
    const { getEventStandings } = await import("./event-sports.server");
    return getEventStandings(data.sport, data.competition);
  });

export const eventBoardQuery = (sport: string, competition: string) =>
  queryOptions({
    queryKey: ["event-board", sport, competition],
    queryFn: () => getEventBoardFn({ data: { sport, competition } }),
    staleTime: 15_000,
    refetchInterval: 30_000,
  });

export const eventDetailQuery = (sport: string, competition: string, eventId: string, session: string, live: boolean) =>
  queryOptions({
    queryKey: ["event-detail", sport, competition, eventId, session],
    queryFn: () => getEventDetailFn({ data: { sport, competition, eventId, session } }),
    staleTime: 3_000,
    refetchInterval: live ? 5_000 : 60_000,
    refetchIntervalInBackground: false,
  });

export const eventStandingsQuery = (sport: string, competition: string) =>
  queryOptions({
    queryKey: ["event-standings", sport, competition],
    queryFn: () => getEventStandingsFn({ data: { sport, competition } }),
    staleTime: 10 * 60_000,
  });

export const getEventProfileFn = createServerFn({ method: "GET" })
  .inputValidator((input: { sport: string; competition?: string; eventId: string; athleteId: string }) => ({
    sport: sportOf(input?.sport),
    competition: clean(input?.competition, 12),
    eventId: clean(input?.eventId, 24),
    athleteId: clean(input?.athleteId, 24),
  }))
  .handler(async ({ data }) => {
    const { getEventProfile } = await import("./event-sports.server");
    return getEventProfile(data.sport, data.competition, data.eventId, data.athleteId);
  });

export const eventProfileQuery = (sport: string, competition: string, eventId: string, athleteId: string) =>
  queryOptions({
    queryKey: ["event-profile", sport, competition, eventId, athleteId],
    queryFn: () => getEventProfileFn({ data: { sport, competition, eventId, athleteId } }),
    staleTime: 5 * 60_000,
    enabled: Boolean(athleteId),
  });
