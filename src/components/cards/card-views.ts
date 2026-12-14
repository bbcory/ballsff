/**
 * The Cards section's view names. Kept in a file of its own, with no imports, because the /cards
 * route checks its address against this list at launch: anything this file imported would ride
 * along in the startup code. Never import a component or card code here.
 */
export const CARD_VIEWS = ["packs", "players", "locker", "binder", "trades", "rankings", "drops", "home"] as const;
export type CardView = (typeof CARD_VIEWS)[number];

/** Session flag: "open today's free pack as soon as the Packs screen shows". Set by the pack-ready tiles. */
export const AUTO_OPEN_KEY = "bb-open-free-pack";
