import { createFileRoute } from "@tanstack/react-router";

/**
 * GitHub's report after a push to main: did tests and the type check pass, and how big is the launch code.
 * Called by the CI workflow (with `ci`) and the bundle report (with `startupBytes`) using the job token;
 * reports for the same push merge. Saved as the Release Checker's report for the Agent HQ.
 * Body: { sha, ci?, startupBytes? }, at least one of the two.
 */
export const Route = createFileRoute("/api/public/hooks/release-report")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { requireJobToken } = await import("@/lib/job-guard.server");
        const denied = await requireJobToken(request);
        if (denied) return denied;
        const body = (await request.json().catch(() => ({}))) as { sha?: unknown; ci?: unknown; startupBytes?: unknown };
        const sha = typeof body.sha === "string" && /^[0-9a-f]{7,40}$/i.test(body.sha) ? body.sha : null;
        const ci = typeof body.ci === "string" && body.ci ? body.ci.slice(0, 20) : undefined;
        const startupBytes = typeof body.startupBytes === "number" && Number.isFinite(body.startupBytes) && body.startupBytes > 0 && body.startupBytes < 1e9 ? body.startupBytes : undefined;
        if (!sha || (!ci && !startupBytes)) return new Response(JSON.stringify({ ok: false, error: "sha and ci or startupBytes are required" }), { status: 400, headers: { "Content-Type": "application/json" } });
        const { saveRelease } = await import("@/lib/agent-hq-checks.server");
        const report = await saveRelease({ sha, ci, startupBytes });
        return new Response(JSON.stringify({ ok: true, line: report.line }), { headers: { "Content-Type": "application/json" } });
      },
    },
  },
});
