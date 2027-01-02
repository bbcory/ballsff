/**
 * How far the lamps go to embers while somebody is on fire, 0 to 1 each: the one with the shadow, those behind the men, the thin edge round them.
 * In the new look skin, hair and shirts keep their own colors: it is the flames and the edge that say it. (At half and four fifths everybody on the
 * court turned red, a white-haired man most of all, and people took it for a fault.)
 */
export const heatOf = (arcade: boolean): { key: number; back: number; edge: number } => (arcade ? { key: 0.12, back: 0.16, edge: 0.6 } : { key: 0.5, back: 0.8, edge: 0 });
