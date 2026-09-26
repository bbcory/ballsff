import { createServerFn } from "@tanstack/react-start";
import { isSportKey, type SportKey } from "./sports-config";

export const getMomentDiagnostics = createServerFn({ method: "GET" }).handler(async () => {
  const { requireSiteAdmin } = await import("./session.server");
  await requireSiteAdmin();
  const { momentDiagnostics } = await import("./sports-moments.server");
  return { rows: await momentDiagnostics() };
});

export const runMomentDetection = createServerFn({ method: "POST" })
  .inputValidator((input: { sport: string; date: string }) => ({
    sport: (isSportKey(input.sport) ? input.sport : "nfl") as SportKey,
    date: /^\d{4}-\d{2}-\d{2}$/.test(input.date) ? input.date : "",
  }))
  .handler(async ({ data }) => {
    const { requireSiteAdmin } = await import("./session.server");
    await requireSiteAdmin();
    if (!data.date) throw new Error("Choose a valid date.");
    const { detectSportMoments } = await import("./sports-moments.server");
    return detectSportMoments(data.sport, [data.date]);
  });