/**
 * Career · Basketball world side. Owned by the Basketball world chat (docs/career/CONTRACT.md).
 * `world`: high school, college, the draft and the pro career. `ready()` fetches the league file it starts from: call it
 * once before `world.create` (it does nothing after the first time).
 */
import type { WorldKit } from "../../contract";
import { kit } from "./kit";
import { loadPack } from "./league";

export const world: WorldKit | null = kit as unknown as WorldKit;
export const ready = loadPack;
