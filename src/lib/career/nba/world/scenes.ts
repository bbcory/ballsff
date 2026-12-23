/** Career · Basketball world — every scene this side brings to the story (docs/career/STORY.md). */
import type { Scene } from "../../story/types";
import { COLLEGE } from "./scenes-college";
import { DRAFT } from "./scenes-draft";
import { GAMES } from "./scenes-games";
import { LATE } from "./scenes-late";
import { PRO } from "./scenes-pro";
import { WEEKS_OF } from "./scenes-week";

export const SCENES: Scene[] = [...COLLEGE, ...GAMES, ...DRAFT, ...PRO, ...LATE, ...WEEKS_OF];
