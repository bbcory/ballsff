/** The TikTok video builders the Post Agent can call, by template id (social/templates/<id>). */
import * as appSpotlight from "./app-spotlight";
import * as birthdayPicks from "./birthday-picks";
import * as goNuclear from "./go-nuclear";
import * as oddOneOut from "./odd-one-out";
import * as perfectLineup from "./perfect-lineup";
import * as pointsReplay from "./points-replay";
import * as power12 from "./power-12";
import * as sim10000 from "./sim-10000";
import * as statByStat from "./stat-by-stat";
import * as statShock from "./stat-shock";
import * as wouldYouRather from "./would-you-rather";
import * as gameDay from "./game-day";
import * as intelReport from "./intel-report";
import * as startSit from "./start-sit";
import * as waiverWire from "./waiver-wire";
import * as fleeceOrFair from "./fleece-or-fair";
import * as draftClock from "./draft-clock";
import * as tradeChain from "./trade-chain";
import * as fourDoors from "./four-doors";

export type { BuildInput, BuildResult, VideoExtra, ReplayPlay } from "./shared";

export const VIDEO_BUILDERS = [birthdayPicks, statShock, sim10000, perfectLineup, statByStat, pointsReplay, wouldYouRather, power12, goNuclear, oddOneOut, gameDay, intelReport, startSit, waiverWire, appSpotlight, draftClock, tradeChain, fourDoors, fleeceOrFair] as const;
export const videoBuilder = (id: string) => VIDEO_BUILDERS.find((b) => b.id === id);
