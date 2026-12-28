import { arcadeOn } from "@/lib/rebuild/arcade";

/**
 * The stadium's look of Round 6 (Dec 28): the stand's own shadow across the grass, wear, blocks of light and dark in the crowd.
 * Only with the arcade look on. `?stad6=0` shows the stadium without it, exactly as it was (the shaders then read the same).
 */
export const six = (): boolean => arcadeOn() && (typeof location === "undefined" || new URLSearchParams(location.search).get("stad6") !== "0");
/** For a ShaderMaterial: turns on what stands between `#ifdef SIX` and `#endif`. */
export const sixes = (): Record<string, string> => (six() ? { SIX: "1" } : {});

/**
 * The edge of the west stand's shadow, in yards across from the middle of the field (sun where the answer is above zero): it runs
 * a little slanted, with the notches of the rim and one bright gap where the corner of the bowl is open.
 */
export const SUN_EDGE = `float sunEdge( float x, float y ) {
  float notch = 1.7 * floor( 2.0 * sin( y * 0.11 ) );
  return x + 3.0 + notch + ( y - 50.0 ) * 0.2 + 60.0 * step( abs( y + x * 0.5 - 76.0 ), 4.5 );
}`;
