import { useEffect, useState } from "react";
import { useQueryClient, type QueryClient, type QueryKey } from "@tanstack/react-query";

import { useAuth } from "@/lib/auth";
import { getLaunchState } from "@/lib/launch-state.functions";
import { speedOn } from "@/lib/speed-switches";

type State = Awaited<ReturnType<typeof getLaunchState>>;

/** Each answer goes into the cache entry its own component reads (same keys as their queries). */
export function seedLaunchState(qc: QueryClient, userId: string, s: State) {
  const put = (key: QueryKey, part: { v: unknown } | null) => {
    if (part && qc.getQueryData(key) === undefined) qc.setQueryData(key, part.v);
  };
  put(["gift-box-popup", userId], s.gift);
  put(["launch", userId], s.launch);
  put(["my-league-drafts"], s.drafts);
  put(["pro-draft-pulses"], s.pulses);
  put(["cards", "intro"], s.intro);
  put(["speed-switches"], s.switches);
}

/**
 * True once the launch checks have their answers (or straight away when the `lateStartup` speed
 * switch is off, nobody is signed in, or the request is slow). components/root-late.tsx waits for
 * this before mounting the pop-ups and watchers, so they find their answers instead of each asking.
 */
export function useLaunchState(): boolean {
  const { ready, user } = useAuth();
  const qc = useQueryClient();
  const [done, setDone] = useState(() => !speedOn("lateStartup"));
  const userId = user?.id ?? null;
  useEffect(() => {
    if (done || !ready) return;
    if (!userId) { setDone(true); return; }
    let alive = true;
    // Never hold the pop-ups for a slow answer: after 3 s they start and ask for themselves.
    const cap = setTimeout(() => { if (alive) setDone(true); }, 3000);
    getLaunchState()
      .then((s) => { if (alive) seedLaunchState(qc, userId, s); })
      .catch(() => null)
      .finally(() => { clearTimeout(cap); if (alive) setDone(true); });
    return () => { alive = false; clearTimeout(cap); };
  }, [done, ready, userId, qc]);
  return done;
}
