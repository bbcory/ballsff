import { createServerFn } from "@tanstack/react-start";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/**
 * One request for the checks the always-on pop-ups and watchers make right after launch
 * (Dec 14, 2026 speed pass, Phase 2): gift box, launch pop-up, league drafts, pro draft pulses,
 * cards intro and the speed switches. Each used to be its own request.
 *
 * It only CALLS the same server functions those components call, in parallel, and hands each answer
 * back under its own name; components/launch-state.tsx puts every answer into that component's own
 * cache entry, so the components run unchanged and simply find their answer already there.
 * A part that fails is left out (null) and that component asks for itself, exactly as before.
 * Awards Night and bracket prompts are not in here: they already wait several seconds on their own.
 */
export const getLaunchState = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async () => {
    const part = async <T>(run: () => Promise<T>): Promise<{ v: T } | null> => {
      try { return { v: await run() }; } catch { return null; }
    };
    const [packs, launches, draftJoin, proDraft, cards, speed] = await Promise.all([
      import("./packs.functions"),
      import("./launches.functions"),
      import("./draft-join.functions"),
      import("./pro-draft.functions"),
      import("./cards.functions"),
      import("./speed-switches.functions"),
    ]);
    const [gift, launch, drafts, pulses, intro, switches] = await Promise.all([
      part(() => packs.giftBoxPopupFn()),
      part(() => launches.getMyLaunch()),
      part(() => draftJoin.getMyLeagueDrafts()),
      part(() => proDraft.getDraftPulsesFn()),
      part(() => cards.getCardIntro()),
      part(async () => ({ modes: await speed.readSpeedModes() })),
    ]);
    return { gift, launch, drafts, pulses, intro, switches };
  });
