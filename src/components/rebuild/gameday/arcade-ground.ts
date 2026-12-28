/**
 * Arcade football, the ground: grass that turns light and dark with the way it was mown as the camera moves, paint that sits
 * on it, a pool of lamp light that falls away to the walls, color thrown by the screens, and rain on it when there is rain.
 * One shape, one draw. Used by arcade-stadium.ts.
 */
import * as THREE from "three";

import { HALF } from "./arcade-paint";
import { HAZE } from "./arcade-people";
import { SUN_EDGE } from "./arcade-six";

export const GROUND_VERT = `varying vec2 vP; varying vec3 vW; varying float vFar;
#include <common>
#include <shadowmap_pars_vertex>
void main() {
  #include <beginnormal_vertex>
  #include <defaultnormal_vertex>
  #include <begin_vertex>
  #include <project_vertex>
  #include <worldpos_vertex>
  #include <shadowmap_vertex>
  vP = vec2( position.x, - position.z ); vW = ( modelMatrix * vec4( position, 1.0 ) ).xyz; vFar = - mvPosition.z;
}`;

export const GROUND_FRAG = `varying vec2 vP; varying vec3 vW; varying float vFar;
uniform sampler2D uMarks, uTurf;
uniform vec3 uWalk, uHome, uHome2, uAway, uNear, uFarC, uGrassA, uGrassB, uFlash, uShade, uPartyCol, uLampCol, uSunCol;
uniform float uTime, uHype, uQuiet, uParty, uMow, uZone, uWet, uSnow;
uniform vec2 uPool, uPlay; uniform vec4 uSpots[ 3 ]; uniform vec3 uTowers[ 8 ];
#include <common>
#include <packing>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
${HAZE}
// How much of this dot a line covers: d = distance from its middle, w = its width, f = the dot's size on the grass.
float ln( float d, float w, float f ) { return clamp( ( w * 0.5 + f * 0.5 - abs( d ) ) / f, 0.0, 1.0 ) * min( 1.0, w / f ); }
float over( float d, float f ) { return clamp( d / f + 0.5, 0.0, 1.0 ); }
float bands( float t, float f ) { return clamp( ( 0.25 - abs( fract( t * 0.5 ) - 0.5 ) ) / max( f, 1e-4 ) + 0.5, 0.0, 1.0 ); }
float ink( float a ) { return clamp( ( a - 0.5 ) / max( fwidth( a ), 0.02 ) + 0.5, 0.0, 1.0 ); }
float hash2( vec2 p ) { p = fract( p * vec2( 0.1031, 0.1130 ) ); p += dot( p, p.yx + 33.33 ); return fract( ( p.x + p.y ) * p.y * 17.0 ); }
float soft2( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( hash2( i ), hash2( i + vec2( 1.0, 0.0 ) ), f.x ), mix( hash2( i + vec2( 0.0, 1.0 ) ), hash2( i + 1.0 ), f.x ), f.y ); }
#ifdef SIX
uniform vec2 uEnd6; uniform vec4 uHit6;
${SUN_EDGE}
#endif
void main() {
  vec2 p = vP, f = max( fwidth( vP ), vec2( 1e-4 ) );
  vec3 V = normalize( cameraPosition - vW );
  float ax = abs( p.x ), W = ${HALF.toFixed(4)}, end = max( - p.y, p.y - 100.0 ), out_ = max( ax - W, end - 10.0 ), fo = max( f.x, f.y * step( ax - W, end - 10.0 ) );
  float inside = step( out_, 0.0 ), calm = clamp( 1.0 - f.y * 0.5, 0.0, 1.0 ), zone = over( end, f.y );
  // ---- grass. One small picture of real blades, laid at two sizes and turned so it never shows a pattern; far off it melts into
  // its own average, so nothing sparkles. r = the light on the blades, g = how thick it grows, b = tone over a yard or two.
  vec3 t1 = texture2D( uTurf, p / 1.9 ).rgb, t2 = texture2D( uTurf, vec2( p.x * 0.8 - p.y * 0.6, p.x * 0.6 + p.y * 0.8 ) / 5.3 + 0.37 ).rgb, t3 = texture2D( uTurf, p / 47.0 + 0.11 ).rgb;
  float bl = t1.r * 0.72 + t2.r * 0.28 - 0.5, thick = t1.g * 0.6 + t2.g * 0.4, tone = t3.b * 0.65 + t2.b * 0.35 - 0.5;
  // Everything painted on it, and where one mown strip meets the next, has the blades' own ragged edge.
  vec2 rag = ( vec2( t1.g, t1.r ) - 0.5 ) * 0.045 * calm; p += rag;
  // Which way each strip lies: light when it leans away from you, dark when it leans at you, so the field turns as you move.
  float t = p.y / ( uMow > 0.5 && uMow < 1.5 ? 10.0 : 5.0 ) + 40.0, s = bands( t, f.y / 10.0 + 0.012 );
  if ( uMow > 1.5 && uMow < 2.5 ) { float c2 = bands( p.x / 5.33 + 40.5, f.x / 10.6 + 0.012 ); s = s * c2 + ( 1.0 - s ) * ( 1.0 - c2 ); }
  if ( uMow > 2.5 ) s = bands( ( p.y + p.x * 0.42 ) / 5.0 + 40.0, ( f.y + f.x * 0.42 ) / 10.0 + 0.012 );
  float lean = s * 2.0 - 1.0;
  vec3 grass = mix( uGrassB, uGrassA, s * 0.86 + 0.07 ) * ( 1.0 + lean * ( 0.07 + V.z * 0.3 ) );
  // Tone: a little yellower here, a little bluer there; a little worn down the middle, where the game is played.
  grass *= vec3( 1.0 + tone * 0.62, 1.0 + tone * 0.3, 1.0 - tone * 0.16 );
  float worn = smoothstep( 0.02, 0.3, tone + 0.1 * exp( - ax * ax / 60.0 ) ) * exp( - ax * ax / 190.0 ) * inside;
  grass = mix( grass, vec3( 0.155, 0.185, 0.062 ), worn * 0.3 );
  #ifdef SIX
  // Round 6: the strips further apart, and grass that has been played on: thin and dry between the hashes and before the goals.
  grass *= 1.0 + lean * 0.075;
  float tread = max( exp( - ax * ax / 34.0 ), exp( - ax * ax / 90.0 ) * smoothstep( 14.0, 4.0, min( abs( p.y - 5.0 ), abs( p.y - 95.0 ) ) ) );
  // (With no sun on it a dry patch looks like a stain: half as strong then, and one long worn strip down the middle, not spots.)
  float dull = 1.0 - smoothstep( 0.0, 0.6, uSunCol.r );
  float bare = mix( smoothstep( 0.4, 0.78, tread * 0.62 + tone * 0.9 + ( thick - 0.5 ) * 0.35 ), smoothstep( 0.3, 1.0, tread * 0.92 + tone * 0.22 + ( thick - 0.5 ) * 0.3 ), dull ) * inside;
  grass = mix( grass, vec3( 0.27, 0.235, 0.105 ), bare * mix( 0.5, 0.25, dull ) );
  #endif
  // The blades: lit tips, dark between them. The strips that lean away show more tip.
  // (Close by one sees into it: the roots go deep and cool, the tips warm.)
  float deep = calm * smoothstep( 46.0, 12.0, vFar );
  grass *= ( 0.44 + 0.66 * thick + 0.16 ) * ( 1.0 + bl * ( 1.6 + 0.9 * deep + 0.3 * lean * V.z ) );
  grass *= mix( vec3( 1.0 ), mix( vec3( 0.82, 0.9, 1.04 ), vec3( 1.2, 1.12, 0.84 ), smoothstep( -0.16, 0.2, bl ) ), deep * 0.8 );
  // Clumps a few yards across, so the eye has something to judge the distance by.
  grass *= 1.0 + ( texture2D( uTurf, p / 17.0 + 0.53 ).b - 0.5 ) * 0.55;
  // Shine: a wide soft glare where the grass lies toward the lamps, strongest at a low angle, broken up by the blades.
  float graze = pow( 1.0 - max( 0.0, V.y ), 3.0 );
  grass += uLampCol * vec3( 0.34, 0.42, 0.24 ) * graze * ( 0.085 + 0.07 * lean * V.z ) * ( 0.75 + bl * 1.6 ) * smoothstep( 40.0, 4.0, ax );
  vec3 c = grass;
  // ---- end zones, each place its own pattern in the team's two tones, over the same clumps.
  vec3 team = p.y > 50.0 ? uFarC : uNear;
  float pat = uZone < 0.5 ? bands( ( p.x + p.y * 0.8 ) / 2.6 + 60.0, ( f.x + f.y * 0.8 ) / 5.2 )
    : uZone < 1.5 ? abs( bands( p.x / 2.665 + 60.0, f.x / 5.3 ) - bands( p.y / 2.5 + 60.0, f.y / 5.0 ) )
    : uZone < 2.5 ? bands( ( p.y + ax * 0.55 ) / 2.2 + 60.0, ( f.y + f.x * 0.55 ) / 4.4 )
    : over( min( min( end, 10.0 - end ), W - ax ) - 1.1, max( f.x, f.y ) );
  c = mix( c, team * mix( 0.64, 0.86, pat ) * ( 0.8 + 0.3 * thick + bl * 0.95 ), zone );
  // ---- paint. Numbers, names and the mark at midfield: a dark edge, white, the home color.
  vec2 uv = vec2( p.x / ( W * 2.0 ) + 0.5, ( p.y + 10.0 ) / 120.0 );
  vec3 m = texture2D( uMarks, uv ).rgb * inside;
  float my = p.y - 50.0, crest = step( ax, 5.4 - max( 0.0, - my - 2.6 ) * 0.55 ) * step( abs( my ), 3.7 );
  c = mix( c, uHome * 0.8, crest );
  c = mix( c, mix( c * vec3( 0.1, 0.16, 0.24 ), vec3( 0.0, 0.008, 0.04 ), zone ), ink( m.g ) * mix( 0.62, 0.86, zone ) );
  float white = ink( m.r ), blue = ink( m.b );
  c = mix( c, mix( vec3( 0.80, 0.83, 0.82 ), grass * 1.25 + 0.17, uQuiet * ( 1.0 - zone ) ), white );
  c = mix( c, uHome * mix( 1.0, 0.72, step( 0.0, p.x + ( p.y - 50.0 ) * 0.35 ) ), blue );
  // Lines: every five yards, hashes every yard, fat goal lines. The same numbers a hand's width over throw a shadow: the paint is thick.
  float play = over( - end + 0.05, f.y ), hx = min( abs( ax - W * 0.24 ), abs( ax - W + 1.0 ) ), under[ 2 ];
  for ( int i = 0; i < 2; i ++ ) {
    float oy = float( i ) * 0.075, d5 = ( fract( ( p.y + oy ) / 5.0 + 0.5 ) - 0.5 ) * 5.0, d1 = fract( p.y + oy + 0.5 ) - 0.5;
    float l = max( ln( d5, 0.3, f.y ) * play, ln( d1, 0.2, f.y ) * over( 0.44 - hx, f.x ) * play * calm );
    under[ i ] = max( l, ln( end + oy, 0.62, f.y ) );
  }
  float taken = ( 1.0 - crest ) * ( 1.0 - max( blue, ink( m.g ) * 0.85 ) ), line = under[ 0 ] * taken * inside;
  vec3 mo = texture2D( uMarks, uv + vec2( -0.05 / ( W * 2.0 ), 0.075 / 120.0 ) ).rgb * inside;
  float lip = clamp( max( under[ 1 ] * taken * inside, ink( mo.r ) * ( 1.0 - ink( mo.b ) ) ) - max( line, white ), 0.0, 1.0 ) * calm;
  c *= 1.0 - 0.22 * lip;
  c = mix( c, vec3( 0.80, 0.83, 0.82 ), line * 0.96 );
  // Paint is on the blades, not over them: they still catch the light, and here and there the green comes through.
  float pt = max( max( line, white ), blue * ( 1.0 - white ) );
  c = mix( c, mix( grass, c, 0.93 ) * ( 0.96 + bl * 0.5 + 0.1 * thick ), pt * ( 0.35 + 0.65 * calm ) );
  c = mix( c, grass, pt * smoothstep( 0.4, 0.2, thick + bl * 0.5 ) * 0.22 * calm );
  // ---- outside: a fat white border, a stripe of the second color, then the walk round the field.
  float o = over( out_, fo );
  vec3 walk = mix( uWalk, vec3( 0.03, 0.035, 0.13 ), over( out_ - 4.4, fo ) );
  walk *= 1.0 + 0.16 * bands( ( out_ > 4.4 ? ( p.x + p.y ) : p.y * 1.0 ) / 3.0 + 60.0, ( f.x + f.y ) / 6.0 );
  walk *= 0.88 + bl * 0.35 + 0.12 * thick;
  walk = mix( walk, uHome2 * 0.85, ln( out_ - 4.4, 0.34, fo ) );
  vec3 rim = mix( vec3( 0.7, 0.75, 0.82 ) * ( 0.9 + bl * 0.5 + 0.16 * thick ), uHome2 * 0.8 * ( 0.9 + bl * 0.4 + 0.12 * thick ), over( out_ - 1.35, fo ) );
  rim = mix( rim, walk, over( out_ - 1.85, fo ) );
  c = mix( c, rim, o );
  if ( uSnow > 0.0 ) { float drift = soft2( p * 0.33 ) * 0.6 + soft2( p * 0.9 + 3.0 ) * 0.4; c = mix( c, vec3( 0.8, 0.86, 1.0 ), smoothstep( 0.42, 0.62, drift + min( out_ - 2.0, 9.0 ) * 0.05 ) * smoothstep( 1.0, 3.5, out_ ) * 0.9 ); }
  // ---- light. The towers all point at the middle; past the border it drops away fast.
  float mid = exp( - pow( ax / 20.0, 2.6 ) * 0.62 ) * exp( - pow( abs( p.y - 50.0 ) / 60.0, 4.0 ) * 0.55 );
  float each = 0.5 + 0.5 * cos( p.y * 0.2094 ) * cos( p.x * 0.09 );
  float pool = mix( uPool.y, uPool.x * ( 0.9 + 0.16 * each ), mid ) * mix( 1.0, 0.52, smoothstep( 0.5, 7.5, out_ ) );
  // The brightest of it is where the game is, like a camera set for the ball.
  vec2 from = ( p - uPlay ) * vec2( 0.05, 0.042 );
  pool *= 0.68 + 0.68 * exp( - dot( from, from ) * 0.8 );
  #ifdef SIX
  // Under the lamps: each bank throws its own pool, the grass between them and by the walls falls off cool.
  float dark = 1.0 - smoothstep( 0.0, 0.5, uSunCol.r ), lit6 = 0.5 + 0.5 * cos( ( p.y - 50.0 ) * 0.2094 );
  pool *= 1.0 - dark * 0.52 * ( 1.0 - 0.9 * lit6 * lit6 ) * smoothstep( 3.0, 17.0, ax );
  #endif
  vec3 light = vec3( pool );
  #ifdef SIX
  light *= mix( vec3( 1.0 ), mix( mix( vec3( 0.62, 0.86, 1.34 ), vec3( 0.86, 0.94, 1.1 ), max( zone, over( out_, fo ) ) ), vec3( 1.05, 1.02, 0.94 ), smoothstep( 0.45, 1.15, pool ) ), dark );
  #endif
  float shadow = getShadowMask();
  if ( uSunCol.r > 0.6 ) {
    // Low sun: the west stand's own long shadow lies across one side, its edge stepped like the rim.
    float edge = p.x + 13.0 + 2.2 * floor( 2.0 * sin( p.y * 0.11 ) ) + p.y * 0.05; float sunny = smoothstep( -0.9, 0.9, edge );
    #ifdef SIX
    // Round 6: a real edge, cool under the stand and warm out in the sun.
    float se = sunEdge( p.x, p.y ); sunny = clamp( se / max( 0.5, f.x * 1.5 ) + 0.5, 0.0, 1.0 );
    light *= mix( vec3( 0.27, 0.42, 0.74 ), vec3( 1.34, 1.12, 0.72 ), sunny ); shadow = mix( 0.45 + 0.55 * shadow, shadow, sunny );
    #else
    light *= mix( vec3( 0.66, 0.7, 0.95 ), vec3( 1.12, 0.98, 0.78 ), sunny );
    #endif
  }
  c *= light * mix( uShade * vec3( 0.62, 0.7, 0.86 ), vec3( 1.0 ), shadow );
  // Screens and signs color what is in front of them.
  float wall = 10.0 - out_, hum = 0.88 + 0.12 * sin( uTime * 1.7 + p.y * 0.15 );
  vec3 glow = uHome * exp( - max( wall, 0.0 ) / 2.6 ) * 0.75 * hum;
  vec2 e1 = vec2( ( ax - 16.4 ) / 7.5, ( 11.0 - max( - p.y, p.y - 100.0 ) ) / 9.0 );
  glow += ( p.x * ( p.y > 50.0 ? 1.0 : -1.0 ) > 0.0 ? uAway : uHome ) * exp( - dot( e1, e1 ) ) * 0.5;
  glow = mix( glow, uPartyCol * ( exp( - max( wall, 0.0 ) / 5.0 ) + exp( - dot( e1, e1 ) * 0.4 ) ) * ( 0.9 + 0.5 * sin( uTime * 14.0 ) ), uParty );
  c += glow * ( 0.16 + c * 1.1 );
  // Rain: darker, and every tower stands in it as a long broken streak.
  if ( uWet > 0.0 ) {
    c *= vec3( 0.8, 0.84, 0.88 );
    float rp = soft2( p * vec2( 3.1, 1.3 ) + vec2( 0.0, uTime * 0.6 ) ) - 0.5;
    vec3 Rv = reflect( - V, normalize( vec3( rp * 0.075, 1.0, ( soft2( p * 2.3 + 9.0 ) - 0.5 ) * 0.06 ) ) );
    float st = 0.0;
    for ( int i = 0; i < 8; i ++ ) { vec3 L = normalize( uTowers[ i ] - vec3( p.x, 0.0, - p.y ) ); vec2 h1 = normalize( Rv.xz ), h2 = normalize( L.xz ); float side = h1.x * h2.y - h1.y * h2.x; st += ( exp( - side * side * 2600.0 ) + 0.12 * exp( - side * side * 300.0 ) ) * step( 0.0, dot( h1, h2 ) ) * exp( - pow( ( Rv.y - L.y ) * 2.6, 2.0 ) ); }
    float puddle = mix( 0.45, 1.0, smoothstep( 0.4, 0.7, soft2( p * vec2( 0.21, 0.13 ) + 5.0 ) ) );
    c += vec3( 0.72, 0.86, 1.0 ) * uLampCol * st * 0.5 * smoothstep( -0.1, 0.22, bl + 0.1 ) * smoothstep( 0.92, 0.45, V.y ) * puddle * ( 1.0 - 0.6 * max( line, white ) ) * mix( 0.4, 1.0, shadow );
    c += uHome * exp( - max( wall, 0.0 ) / 7.0 ) * 0.12 * puddle;
    vec2 g = p * 0.9; vec2 id = floor( g ); float h = hash2( id ), ph = fract( uTime * 1.6 + h * 7.0 ); float d = length( fract( g ) - vec2( 0.3 + 0.4 * h, 0.3 + 0.4 * fract( h * 9.0 ) ) );
    c += 0.2 * smoothstep( 0.03, 0.0, abs( d - ph * 0.3 ) ) * ( 1.0 - ph ) * calm * step( 0.35, h ) * smoothstep( 0.09, 0.03, f.y );
  }
  // Colored lights sweeping the grass on a big play.
  for ( int i = 0; i < 3; i ++ ) { float r = length( ( p - uSpots[ i ].xy ) * vec2( 1.0, 0.8 ) ); c += ( c * 0.8 + 0.03 ) * uSpots[ i ].w * smoothstep( uSpots[ i ].z, uSpots[ i ].z - 1.4, r ) * ( i == 1 ? uHome2 : vec3( 1.0 ) ); }
  #ifdef SIX
  // A touchdown: that end zone swells once, softly, in its own paint (the scorer's color on the other side's made a third one nobody wears). A big hit: a pool of light where it was, the grass round it a step back.
  if ( uEnd6.y > 0.0 ) c += ( c * 0.95 + vec3( 0.05, 0.045, 0.035 ) ) * uEnd6.y * zone * inside * step( 0.0, ( p.y - 50.0 ) * ( uEnd6.x - 0.5 ) );
  if ( uHit6.z + uHit6.w > 0.0 ) {
    float hr = length( ( p - uHit6.xy ) * vec2( 1.0, 0.9 ) );
    c *= 1.0 - 0.62 * uHit6.w * smoothstep( 3.0, 7.5, hr );
    c += ( c * 1.3 + 0.08 ) * vec3( 1.0, 0.93, 0.76 ) * uHit6.z * ( 1.0 - smoothstep( 2.0, 6.5, hr ) );
  }
  #endif
  c += c * uFlash * 0.4;
  gl_FragColor = vec4( mix( c, haze( c, vFar + 8.0 ), mix( 0.55, 1.0, o ) ), 1.0 );
}`;

let sod: THREE.DataTexture | null = null;
/** A small square of turf that repeats: thousands of short blades leaning mostly one way. Made once, the first time it's needed. */
function turf(): THREE.DataTexture {
  if (sod) return sod;
  const N = 256;
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  // Soft noise that meets itself at the edges.
  const cloud = (cells: number) => {
    const at = Float32Array.from({ length: cells * cells }, rnd);
    const row = Array.from({ length: N }, (_, i) => {
      const f = (i / N) * cells;
      const k = f - Math.floor(f);
      return [Math.floor(f) % cells, (Math.floor(f) + 1) % cells, k * k * (3 - 2 * k)] as const;
    });
    return (x: number, y: number) => {
      const [x0, x1, u] = row[x]!;
      const [y0, y1, v] = row[y]!;
      const a = at[y0 * cells + x0]! * (1 - u) + at[y0 * cells + x1]! * u;
      const b = at[y1 * cells + x0]! * (1 - u) + at[y1 * cells + x1]! * u;
      return a * (1 - v) + b * v;
    };
  };
  const [c1, c2, c3, c4] = [cloud(5), cloud(13), cloud(29), cloud(3)];
  const light = new Float32Array(N * N).fill(0.3);
  for (let i = 0; i < 4200; i++) {
    // One blade: dark at the root, bright at the tip, drawn over the ones before it.
    const [x, y, len] = [rnd() * N, rnd() * N, 9 + rnd() * 14];
    const lean = (rnd() - 0.5) * 1.5 + (c1(x | 0, y | 0) - 0.5) * 1.6;
    const [dx, dy] = [Math.sin(lean), Math.cos(lean)];
    const tip = 0.42 + rnd() * 0.5;
    const wide = rnd() < 0.25 ? 2 : 1;
    for (let k = 0; k < len; k++) {
      const v = 0.2 + (tip - 0.2) * (k / len) ** 0.8;
      const [px, py] = [Math.floor(x + dx * k) & (N - 1), Math.floor(y + dy * k) & (N - 1)];
      light[py * N + px] = v;
      if (wide > 1 && k < len * 0.75) light[py * N + ((px + 1) & (N - 1))] = v * 0.86;
    }
  }
  const mean = light.reduce((a, b) => a + b, 0) / light.length;
  const d = new Uint8Array(N * N * 4);
  for (let y = 0, i = 0; y < N; y++)
    for (let x = 0; x < N; x++, i++) {
      d[i * 4] = Math.max(0, Math.min(255, (0.5 + (light[i]! - mean) * 1.15) * 255));
      d[i * 4 + 1] = (c2(x, y) * 0.6 + c3(x, y) * 0.4) * 255;
      d[i * 4 + 2] = (c4(x, y) * 0.45 + c1(x, y) * 0.35 + c2(x, y) * 0.2) * 255;
      d[i * 4 + 3] = 255;
    }
  sod = new THREE.DataTexture(d, N, N);
  sod.wrapS = sod.wrapT = THREE.RepeatWrapping;
  sod.magFilter = THREE.LinearFilter;
  sod.minFilter = THREE.LinearMipmapLinearFilter;
  sod.generateMipmaps = true;
  sod.anisotropy = 4;
  sod.needsUpdate = true;
  return sod;
}
const c = (h: string) => ({ value: new THREE.Color(h) });
export const groundUniforms = () => ({
  uMarks: { value: null as THREE.Texture | null },
  uTurf: { value: turf() },
  uWalk: c("#fff"),
  uHome: c("#fff"),
  uHome2: c("#fff"),
  uAway: c("#fff"),
  uNear: c("#fff"),
  uFarC: c("#fff"),
  uGrassA: c("#5b9440"),
  uGrassB: c("#3b7430"),
  uShade: { value: new THREE.Color(0.3, 0.42, 0.66) },
  uSnow: { value: 0 },
  uWet: { value: 0 },
  uMow: { value: 0 },
  uZone: { value: 0 },
  uPool: { value: new THREE.Vector2(1.1, 0.5) },
  uPlay: { value: new THREE.Vector2(0, 50) },
  uQuiet: { value: 0 },
  uTowers: { value: Array.from({ length: 8 }, () => new THREE.Vector3()) },
});
