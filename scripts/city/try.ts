/**
 * New things not yet judged better, off until asked for: ?try=wet,skate in the address. wet: the street after rain at night, warmer
 * pools of lamp light. skate: no new push of the board in a hard curve. Each is switched on for good once it is judged.
 */
export const TRY = new Set((typeof location === "undefined" ? "" : (new URLSearchParams(location.search).get("try") ?? "")).split(","));
