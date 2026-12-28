/**
 * The last coat on a person seen near (CITY-GRAPHICS.md): cloth with its knit and its folds, side seams, skin that answers light softly,
 * shoes and hair that shine a little, some shade under and light over. It is added to the athlete's own paint and changes nobody's skin
 * colour, build, hair or face. One coat for the City and the games: Player builder's work, moved here from scripts/city/people-finish.ts.
 */
import * as THREE from "three";
import { K } from "./arcade";

const [HAIR, BEARD, TIE, SOCK] = [K.hair, K.beard, K.tie, K.sock];

/** Which of him is cloth (never the face, eyes or bare skin), and where it folds. (vR: height = 1.) */
const MARK = /* glsl */ `
#include <normal_fragment_maps>
float cityHair = kind == ${HAIR} || kind == ${BEARD} ? 1.0 : 0.0, cityShoe = kind == 3 || kind == 6 || kind == 36 || kind == 37 || kind == 44 || kind == 52 || kind == 53 ? 1.0 : 0.0;
float cityLid = kind == ${K.helmet} || kind == ${K.cage} ? 1.0 : 0.0;
float cityCloth = ( kind == 0 || kind == 1 || kind == 10 || kind == ${TIE} ) ? 0.0 : ( 1.0 - clamp( isSkin * 2.0, 0.0, 1.0 ) ) * ( 1.0 - cityHair ) * ( 1.0 - cityShoe ) * ( 1.0 - cityLid );
`;

/**
 * The folds are light and shade painted on (a bent surface comes out in steps on a phone): short creases bunched at the waist and over the
 * knee, soft pleats down the legs, drags across the chest and back. Each is lit above and dark below, broken up so none rings him.
 */
const FOLDS = /* glsl */ `
    vec3 r = vR.xyz; float n = vn( vec2( r.x * 26.0 + r.z * 17.0, r.y * 22.0 ) ), m = vn( vec2( r.x * 31.0 - r.z * 29.0, r.y * 13.0 + 7.0 ) );
    float fold = 0.0;
    if ( uLarge > 0.0 ) {
  float waist = exp( - pow( ( r.y - 0.590 ) / 0.030, 2.0 ) ), knee = exp( - pow( ( r.y - 0.385 ) / 0.028, 2.0 ) );
      fold = ( waist * sin( r.y * 260.0 + 9.0 * n ) + 0.8 * knee * sin( r.y * 230.0 + 8.0 * m ) ) * smoothstep( 0.30, 0.70, m );
      fold *= uLarge;
    }
    fold += 0.9 * smoothstep( 0.52, 0.41, r.y ) * smoothstep( 0.35, 0.37, r.y ) * sin( atan( r.z, abs( r.x ) - 0.06 ) * 6.0 + 4.0 * n );
    fold += 0.8 * smoothstep( 0.60, 0.66, r.y ) * sin( ( r.y * 1.6 + abs( r.x ) ) * 80.0 + 7.0 * m ) * smoothstep( 0.55, 0.85, n );
    if ( uLarge > 0.0 ) {
      // Shorts: heavier where they hang from the hips, and rippled along the hem.
      fold += 1.1 * uLarge * exp( - pow( ( r.y - 0.528 ) / 0.022, 2.0 ) ) * sin( abs( r.x ) * 200.0 + r.y * 130.0 + 5.0 * n );
      fold += 1.1 * uLarge * exp( - pow( ( r.y - 0.383 ) / 0.018, 2.0 ) ) * sin( atan( r.z, abs( r.x ) - 0.06 ) * 13.0 + 4.0 * m );
    }
    outgoingLight *= 1.0 + 0.30 * clamp( fold, -1.0, 1.0 ) * cityCloth;
    // (On black cloth a darker crease can't be seen: the lit side of each is lifted too.)
    outgoingLight += 0.016 * clamp( fold, 0.0, 1.0 ) * cityCloth;
    if ( uLarge > 0.0 ) {
      // Sewn on, so it stands up: light along its upper edge, shade along its lower.
      float luma = dot( diffuseColor.rgb, vec3( 0.3, 0.59, 0.11 ) );
      outgoingLight *= 1.0 + clamp( - dFdy( luma ) * 2.4, -0.4, 0.55 ) * cityCloth * uLarge;
      // Stitching: wherever one colour is sewn onto another (the number, the stripes, the hems), a fine shadow runs round it.
      float sewn = clamp( length( fwidth( diffuseColor.rgb ) ) * 2.6 - 0.04, 0.0, 1.0 );
      outgoingLight *= 1.0 - 0.34 * sewn * cityCloth * uLarge;
      // Socks are ribbed.
      if ( kind == ${SOCK} ) outgoingLight *= 1.0 + 0.13 * uLarge * sin( atan( r.z, abs( r.x ) - 0.055 ) * 34.0 ) * ( 1.0 - smoothstep( 0.6, 1.6, fwidth( atan( r.z, abs( r.x ) - 0.055 ) * 34.0 ) ) );
      // The knit: a jersey's little holes, or a weave; gone (not sparkling) from further off.
      vec2 g = vec2( ( r.x + r.z ) * 190.0, r.y * 190.0 );
      float near = 1.0 - smoothstep( 0.3, 0.75, max( fwidth( g.x ), fwidth( g.y ) ) );
      float knit = kind == 2 ? - smoothstep( 0.36, 0.20, length( fract( g ) - 0.5 ) ) * 0.30 : sin( g.x * 6.2832 ) * sin( g.y * 6.2832 ) * 0.11;
      outgoingLight *= 1.0 + knit * near * cityCloth * ( 0.35 + 0.65 * smoothstep( 0.55, 0.66, r.y ) );
    }
`;

/**
 * Lit as an illustration (Valve, Team Fortress 2): the light wraps round him, the shade is cool and never black, a narrow warmer and richer
 * band runs where light turns to shade (on skin above all), and he is darkest at the feet so the eye goes to chest and face. Every step is
 * a tint of what he already is: nobody's colour changes.
 */
const DRAWN = /* glsl */ `
  #if NUM_DIR_LIGHTS > 0
    vec3 keyDir = directionalLights[ 0 ].direction;
  #else
    vec3 keyDir = normalize( vec3( 0.3, 0.8, 0.5 ) );
  #endif
  float wrap = dot( normal, keyDir ) * 0.5 + 0.5;
  outgoingLight *= mix( vec3( 0.84, 0.89, 1.14 ), vec3( 1.07, 1.03, 0.97 ), smoothstep( 0.22, 0.86, wrap ) );
  outgoingLight += diffuseColor.rgb * ( vec3( 0.030, 0.040, 0.105 ) * ( 1.0 - wrap ) + 0.055 * wrap * wrap );
  float band = exp( - pow( ( wrap - 0.50 ) / 0.13, 2.0 ) ) * ( 0.35 + 0.65 * clamp( isSkin * 2.0, 0.0, 1.0 ) );
  float grey = dot( outgoingLight, vec3( 0.3, 0.59, 0.11 ) );
  outgoingLight = max( mix( outgoingLight, mix( vec3( grey ), outgoingLight, 1.32 ) * vec3( 1.10, 0.96, 0.90 ), band ), 0.0 );
  // Feet and shins a fifth darker, chest and face the lightest.
  outgoingLight *= mix( 0.79, 1.07, smoothstep( 0.04, 0.70, vR.y ) );
`;

/** An edge only where he is seen all but edge-on, and more the more that surface looks up: a line on shoulders, head and arms. */
const RIM_WAS = "float rim = smoothstep( 0.58, 0.84, 1.0 - saturate( dot( normal, normalize( vViewPosition ) ) ) ) * ( 0.3 + 0.7 * saturate( normal.y + 0.25 ) );";
const RIM = "float upward = saturate( dot( normal, normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz ) ) );\nfloat rim = pow( 1.0 - saturate( dot( normal, normalize( vViewPosition ) ) ), 4.0 ) * ( 0.25 + 1.9 * upward );";

/** The City's two edges from behind (the games have their own: the paint's rim and edge.ts). */
const EDGES = /* glsl */ `
  vec3 sunV = normalize( ( viewMatrix * vec4( 0.5, 0.27, -0.83, 0.0 ) ).xyz ); float side = sunV.x < 0.0 ? -1.0 : 1.0;
  // Two edges from behind, as the games light their players: warm and bright on the sun's side, cool on the other.
  float warm = saturate( dot( normal, vec3( 0.84 * side, 0.42, -0.34 ) ) + 0.15 ), cool = saturate( dot( normal, vec3( -0.84 * side, 0.42, -0.34 ) ) + 0.15 );
  // (Less on what is already light, or white socks and shoes glow and lose what is on them.)
  outgoingLight += ( diffuseColor.rgb * 0.9 + 0.055 ) * edge * ( 1.0 - 0.8 * smoothstep( 0.35, 0.8, dot( diffuseColor.rgb, vec3( 0.3, 0.59, 0.11 ) ) ) ) * ( warm * vec3( 2.5, 1.7, 0.95 ) + cool * vec3( 0.65, 0.95, 1.55 ) );
`;

/** In the games: one soft highlight on skin that faces up, at the shoulders, the arms and the forehead. */
const SHEEN = /* glsl */ `
  float side = 1.0;
  outgoingLight += vec3( 0.10, 0.075, 0.06 ) * pow( saturate( dot( normal, normalize( vec3( 0.25, 0.85, 0.45 ) ) ) ), 9.0 ) * isSkin * smoothstep( 0.55, 0.68, vR.y );
  // A helmet is a hard shell: one small hard light on it, and the room's light in its top.
  if ( cityLid > 0.0 ) outgoingLight += vec3( 0.85 ) * pow( saturate( dot( normal, normalize( vec3( 0.28, 0.72, 0.62 ) ) ) ), 60.0 ) + vec3( 0.07, 0.08, 0.11 ) * smoothstep( 0.2, 0.9, normal.y ) * ( kind == ${K.helmet} ? 1.0 : 0.4 );
  // White cloth is a little grey in its shade and doesn't burn out under the lamps: the number and the folds stay.
  float pale = smoothstep( 0.45, 0.8, dot( diffuseColor.rgb, vec3( 0.3, 0.59, 0.11 ) ) ) * ( 1.0 - clamp( isSkin * 2.0, 0.0, 1.0 ) ) * ( 1.0 - cityShoe ) * ( 1.0 - cityHair ) * ( 1.0 - cityLid );
  outgoingLight *= 1.0 - pale * ( 0.17 + 0.17 * saturate( 0.8 - normal.y ) + ( kind == ${K.fpants} ? 0.10 : 0.0 ) );
`;

/**
 * In the games the camera stands further off: the big folds are twice as deep, with one more from the armpit to the waist. Football pants are
 * stretched over pads, so they take only a few long folds from hip to knee and hardly any weave (more of it read as dirt).
 */
const DEEP = FOLDS.replace("outgoingLight *= 1.0 + 0.30 * clamp( fold", `fold += 0.9 * smoothstep( 0.585, 0.62, r.y ) * smoothstep( 0.745, 0.70, r.y ) * smoothstep( 0.075, 0.105, abs( r.x ) ) * sin( r.y * 120.0 - abs( r.x ) * 90.0 + 5.0 * n );
    if ( kind == ${K.fpants} ) fold = sin( atan( r.z, abs( r.x ) - 0.06 ) * 5.0 + r.y * 24.0 + 1.2 * n ) * smoothstep( 0.37, 0.42, r.y ) * smoothstep( 0.575, 0.52, r.y );
    outgoingLight *= 1.0 + 0.52 * clamp( fold`)
  .replace("knit * near * cityCloth", `knit * near * cityCloth * uLarge * ( kind == ${K.fpants} ? 0.25 : 1.0 )`);

/** In the games his number and name are read from the camera: the cloth is all but smooth where they are printed. */
const PLATE = /* glsl */ `
  cityCloth *= 1.0 - 0.88 * ( 1.0 - smoothstep( 0.070, 0.090, abs( vR.x ) ) ) * smoothstep( 0.585, 0.600, vR.y ) * ( 1.0 - smoothstep( 0.765, 0.780, vR.y ) );
`;

const last = (how: { edges: boolean }) => /* glsl */ `
{
  float ndv = saturate( dot( normal, normalize( vViewPosition ) ) ), edge = pow( 1.0 - ndv, 4.0 ) * ( 0.3 + 1.6 * saturate( dot( normal, normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz ) ) ) ) * ( 1.0 - 0.7 * smoothstep( 0.8, 0.97, normal.y ) ); // (grazing only; less on what is flat to the sky: a brim)
${DRAWN}${how.edges ? "" : PLATE}  if ( cityCloth > 0.0 ) {
${how.edges ? FOLDS : DEEP}    float speck = vn( vR.xy * 520.0 + vR.z * 210.0 );
    outgoingLight *= 1.0 + ( speck - 0.5 ) * 0.07 * cityCloth * uLarge${how.edges ? "" : ` * ( kind == ${K.fpants} ? 0.2 : 1.0 )`};
    // Side seams, sewn twice.
    float seam = uLarge * smoothstep( 0.0022, 0.0008, abs( abs( vR.z - 0.004 ) - 0.002 ) ) * step( 0.05, abs( vR.x ) ) * step( 0.37, vR.y ) * step( vR.y, 0.72 );
    outgoingLight *= 1.0 - 0.28 * seam * cityCloth;
  }
  // Skin: the light goes a little into it, warm where it turns away.
  outgoingLight += diffuseColor.rgb * vec3( 0.16, 0.055, 0.03 ) * isSkin * ( 1.0 - ndv );
  // Strands: thin lines of light along the head's round.
  if ( cityHair > 0.0 && uLarge > 0.0 ) outgoingLight += ( diffuseColor.rgb * 0.9 + 0.012 ) * pow( saturate( 1.0 - abs( normal.y - 0.45 ) * 2.4 ), 3.0 ) * ( 0.35 + 0.65 * vn( vec2( atan( vR.x, vR.z ) * 90.0, vR.y * 40.0 ) ) ) * 0.9;
${how.edges ? EDGES : SHEEN}  if ( cityShoe > 0.0 ) {
    // A shine on the toe and along the quarter, a stitched midsole, a treaded outsole, and the laces' own shade.
    // (And their own shade below, so the shape of the shoe reads.)
    outgoingLight *= 0.78 + 0.22 * smoothstep( -0.4, 0.7, normal.y );
    outgoingLight += vec3( 0.16 ) * pow( saturate( dot( normal, normalize( vec3( side * 0.35, 0.82, 0.45 ) ) ) ), 24.0 );
    float y = vR.y, z = vR.z, x = abs( vR.x ) - 0.113;
    float fine = 1.0 - smoothstep( 0.6, 1.4, fwidth( z * 260.0 ) );
    outgoingLight *= 1.0 - 0.45 * smoothstep( 0.0016, 0.0006, abs( y - 0.031 ) );
    outgoingLight *= 1.0 - 0.35 * step( y, 0.014 ) * step( 0.0, sin( z * 260.0 ) ) * fine;
    outgoingLight *= 1.0 - 0.30 * smoothstep( 0.0007, 0.0002, abs( y - 0.040 ) ) * step( 0.0, sin( z * 700.0 ) ) * fine;
    if ( abs( x ) < 0.017 && y > 0.066 && z > 0.02 && z < 0.098 ) outgoingLight *= 0.82 + 0.36 * smoothstep( 0.2, 0.5, abs( fract( z * 82.0 ) - 0.5 ) );
  }
}
#include <opaque_fragment>`;

/**
 * How much of the fine detail a man gets: all of it when he stands tall in the picture, none when he is small, where nobody could see it.
 * One number for the whole of him, so no line ever crosses a body. `tall`: his height as a share of the picture's.
 */
export const largeness = (tall: number): number => THREE.MathUtils.smoothstep(tall, 0.2, 0.28);

/** Sets `large` each time he is drawn, from how far the camera is. */
function measure(o: THREE.Mesh, large: { value: number }): void {
  const was = o.onBeforeRender.bind(o);
  const at = new THREE.Vector3();
  const eye = new THREE.Vector3();
  o.onBeforeRender = (...args) => {
    was(...args);
    const camera = args[2] as THREE.PerspectiveCamera;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    const box = o.geometry.boundingBox!;
    const high = (box.max.y - box.min.y) * at.setFromMatrixColumn(o.matrixWorld, 1).length();
    const far = at.setFromMatrixPosition(o.matrixWorld).distanceTo(eye.setFromMatrixPosition(camera.matrixWorld));
    large.value = largeness((high * camera.projectionMatrix.elements[5]!) / (2 * Math.max(far, 0.01)));
  };
}

/** Once on each of his paints under `root`; what isn't painted as an athlete is left alone. `edges`: the City's own two. */
export function finish(root: THREE.Object3D, how: { edges: boolean } = { edges: false }): void {
  root.traverse((o) => {
    const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
    if (!m || Array.isArray(m) || !m.userData["paint"] || m.userData["coat"]) return;
    m.userData["coat"] = true;
    // (The City's people are always seen close: all of it.)
    const large = { value: 1 };
    if (!how.edges) measure(o as THREE.Mesh, large);
    const [was, key] = [m.onBeforeCompile.bind(m), m.customProgramCacheKey()];
    m.onBeforeCompile = (sh, r) => {
      was(sh, r);
      sh.uniforms["uLarge"] = large;
      sh.fragmentShader = sh.fragmentShader
        .replace("void main() {", "uniform float uLarge;\nvoid main() {")
        // Cloth stays matte, skin isn't plastic, leather and rubber catch a light.
        .replace("float roughnessFactor = rough;", "float roughnessFactor = kind == 3 || kind == 6 || kind == 36 || kind == 37 || kind == 44 || kind == 52 || kind == 53 ? 0.34 : isSkin > 0.5 ? max( rough, 0.66 ) : rough;")
        .replace("#include <normal_fragment_maps>", MARK)
        .replace(RIM_WAS, RIM)
        .replace("#include <opaque_fragment>", last(how));
    };
    m.customProgramCacheKey = () => `${key}+coat-5${how.edges ? "e" : ""}`;
  });
}
