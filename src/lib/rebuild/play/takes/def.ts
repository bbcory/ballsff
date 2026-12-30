/**
 * The defense's takeovers. The four that several positions share keep the rule they always had, the built-in edge of the ability itself (sim.ts asks for `ab`: enforcer, lockdown, hawk,
 * wrecker), so none of them changes a number here (Ball Hawk waits for his pick: `moment`). What they have now is a name that says what they do, and a moment one can see (stage3d.ts `shows`): the engine says it with
 * `star:<id>` and `won:<id>:<move>`.
 */
import { PICKED, type TakeRule } from "./rule";

export type DefTake = "enforcer" | "lockdown" | "hawk" | "wrecker";

/** By row: edge rusher (run, drop, fin), linebacker (thump, cover, blitz), corner (man, ball), safety (box, match, center). */
export const DEF_IDS: Record<string, DefTake> = {
  "main.run": "enforcer",
  "main.thump": "enforcer",
  "main.box": "enforcer",
  "main.cover": "lockdown",
  "main.man": "lockdown",
  "main.match": "lockdown",
  "main.drop": "hawk",
  "main.ball": "hawk",
  "main.center": "hawk",
  "main.fin": "wrecker",
  "main.blitz": "wrecker",
};
export const DEF_LINES: Record<DefTake, string> = {
  enforcer: "Your tackles hold, and nobody runs you over easily. The wrong tackle still misses",
  lockdown: "Your man has a hard time shaking you on his cut. A double move or a perfect ball still beats you",
  hawk: "Get to the ball and you hang on to it. Out of reach is still out of reach",
  wrecker: "You are off the ball first, and the right swipe frees you sooner. The wrong one still stalls you",
};
export const DEF_RULES: Record<DefTake, TakeRule> = { enforcer: {}, lockdown: {}, hawk: { moment: PICKED }, wrecker: {} };
