import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

/**
 * The GitHub "Post render" job (.github/workflows/post-render.yml) talks to the Post Agent here.
 * { action: "peek" }                    → how many posts are waiting (the job exits early on 0)
 * { action: "showcase" }                → a short sign-in for the promo videos' own account (showcase.ts; GitHub token only)
 * { action: "claim", limit, skip }      → ready posts + one-time upload links (skip: ids this run already failed at)
 * { action: "done", id, ok, path, error } → the render's result
 * Called with the job token (GitHub secret HQ_JOB_TOKEN) like every other hook, or with GitHub's own signed
 * OIDC token for exactly this workflow on main (github-oidc.ts), so the job needs no stored secret.
 */
const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("peek") }),
  z.object({ action: z.literal("showcase") }),
  z.object({ action: z.literal("claim"), limit: z.number().int().min(1).max(8).default(4), skip: z.array(z.string().uuid()).max(40).default([]) }),
  z.object({ action: z.literal("done"), id: z.string().uuid(), ok: z.boolean(), path: z.string().max(300), error: z.string().max(2000).optional() }),
]);

export const Route = createFileRoute("/api/public/hooks/post-render")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        let denied: Response | null;
        if (request.headers.get("x-job-token")) {
          const { requireJobToken } = await import("@/lib/job-guard.server");
          denied = await requireJobToken(request);
        } else {
          const [{ requireGithubOidc }, { POST_RENDER_RULE }] = await Promise.all([import("@/lib/github-oidc.server"), import("@/lib/github-oidc")]);
          denied = await requireGithubOidc(request, POST_RENDER_RULE);
        }
        if (denied) return denied;
        const parsed = Body.safeParse(await request.json().catch(() => null));
        if (!parsed.success) return new Response(JSON.stringify({ ok: false, error: "bad request" }), { status: 400, headers: { "Content-Type": "application/json" } });
        const b = parsed.data;
        if (b.action === "showcase") {
          // Only GitHub's signed token for this workflow: the job token is shared by every hook, and this one signs somebody in.
          if (request.headers.get("x-job-token")) return new Response("Unauthorized", { status: 401 });
          const { showcaseSession } = await import("@/lib/showcase.server");
          const s = await showcaseSession().catch((e: unknown) => ({ error: e instanceof Error ? e.message : "failed" }));
          return new Response(JSON.stringify({ ok: !("error" in s), ...s }), { status: "error" in s ? 500 : 200, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
        }
        const A = await import("@/lib/post-agent.server");
        const out = b.action === "peek" ? await A.waitingRenders() : b.action === "claim" ? await A.claimRenders(b.limit, b.skip) : await A.finishRender(b.id, b.ok, b.path, b.error);
        return new Response(JSON.stringify({ ok: true, ...out }), { headers: { "Content-Type": "application/json" } });
      },
    },
  },
});
