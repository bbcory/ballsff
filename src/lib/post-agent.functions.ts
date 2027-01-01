import { queryOptions } from "@tanstack/react-query";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSiteAdmin } from "./session.server";

/** Post Agent admin (/admin/posts): site admin only, re-checked on the server for every call. */
export const getPostAgent = createServerFn({ method: "POST" }).handler(async () => {
  await requireSiteAdmin();
  const { postAgentView } = await import("./post-agent.server");
  return postAgentView();
});

export const postAgentQuery = () => queryOptions({ queryKey: ["post-agent"], queryFn: () => getPostAgent(), staleTime: 10_000, refetchInterval: 60_000 });

export const savePostAgentSettings = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({
    enabled: z.boolean(),
    xChannel: z.string().max(80),
    tiktokChannel: z.string().max(80),
    platforms: z.array(z.enum(["x", "tiktok"])).max(2),
    gameOpen: z.boolean(),
    perDay: z.union([z.literal(5), z.literal(7)]),
    trialFrom: z.string().max(10),
  }).parse(d))
  .handler(async ({ data }) => {
    await requireSiteAdmin();
    const { saveSettings } = await import("./post-agent.server");
    const { normalizeSettings } = await import("./post-agent");
    return saveSettings(normalizeSettings(data));
  });

export const dropAgentPost = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    await requireSiteAdmin();
    const { dropPost } = await import("./post-agent.server");
    return dropPost(data.id);
  });

/** "Run it now": plan + write what's due (same as the 30-minute job), for trying it out. */
export const runPostAgentNow = createServerFn({ method: "POST" }).handler(async () => {
  await requireSiteAdmin();
  const { runJob } = await import("./job-guard.server");
  const { runPostAgent } = await import("./post-agent.server");
  const out = await runJob("content-plan", 110_000, () => runPostAgent());
  return out.skipped ? { skipped: true as const } : { skipped: false as const, ...out.result };
});
