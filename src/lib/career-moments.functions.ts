import { createServerFn } from "@tanstack/react-start";
import { isSportKey, type SportKey } from "./sports-config";

const clean = (input: { sport?: string; athleteId: string }) => ({
  sport: (isSportKey(input.sport) ? input.sport : "nfl") as SportKey,
  athleteId: String(input.athleteId ?? "").replace(/[^0-9a-zA-Z-]/g, "").slice(0, 40),
});

export const getCareerMoments = createServerFn({ method: "GET" })
  .inputValidator((input: { sport?: string; athleteId: string; filter?: string }) => ({
    ...clean(input),
    filter: (["all", "post", "reg", "season"].includes(input.filter ?? "") ? input.filter : "all") as "all" | "post" | "reg" | "season",
  }))
  .handler(async ({ data }) => {
    const { readCareer } = await import("./career-moments.server");
    return readCareer(data.sport, data.athleteId, data.filter);
  });

/** Grades the next small batch of this player's career games. */
export const advanceCareerMoments = createServerFn({ method: "POST" })
  .inputValidator(clean)
  .handler(async ({ data }) => {
    if (!data.athleteId) return { status: "done", total: 0, done: 0 };
    // Open to signed-out visitors, so cap how often one network can start this work.
    const { takeRate, clientIp } = await import("./rate-limit.server");
    if (!(await takeRate(`career-moments:${clientIp()}`, 60, 40))) return { status: "running", total: 0, done: 0 };
    const { advanceCareer } = await import("./career-moments.server");
    return advanceCareer(data.sport, data.athleteId);
  });

export const getTopPlaysToday = createServerFn({ method: "GET" })
  .inputValidator((input: { sport?: string; competition?: string }) => ({
    sport: isSportKey(input.sport) ? (input.sport as SportKey) : undefined,
    competition: String(input.competition ?? "").slice(0, 40),
  }))
  .handler(async ({ data }) => {
    const { topPlaysToday } = await import("./career-moments.server");
    return { plays: await topPlaysToday(data.sport, data.competition) };
  });
