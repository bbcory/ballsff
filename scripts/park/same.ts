// The measuring page for scripts/park/foot-same.ts: plays written-out downs again in this browser's engine.
import { record, replayAll, type SameDown } from "@/lib/park/net/foot-same";
Object.assign(window, {
  sameReplay: (all: SameDown[]) => replayAll(all),
  // The same games recorded here, to be played again by the other engine.
  sameRecord: (team: string, seed: number, downs: number) => record(team, seed, downs),
  sameReady: true,
});
