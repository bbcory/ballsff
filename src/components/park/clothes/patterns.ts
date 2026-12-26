/**
 * Patterns on clothes: which there are, and where the second color goes. Only paint: no pattern needs a new shape. The names are in people's
 * saved outfits and in what friends send each other, so a name stays, and keeps its look.
 *
 * In the paint: no fwidth, no dFdx, no texture2D and no loops (they make the first open slow). A soft edge is `ca( d )`, d in heights of a man, or
 * `soft( d, unit )`; `inkPx` is the size of a pixel. Fine lines that repeat fade to their average from far away, or they shimmer.
 */
export const PATTERNS = ["plain", "block", "stripes", "slash", "patches"] as const;
export type Pattern = (typeof PATTERNS)[number];
/** Pants, shorts and jeans. */
export const LOW_PATTERNS = ["plain"] as const;
export type LowPattern = (typeof LOW_PATTERNS)[number];

/** `topP` is the place in PATTERNS. 0 to 1: how much of the second color this place on a top gets. */
export const TOP_GLSL = `
/** Where the second color goes on a top: the same on every size of man, because it is drawn on the resting one. */
float topMark( vec3 r ) {
  float ax = abs( r.x ); float al = dot( vec3( ax, r.yz ) - vec3( 0.11455, 0.81148, 0.01148 ), normalize( vec3( 0.10223, -0.11466, 0.00184 ) ) );
  bool arm = ax > 0.135 + 0.30 * max( 0.0, 0.70 - r.y ) && al > 0.0;
  if ( topP == 1 ) return arm ? 1.0 : ca( 0.752 - r.y );
  if ( topP == 2 ) { float v = arm ? al - 0.062 : 0.742 - r.y; return max( ca( abs( v ) - 0.011 ), ca( abs( v - 0.026 ) - 0.0052 ) ); }
  if ( topP == 3 ) { float v = ( r.z > 0.0 ? r.x : - r.x ) * 0.72 + r.y - 0.700; return arm ? ( r.x > 0.0 ? 0.0 : 1.0 ) : ca( - v ); }
  if ( topP == 4 ) { vec2 c = vec2( ( r.z > 0.0 ? r.x : 0.7 - r.x ), r.y ) * 17.0; float n = vn( c ) * 0.65 + vn( c * 2.1 + 9.0 ) * 0.35; return smoothstep( 0.52, 0.535, n ); }
  return 0.0;
}`;
/** `lowP` is the place in LOW_PATTERNS. The same for what he has on his legs. */
export const LOW_GLSL = `
float lowMark( vec3 r ) {
  return 0.0;
}`;
