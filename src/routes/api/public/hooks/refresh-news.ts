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
          const result = await runJob("refresh-news", 55_000, () => refreshNews());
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
