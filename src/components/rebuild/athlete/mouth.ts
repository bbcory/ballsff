/**
 * The painted mouth of an arcade face, made to move: four numbers the paint reads (arcade.ts), so two mouths blend by plain lerp.
 * With all of them at 0 it is the face as it always was.
 *
 * open: 0 shut .. 1 wide open. curve: -1 a frown .. 1 a smile. teeth: 0 none .. 1 the upper row shows. wide: -1 pursed .. 1 stretched.
 * Two more if wanted. skew: one corner alone, his left up (+). press: lips pressed thin (0..1).
 * The same paint takes a mood's brows, gaze and lines (setBrows, setLines): each 0 is his own face.
 */
import * as THREE from "three";

export type MouthPose = readonly [open: number, curve: number, teeth: number, wide: number, skew?: number, press?: number];

export const MOUTHS = {
  rest: [0, 0, 0, 0],
  open: [0.85, 0, 0.35, -0.25],
  smile: [0, 0.75, 0, 0.35],
  grin: [0.55, 1, 1, 0.55],
  talkA: [0.45, 0.05, 0.7, 0],
  talkB: [0.2, 0, 0.4, -0.45],
  frown: [0, -1, 0, -0.05],
  // (Surprised: a round O. Annoyed: lips pressed. Thinking: one corner up.)
  oh: [0.8, -0.5, 0.35, -0.58],
  pressed: [0, -0.45, 0, 0, -0.3, 0.8],
  thinking: [0, -0.05, 0, -0.12, 0.6, 0.6],
} as const satisfies Record<string, MouthPose>;

export const blendMouth = (a: MouthPose, b: MouthPose, k: number): MouthPose => [0, 1, 2, 3, 4, 5].map((i) => (a[i] ?? 0) + ((b[i] ?? 0) - (a[i] ?? 0)) * k) as unknown as MouthPose;

/** While he speaks: a mouth for the moment `t` (seconds), over `under` (the mood's own mouth). */
export function talking(t: number, under: MouthPose = MOUTHS.rest): MouthPose {
  const syllable = Math.abs(Math.sin(t * 11)) * (0.6 + 0.4 * Math.sin(t * 3.1));
  const shape = blendMouth(MOUTHS.talkB, MOUTHS.talkA, 0.5 + 0.5 * Math.sin(t * 4.3));
  const said = blendMouth(MOUTHS.rest, shape, syllable);
  return [said[0], under[1] + said[1], said[2], under[3] + said[3]];
}

/** What a face made by arcade.ts offers (its paint's userData). \`mouth\` is PlayerView.face's own: curve, open, inner brow, brows up. */
interface Painted {
  mouth: THREE.Vector4;
  lips: THREE.Vector4;
  lines: THREE.Vector4;
  more: THREE.Vector3;
}
const each = (root: THREE.Object3D, f: (p: Painted) => void) =>
  root.traverse((o) => {
    const on = ((o as THREE.Mesh).material as THREE.Material | undefined)?.userData?.["face"] as Painted | undefined;
    if (on) f(on);
  });

/** Sets the mouth of every arcade face under \`root\`. It adds to what PlayerView.face has set. */
export function setMouth(root: THREE.Object3D, p: MouthPose): void {
  each(root, (f) => (f.lips.set(p[0], p[1], p[2], p[3]), (f.lines.z = p[4] ?? 0), (f.lines.w = p[5] ?? 0)));
}
/** His left brow alone, up (in heights), and where he looks besides: to his left, up. (Both brows are PlayerView.face's \`lift\`.) */
export function setBrows(root: THREE.Object3D, left: number, gazeX = 0, gazeY = 0): void {
  each(root, (f) => f.more.set(left, gazeX, gazeY));
}
/** The fold from nose to mouth, and the lines between the brows (0..1). */
export function setLines(root: THREE.Object3D, fold: number, frown: number): void {
  each(root, (f) => ((f.lines.x = fold), (f.lines.y = frown)));
}

/** For the vertex shader: corners, cheeks and jaw go with the mouth. (In heights, on his face as it was modelled.) */
export const MOUTH_MOVES = `
// (The skin's aR is its place with the head's height still on it; a beard's, shell or strand, is its resting place without.)
vM = vKind == 0 ? vec3( aR.x, aR.y - 0.016, aR.z ) : aR.xyz;
if ( ( vKind == 0 || vKind == 22 ) && vM.z > 0.0 && vM.y > ( vKind == 22 ? 0.78 : 0.844 ) ) {
  vec3 mq = vM; float mx = abs( mq.x ), ms = mq.x < 0.0 ? -1.0 : 1.0; float mf = smoothstep( 0.012, 0.045, mq.z );
  float mOpen = clamp( mouthK.x + moodK.y, 0.0, 1.0 ), mCurve = clamp( mouthK.y + moodK.x, -1.0, 1.0 ), mWide = mouthK.w + 0.5 * max( moodK.x, 0.0 );
  // (The skin goes down less than the paint does: on so few triangles more would crumple.)
  float round_ = smoothstep( 0.1, 0.45, - mWide ) * smoothstep( 0.1, 0.5, mOpen );
  float turnUp = ( mCurve + moodL.z * ms * 0.5 ) * ( 1.0 - round_ );
  float corner = mf * exp( - pow( ( mx - 0.0250 ) / 0.0125, 2.0 ) - pow( ( mq.y - 0.8995 ) / 0.0120, 2.0 ) );
  float cheek = mf * exp( - pow( ( mx - 0.0400 ) / 0.0150, 2.0 ) - pow( ( mq.y - 0.9220 ) / 0.0140, 2.0 ) );
  transformed.y += 0.0062 * turnUp * corner + 0.0034 * max( turnUp, 0.0 ) * cheek;
  transformed.x += ms * corner * ( 0.0022 * abs( turnUp ) + 0.0085 * mWide * ( 1.0 - round_ ) );
  transformed.z += - 0.0022 * max( turnUp, 0.0 ) * corner + 0.0036 * max( turnUp, 0.0 ) * cheek;
  // (What lies under the line of his lips goes down with his jaw.)
  float jaw = mf * smoothstep( 0.8992, 0.8925, mq.y ) * smoothstep( 0.0560, 0.0180, mx ) * ( vKind == 22 ? 1.0 : smoothstep( 0.8450, 0.8720, mq.y ) );
  // (A round mouth is nearly all paint: pulled about by the jaw the oval came out flat on top.)
  float drop = mOpen * ( 1.0 - 0.7 * round_ ) * jaw;
  transformed.y -= 0.0120 * drop; transformed.z -= 0.0030 * drop;
  // (A mustache goes up with the upper lip as the mouth opens.)
  if ( vKind == 22 ) transformed.y += 0.0028 * mOpen * mf * smoothstep( 0.8990, 0.9012, mq.y ) * smoothstep( 0.9150, 0.9060, mq.y ) * smoothstep( 0.0340, 0.0220, mx );
}`;

/** For the fragment shader, before main: the shape of his mouth at a place on the resting face. */
export const MOUTH_FN = `
struct MouthAt { float open, curve, teeth, round_, mw, ml, md, gap, my, myU, myL, soft, thin; };
MouthAt mouthAt( float x, float y ) {
  float mOpen = clamp( mouthK.x + moodK.y, 0.0, 1.0 ), mCurve = clamp( mouthK.y + moodK.x, -1.0, 1.0 ), mWide = mouthK.w + 0.5 * max( moodK.x, 0.0 );
  float mTeeth = max( mouthK.z, smoothstep( 0.3, 0.9, moodK.x ) );
  // (Pursed and open is round: narrower by more than it stretches, and nothing of his own smile left in it.)
  float round_ = smoothstep( 0.1, 0.45, - mWide ) * smoothstep( 0.1, 0.5, mOpen );
  float mw = 0.0238 * ( 1.0 + mix( 0.55, 1.0, round_ ) * mWide );
  float ml = abs( x ) / mw; float md = max( 0.0, 1.0 - ml * ml );
  // (A frown goes further than a smile: most faces are made a little pleased.)
  float turn = ( mCurve + moodL.z * clamp( x / 0.016, - 1.0, 1.0 ) * 0.5 ) * ( 1.0 - round_ ); turn *= turn < 0.0 ? 1.45 : 1.0;
  float bend = turn * ( 0.0052 * min( ml * ml, 1.3 ) - 0.0017 ) - 0.0012 * ml * ml * clamp( - turn, 0.0, 1.0 );
  // (A round mouth is an oval: level, and both its halves an ellipse.)
  float my = y - 0.8987 - mix( 0.0012 * ml * ml + bend, -0.0022, round_ );
  float gap = mOpen * ( 0.0072 + 0.0100 * round_ ) * pow( md, mix( 0.55, 0.5, round_ ) );
  // (Turned down or pressed, the line thins to nothing before its ends: drawn right out to them it broke up into crumbs.)
  float soft = clamp( max( - turn, moodL.w ), 0.0, 1.0 ); float thin = 1.0 - soft * smoothstep( 0.55, 0.92, ml );
  float myU = my - ( 0.06 + 0.44 * round_ ) * gap, myL = my + ( 0.94 - 0.44 * round_ ) * gap;
  return MouthAt( mOpen, mCurve, mTeeth, round_, mw, ml, md, gap, my, myU, myL, soft, thin );
}
/** Inside the open mouth, or a hair's breadth round it: no beard is drawn there. */
bool mouthBare( vec3 q ) {
  if ( q.z < 0.028 || abs( q.x ) > 0.045 || abs( q.y - 0.899 ) > 0.03 ) return false;
  MouthAt m = mouthAt( q.x, q.y );
  return m.open > 0.05 && m.ml < 1.08 && max( m.myU - 0.0009, - m.myL - 0.0009 ) < 0.0;
}`;

/** In PAINT, for skin: sets ml, lip, hole and col. The closed mouth is where it was: the line at y 0.8987, half as wide as 0.0238. */
export const MOUTH_GLSL = `  // Lips: his own skin, a little deeper above and rosier below, with a soft edge; then the line between them.
  // (mouthK: open, curve, teeth, wide. moodK.x and .y, a scene's face, are its curve and opening as well.)
  MouthAt m_ = mouthAt( q.x, q.y );
  float mOpen = m_.open, mCurve = m_.curve, mTeeth = m_.teeth, round_ = m_.round_, mw = m_.mw, ml = m_.ml, md = m_.md, gap = m_.gap, my = m_.my, myU = m_.myU, myL = m_.myL, soft = m_.soft, thin = m_.thin;
  float upL = smoothstep( 0.0012, -0.0006, myU - 0.0056 * ( 1.0 - 0.6 * moodL.w ) * pow( md, 0.7 ) * ( 0.84 + 0.30 * exp( - pow( ( ml - 0.30 ) / 0.22, 2.0 ) ) ) ) * step( 0.0, myU );
  float loL = smoothstep( 0.0014, -0.0006, - myL - 0.0072 * ( 1.0 - 0.6 * moodL.w ) * pow( md, 0.8 ) ) * step( myL, 0.0 );
  // (His mouth as modelled keeps a shadow where its lips met. Once the painted one moves away from there, that shadow alone is a row of crumbs.)
  float moved = clamp( abs( mCurve ) + mOpen + moodL.w + abs( moodL.z ), 0.0, 1.0 );
  open = mix( open, 1.0, moved * front * smoothstep( 0.040, 0.026, ax ) * exp( - pow( ( q.y - 0.8995 ) / 0.0060, 2.0 ) ) );
  float opened = smoothstep( 0.02, 0.10, mOpen );
  float hole = aa( max( myU, - myL ) ) * step( ml, 1.0 ) * opened * front;
  float lip = ( upL + loL ) * front * step( ml, 1.02 ) * ( 1.0 - hole );
  col = mix( toneC, lipC, clamp( upL * 0.62 + loL * 0.85, 0.0, 1.0 ) * front * step( ml, 1.02 ) ); col *= 1.0 - 0.16 * upL * front * step( ml, 1.02 );
  col *= 1.0 + 0.16 * front * exp( - pow( ( myL + 0.0040 ) / 0.0016, 2.0 ) - ml * ml * 5.0 );
  col *= 1.0 - 0.30 * front * exp( - pow( ( myL + 0.0095 ) / 0.0022, 2.0 ) - ml * ml * 3.0 );
  col *= 1.0 - 0.78 * front * aa( abs( my ) - ( 0.00085 + 0.0004 * moodL.w ) * ( 1.0 - 0.55 * ml ) * thin - 0.00025 * soft * thin ) * thin * ( 1.0 - 0.3 * soft ) * step( ml, 1.0 ) * ( 1.0 - opened );
  col *= 1.0 - 0.34 * ( 1.0 - 0.85 * soft ) * ( 1.0 - round_ ) * front * exp( - pow( ( ax - mw - 0.0008 ) / 0.0018, 2.0 ) - pow( ( q.y - 0.9000 - 0.0035 * mCurve ) / 0.0026, 2.0 ) );
  // (On darker skin a small round mouth was one brown smudge: it gets a rosier lip all round it, a redder inside and its tongue.)
  float dk = smoothstep( 0.45, 0.14, dot( toneC, vec3( 0.2126, 0.7152, 0.0722 ) ) ) * round_;
  if ( dk > 0.0 ) {
    float r = length( vec2( ax / ( mw + 0.0044 ), my / ( 0.5 * mOpen * 0.0172 + 0.0044 ) ) );
    col = mix( col, mix( lipC, vec3( 0.46, 0.13, 0.13 ), 0.5 ), 0.8 * dk * front * smoothstep( 1.08, 0.86, r ) * ( 1.0 - hole ) );
  }
  float toothK = 0.0;
  if ( hole > 0.0 ) {
    // Inside: dark, the tongue low down, and the upper teeth under the upper lip.
    float d = -myU / max( gap, 0.0001 ); vec3 in_ = mix( mix( vec3( 0.10, 0.018, 0.018 ), vec3( 0.13, 0.014, 0.020 ), dk ), mix( vec3( 0.42, 0.10, 0.10 ), vec3( 0.52, 0.12, 0.13 ), dk ), smoothstep( 0.55 + 0.08 * dk, 0.85, d ) * smoothstep( 0.95, 0.35, ml ) * ( 1.0 - 0.8 * round_ * ( 1.0 - dk ) ) );
    float tooth = aa( - myU - 0.0021 * min( 1.0, mOpen * 2.2 ) ) * step( ml, mix( 0.9, 0.7, round_ ) ) * smoothstep( 0.15, 0.5, mTeeth );
    in_ = mix( in_, vec3( 0.86, 0.84, 0.80 ) * ( 1.0 - 0.25 * ml * ml ), tooth );
    col = mix( col, in_, hole ); toothK = tooth;
  }
  // Happy tears (wetK.y, a career's draft night): a wet track from under each eye down the cheek, a bead at the end of it.
  if ( wetK.y > 0.0 ) for ( float s_ = -1.0; s_ <= 1.0; s_ += 2.0 ) {
    float end_ = s_ < 0.0 ? 0.906 : 0.916; float along = clamp( ( 0.940 - q.y ) / ( 0.940 - end_ ), 0.0, 1.0 );
    float tx = s_ * ( 0.0335 + 0.0075 * sin( along * 2.4 ) ); float on = wetK.y * front * step( end_, q.y ) * step( q.y, 0.940 ); float d_ = ( q.x - tx ) / 0.0016;
    col = mix( col, col * 1.18 + 0.10, on * exp( - d_ * d_ ) * ( 0.25 + 0.6 * along ) );
    col *= 1.0 - 0.14 * on * exp( - pow( ( q.x - tx - s_ * 0.0019 ) / 0.0009, 2.0 ) );
    float bx = s_ * ( 0.0335 + 0.0075 * sin( 2.4 ) ); float bead = length( vec2( ( q.x - bx ) / 0.0027, ( q.y - end_ ) / 0.0036 ) ); float at = wetK.y * front;
    col = mix( col, col * 0.72, at * smoothstep( 1.35, 1.0, bead ) * step( q.y, end_ ) * 0.6 );
    col = mix( col, col * 1.12 + 0.12, at * smoothstep( 1.0, 0.7, bead ) );
    col = mix( col, vec3( 1.0 ), at * smoothstep( 0.42, 0.12, length( vec2( ( q.x - bx + 0.0008 ) / 0.0027, ( q.y - end_ - 0.0012 ) / 0.0036 ) ) ) );
  }
  // The lines a face gets: from nose to mouth, and between the brows.
  { float fy = clamp( ( 0.9215 - q.y ) / 0.0225, 0.0, 1.0 ); float fx = ax - mix( 0.0165, 0.0305, pow( fy, 0.8 ) ); float ends = smoothstep( 0.0, 0.18, fy ) * smoothstep( 1.0, 0.72, fy );
    col *= 1.0 - 0.36 * moodL.x * front * ends * exp( - pow( fx / 0.0016, 2.0 ) ) * step( 0.895, q.y );
    col *= 1.0 - 0.42 * moodL.y * front * exp( - pow( ( ax - 0.0062 + ( q.y - 0.972 ) * 0.12 ) / 0.0012, 2.0 ) - pow( ( q.y - 0.971 ) / 0.0085, 2.0 ) ); }`;
