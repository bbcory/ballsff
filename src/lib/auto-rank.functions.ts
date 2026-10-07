import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSiteAdmin } from "./session.server";

const sportEnum = z.enum(["nfl", "nba", "nhl", "mlb"]);

export const getAutoRankSettings = createServerFn({ method: "POST" }).handler(async () => {
  await requireSiteAdmin();
  const { readAutoRank } = await import("./auto-rank.server");
  return readAutoRank();
});

/** Turn a sport's auto-follow on/off. Turning it on rebuilds that board right away. */
export const setAutoRank = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ sport: sportEnum, enabled: z.boolean() }).parse(d))
  .handler(async ({ data }) => {
    await requireSiteAdmin();
    const m = await import("./auto-rank.server");
    const s = await m.readAutoRank();
    s.enabled[data.sport] = data.enabled;
    if (data.enabled) {
      const count = await m.runAutoRank(data.sport);
      s.ran[data.sport] = { at: new Date().toISOString(), count };
    }
    await m.writeAutoRank(s);
    return s;
  });
