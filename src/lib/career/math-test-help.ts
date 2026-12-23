/** Small helpers for the career tests. */
import { CAREER_POSITIONS, type CareerSport } from "./contract";
import type { Kit } from "./core";
export { blankBuild, left, retoolOk, setCeil, settle, spent } from "./math";
export const tableOfTest = (k: Kit, sport: CareerSport) => k.engine.tables[CAREER_POSITIONS[sport][0]!]!;
