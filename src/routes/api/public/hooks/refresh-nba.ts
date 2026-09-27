import { createFileRoute } from "@tanstack/react-router";

/** Basketball fantasy feed: tip times + box scores (and the player pool with ?players=1). Public data only. */
export const Route = createFileRoute("/api/public/hooks/refresh-nba")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { requireJobToken } = await import("@/lib/job-guard.server");
        const denied = await requireJobToken(request);
        if (denied) return denied;
        const url = new URL(request.url);
        const { refreshNba } = await import("@/lib/hoops.server");
        const result = await refreshNba({ players: url.searchParams.get("players") === "1" }).catch((e) => ({ error: String(e) }));
        return new Response(JSON.stringify({ ok: true, result }), { headers: { "Content-Type": "application/json" } });
      },
    },
  },
});
