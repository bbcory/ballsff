/**
 * Career · Football world side. Owned by the Football world chat (docs/career/CONTRACT.md).
 * Export `world`: high school, college, the draft and the pro career. What is done and what is not: HANDOFF.md.
 *
 * The pro years run on the real Rebuild league, whose data is a separate download. It starts loading as soon
 * as this module loads and is only needed when he declares for the draft.
 */
import type { WorldKit } from "../../contract";
import { loadPack } from "@/lib/rebuild/store";
import { footballWorld, setPack } from "./world";

/** The league data, which the pro years need: rejects when the download fails, and asking again tries again (registry.ts waits for it). */
export const ready = (): Promise<unknown> =>
  loadPack().then(
    (p) => setPack(p),
    (e) => {
      setPack(null);
      throw e;
    },
  );
void ready().catch(() => {});

export const world: WorldKit | null = footballWorld as WorldKit;
