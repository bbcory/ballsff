/**
 * Career · Basketball world side. Owned by the Basketball world chat (docs/career/CONTRACT.md).
 * `world`: high school, college, the draft and the pro career, inside the real league as it stands today. That league is
 * the Rebuild data file, which registry.ts waits for; without it `create` says so in words.
 */
import type { WorldKit } from "../../contract";
import { kit } from "./kit";
import { loadPack } from "./league";

export const world: WorldKit | null = kit as unknown as WorldKit;
export const ready = loadPack;
// It starts downloading here and registry.ts waits for `ready` before anyone gets the world. (Never `await` at the top of
// this file: older iPhones can hang for good on a module that does when two screens ask for it at once.)
if (typeof window !== "undefined") void loadPack().catch(() => {});
