import { createFileRoute } from "@tanstack/react-router";

/** Agents whose work runs outside the app (GitHub) and reports here. */
const OUTSIDE = new Set(["balance"]);

/**
 * A report from work that runs outside the app, saved as that agent's Agent HQ report.
 * Called by GitHub (ci.yml, Jump In Tester) with the job token. Body: { agent, report }.
 */
export const Route = createFileRoute("/api/public/hooks/agent-report")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { requireJobToken } = await import("@/lib/job-guard.server");
        const denied = await requireJobToken(request);
        if (denied) return denied;
        const body = (await request.json().catch(() => ({}))) as { agent?: unknown; report?: unknown };
        const agent = typeof body.agent === "string" && OUTSIDE.has(body.agent) ? body.agent : null;
        const raw = body.report && typeof body.report === "object" ? (body.report as Record<string, unknown>) : null;
        if (!agent || !raw || JSON.stringify(raw).length > 8000) return new Response(JSON.stringify({ ok: false, error: "agent and a small report are required" }), { status: 400, headers: { "Content-Type": "application/json" } });
        const str = (v: unknown, n: number) => (typeof v === "string" ? v.slice(0, n) : "");
        const report = {
          at: new Date().toISOString(),
          line: str(raw["line"], 160),
          stats: (Array.isArray(raw["stats"]) ? raw["stats"] : []).slice(0, 3).map((s) => ({ label: str((s as { label?: unknown }).label, 30), value: str((s as { value?: unknown }).value, 30) })),
          flags: (Array.isArray(raw["flags"]) ? raw["flags"] : []).slice(0, 6).map((f) => ({ key: str((f as { key?: unknown }).key, 80), title: str((f as { title?: unknown }).title, 120), body: str((f as { body?: unknown }).body, 240) })),
        };
        const { writeSetting } = await import("@/lib/agent-desks.server");
        await writeSetting(`agent_report:${agent}`, report);
        return new Response(JSON.stringify({ ok: true }), { headers: { "Content-Type": "application/json" } });
      },
    },
  },
});
