import { createFileRoute } from "@tanstack/react-router";

/**
 * Automatic Discord posts, every minute: Sunday Sweat live alerts and recap,
 * Tuesday waivers, Wednesday rankings, Thursday start/sit, big pack pulls and
 * new What's New items. Each post is claimed in discord_posts so it goes out
 * once. Channels without a webhook secret are skipped.
 */
export const Route = createFileRoute("/api/public/hooks/discord-auto")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { requireJobToken, runJob } = await import("@/lib/job-guard.server");
        const denied = await requireJobToken(request);
        if (denied) return denied;
        const outcome = await runJob("discord-auto", 55_000, async () => {
          const { runDiscordAuto } = await import("@/lib/discord-auto.server");
          return runDiscordAuto();
        });
        return new Response(
          JSON.stringify({ ok: true, ...(outcome.skipped ? { skipped: "already running" } : outcome.result) }),
          { headers: { "Content-Type": "application/json" } },
        );
      },
    },
  },
});
