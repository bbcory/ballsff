import { createFileRoute } from "@tanstack/react-router";

/** Pulls the official UFC.com rankings into the stored snapshot every few hours. */
export const Route = createFileRoute("/api/public/hooks/refresh-ufc-rankings")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { requireJobToken, runJob } = await import("@/lib/job-guard.server");
        const denied = await requireJobToken(request);
        if (denied) return denied;
        const { syncUfcRankings } = await import("@/lib/ufc.server");
        const out = await runJob("refresh-ufc-rankings", 120_000, syncUfcRankings).catch((e) => ({ error: String(e) }));
        return new Response(JSON.stringify(out), { headers: { "Content-Type": "application/json" } });
      },
    },
  },
});
