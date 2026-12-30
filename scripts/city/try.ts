/**
 * New looks that nobody has seen yet, off until asked for: ?try=keeper,wet in the address. keeper: somebody and a lamp behind the
 * shop windows. wet: the street after rain at night, warmer pools of lamp light. Each is switched on for good once it is judged.
 */
export const TRY = new Set((typeof location === "undefined" ? "" : (new URLSearchParams(location.search).get("try") ?? "")).split(","));
