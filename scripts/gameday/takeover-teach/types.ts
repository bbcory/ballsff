import type { Rng } from "@/lib/games/rng";
import type { HoopSim } from "@/lib/rebuild/nba/play/sim";
import type { OwnId } from "@/lib/rebuild/nba/play/takeovers/base";

/** Called every step before the ordinary very good thumb. True: it has pressed what it wanted this step, the ordinary one sits it out. */
export type Teach = (sim: HoopSim, id: OwnId, rng: Rng) => boolean;
