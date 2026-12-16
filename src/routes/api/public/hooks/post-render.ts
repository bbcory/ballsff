import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

/**
 * The GitHub "Post render" job (.github/workflows/post-render.yml) talks to the Post Agent here.
 * { action: "peek" }                    → how many posts are waiting (the job exits early on 0)
 * { action: "claim", limit }            → ready posts + one-time upload links
 * { action: "done", id, ok, path, error } → the render's result
 * Called with the job token (GitHub secret HQ_JOB_TOKEN), like every other hook.
 */
const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("peek") }),
  z.object({ action: z.literal("claim"), limit: z.number().int().min(1).max(8).default(4) }),
  z.object({ action: z.literal("done"), id: z.string().uuid(), ok: z.boolean(), path: z.string().max(300), error: z.string().max(2000).optional() }),
]);

export const Route = createFileRoute("/api/public/hooks/post-render")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { requireJobToken } = await import("@/lib/job-guard.server");
        const denied = await requireJobToken(request);
        if (denied) return denied;
        const parsed = Body.safeParse(await request.json().catch(() => null));
        if (!parsed.success) return new Response(JSON.stringify({ ok: false, error: "bad request" }), { status: 400, headers: { "Content-Type": "application/json" } });
        const A = await import("@/lib/post-agent.server");
        const b = parsed.data;
        const out = b.action === "peek" ? await A.waitingRenders() : b.action === "claim" ? await A.claimRenders(b.limit) : await A.finishRender(b.id, b.ok, b.path, b.error);
        return new Response(JSON.stringify({ ok: true, ...out }), { headers: { "Content-Type": "application/json" } });
      },
    },
  },
});
