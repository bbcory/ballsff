/**
 * Career · Basketball world side. Owned by the Basketball world chat (docs/career/CONTRACT.md).
 * `world`: high school, college, the draft and the pro career, inside the real league as it stands today. That league is
 * the Rebuild data file, so loading this module in a browser waits for the file; without it `create` says so in words.
 */
import type { WorldKit } from "../../contract";
import { kit } from "./kit";
import { loadPack } from "./league";

export const world: WorldKit | null = kit as unknown as WorldKit;
export const ready = loadPack;
if (typeof window !== "undefined") await loadPack().catch(() => {});
