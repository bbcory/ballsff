import { arcadeOn } from "@/lib/rebuild/arcade";

/** The fields' look of Round 6 (Dec 28): only with the arcade look on. `?lot6=0` shows a field without it, exactly as it was. */
export const six = (): boolean => arcadeOn() && (typeof location === "undefined" || new URLSearchParams(location.search).get("lot6") !== "0");
