import { parkField } from "@/lib/park/field";
import { arcadeOn } from "@/lib/rebuild/arcade";

/** The fields' look of Round 6 (Dec 28): only with the arcade look on. `?lot6=0` shows a field without it, exactly as it was. */
export const six = (): boolean => arcadeOn() && (typeof location === "undefined" || new URLSearchParams(location.search).get("lot6") !== "0");
/** The Lot by day (lib/park/hour.ts says when). Part of Round 6: without it the Lot has only its night. */
export const byDay = (): boolean => six() && !!parkField()?.day;
