/**
 * Test-only: ?less=rails,people,shadow,sky,branch,grit in the address takes one possible saving each, so that Checking can weigh
 * them on a Mac in one round. Without the word nothing is any different. What gains and looks the same is built in; the rest goes.
 */
export const LESS = new Set((typeof location === "undefined" ? "" : (new URLSearchParams(location.search).get("less") ?? "")).split(","));
