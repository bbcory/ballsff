/** One-time pop-ups never stack: at most one a visit, the most important first, the rest next time (new look). */

/** The bigger number goes first: what runs out soonest, then news of the app. */
export const POPUP_RANK = { awards: 60, bracket: 50, launch: 40, gameday: 30, cards: 20, whatsNew: 10, previously: 0 } as const;
export type Popup = keyof typeof POPUP_RANK;

/** Who gets this visit's one place, of those who have asked. */
export const firstOf = (asked: Iterable<Popup>): Popup | null => [...asked].sort((a, b) => POPUP_RANK[b] - POPUP_RANK[a])[0] ?? null;
