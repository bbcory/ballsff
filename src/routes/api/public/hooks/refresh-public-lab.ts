import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/hooks/refresh-public-lab")({
  server: { handlers: { POST: async ({ request }) => {
    const { requireJobToken, runJob } = await import("@/lib/job-guard.server");
    const denied = await requireJobToken(request);
    if (denied) return denied;
    const result = await runJob("refresh-public-lab", 240_000, async () => {
      const { refreshPublicLab } = await import("@/lib/public-lab.server");
      const input = await request.json().catch(() => ({})) as { preset?: string };
      return refreshPublicLab(input.preset);
    });
    return Response.json(result);
  } } },
});