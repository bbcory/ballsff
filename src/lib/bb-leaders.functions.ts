import { createServerFn } from "@tanstack/react-start";

import { isLeaderRange, type LeaderMode, type LeaderRange } from "./bb-leaders";
import { isSportKey, type SportKey } from "./sports-config";

/** Public: BB Score leaderboards. */
export const getBBLeaders = createServerFn({ method: "GET" })
  .inputValidator(
    (input: { sport?: string; range?: string; mode?: string; position?: string; term?: string; offset?: number }) => ({
      sport: (isSportKey(input?.sport) ? input.sport : "nfl") as SportKey,
      range: (isLeaderRange(input?.range) ? input.range : "season") as LeaderRange,
      mode: (input?.mode === "average" ? "average" : "game") as LeaderMode,
      position: String(input?.position ?? "ALL").slice(0, 8),
      term: String(input?.term ?? "").slice(0, 40),
      offset: Math.max(0, Math.min(500, Number(input?.offset ?? 0))),
    }),
  )
  .handler(async ({ data }) => {
    const { listLeaders } = await import("./bb-leaders.server");
    const res = await listLeaders({ ...data, limit: 50 });
    return { ...res, ...data };
  });

/* --------------------------------------------------- owner-only backfill */

export const getGradeBackfillStatus = createServerFn({ method: "GET" }).handler(async () => {
  const { requireSiteAdmin } = await import("./session.server");
  await requireSiteAdmin();
  const { backfillStatus } = await import("./bb-backfill.server");
  return { rows: await backfillStatus() };
});

export const controlGradeBackfill = createServerFn({ method: "POST" })
  .inputValidator((input: { action: "start" | "restart" | "pause" | "resume" | "run"; sports?: string[] }) => ({
    action: input.action,
    sports: (input.sports ?? []).map(String).slice(0, 10),
  }))
  .handler(async ({ data }) => {
    const { requireSiteAdmin } = await import("./session.server");
    await requireSiteAdmin();
    const { BB_SPORTS } = await import("./bb-score");
    const { startBackfill, setBackfillStatus, runBackfillBatch, backfillStatus } = await import(
      "./bb-backfill.server"
    );
    const picked = (data.sports.length ? data.sports : [...BB_SPORTS]).filter((s) =>
      (BB_SPORTS as readonly string[]).includes(s),
    ) as Array<(typeof BB_SPORTS)[number]>;

    if (data.action === "start" || data.action === "restart") {
      await startBackfill(picked, data.action === "restart");
    } else if (data.action === "pause") {
      await setBackfillStatus(picked, "paused");
    } else if (data.action === "resume") {
      await setBackfillStatus(picked, "running");
    } else if (data.action === "run") {
      await runBackfillBatch(20_000);
    }
    return { rows: await backfillStatus() };
  });
