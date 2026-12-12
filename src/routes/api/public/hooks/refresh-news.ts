import { createFileRoute } from "@tanstack/react-router";

/** Poll the news/injury sources and push alerts. Safe to call every 30 seconds. */
export const Route = createFileRoute("/api/public/hooks/refresh-news")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { requireJobToken, runJob } = await import("@/lib/job-guard.server");
        const denied = await requireJobToken(request);
        if (denied) return denied;
        const { refreshNews } = await import("@/lib/news.server");
        try {
          const result = await runJob("refresh-news", 55_000, async () => {
            const news = await refreshNews();
            // A Publish that changed the projection model: rebuild right away, not at the next scheduled run.
            const modelRebuilt = await import("@/lib/news.server").then((m) => m.rebuildIfModelChanged()).catch(() => false);
            // Sleeper's player list (statuses, teams) every 3 hours; ESPN's report is re-applied on top.
            const { syncNflPlayers } = await import("@/lib/sleeper.server");
            const sync = await syncNflPlayers(false).catch((e) => ({ synced: 0, skipped: true, error: String(e) }));
            // Site-admin alerts (who opened the app, sign-ups, new leagues, daily summary): quick reads.
            const adminAlerts = await import("@/lib/admin-alerts.server").then((m) => m.adminAlertsTick()).catch((e) => ({ error: String(e) }));
            return { ...news, playerSync: sync, adminAlerts, modelRebuilt };
          });
          return Response.json({ ok: true, ...result });
        } catch (error) {
          return Response.json(
            { ok: false, error: error instanceof Error ? error.message : "failed" },
            { status: 500 },
          );
        }
      },
    },
  },
});
