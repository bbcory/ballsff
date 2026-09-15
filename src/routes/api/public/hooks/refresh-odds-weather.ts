import { createFileRoute } from "@tanstack/react-router";

/**
 * Refresh cached betting lines and kickoff weather for the current week.
 * Both inputs are optional for the model: if a feed is unavailable the
 * projections simply run without it.
 */
export const Route = createFileRoute("/api/public/hooks/refresh-odds-weather")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { currentWeek } = await import("@/lib/lineup.server");
        const { syncOdds } = await import("@/lib/odds.server");
        const { syncWeather } = await import("@/lib/weather.server");

        const body = (await request.json().catch(() => ({}))) as { season?: number; week?: number };
        const state = await currentWeek();
        const season = body.season ?? state.season;
        const week = body.week ?? state.week;

        const [odds, weather] = await Promise.all([
          syncOdds(season, week).catch(() => ({ synced: 0, skipped: true, reason: "odds failed" })),
          syncWeather(season, week).catch(() => 0),
        ]);

        return new Response(JSON.stringify({ ok: true, season, week, odds, weather }), {
          headers: { "Content-Type": "application/json" },
        });
      },
    },
  },
});
