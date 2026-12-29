import * as THREE from "three";

/**
 * Past the line the camera comes down behind the runner, and two linemen can stand right in front of him. Anybody nearer
 * than he is goes two thirds solid where he covers him (a soft oval about the runner's own shape), and nowhere else: his edge stays
 * solid, so he is never gone. (It was 7% solid in an oval four yards wide, which is the man chasing him: Cory lost him.)
 * It is done with the smooth-edge samples every dot already has (and a fine screen of dots where a phone has none), so
 * nothing has to be sorted and nothing jumps.
 */
const SEE_GLSL = `
uniform vec4 uSee; uniform vec3 uSeeK; uniform float uSolid; float seeA = 1.0;
float seeDot( vec2 p ) { vec2 a = mod( floor( p ), 4.0 ), b = mod( a, 2.0 ), c = floor( a * 0.5 ); return ( ( b.x * 2.0 + b.y * 3.0 - 4.0 * b.x * b.y ) * 4.0 + ( c.x * 2.0 + c.y * 3.0 - 4.0 * c.x * c.y ) + 0.5 ) / 16.0; }
void main() {
  if ( uSeeK.y > 0.01 && uSolid < 0.99 ) {
    float front = uSeeK.x - vViewPosition.z;
    if ( front > 0.0 ) {
      seeA = 1.0 - uSeeK.y * ( 1.0 - uSolid ) * ( 1.0 - smoothstep( 0.7, 1.0, length( ( gl_FragCoord.xy - uSee.xy ) / uSee.zw ) ) ) * smoothstep( 0.0, 0.8, front );
      #ifndef FLAT_SHADED
      // (His outline: where his body turns away from the eye.)
      seeA = mix( seeA, 1.0, smoothstep( 0.5, 0.75, 1.0 - abs( dot( normalize( vNormal ), normalize( vViewPosition ) ) ) ) );
      #endif
      float dot4 = seeDot( gl_FragCoord.xy ) - 0.5;
      if ( uSeeK.z > 0.5 ) { if ( seeA < 0.999 ) seeA += dot4 * 0.25; if ( seeA < 0.03 ) discard; } else if ( seeA + dot4 < 0.5 ) discard;
    }
  }`;

/** How much of a man in front is taken away where he covers the runner, and the oval's half sizes in yards. */
const HALF_SOLID = 0.33;
const OVAL = { wide: 0.75, high: 0.05 };

/** For a stadium to hold one of: tell it who is on the field, how big the picture is, and once a frame whom to keep in view. */
export class SeeMen {
  private see = {
    uSee: { value: new THREE.Vector4(0, 0, 1, 1) },
    uSeeK: { value: new THREE.Vector3(0, 0, 1) },
  };
  private wide = new THREE.Vector2(1, 1);
  /** The picture's size in dots; `soft` = there are smooth-edge samples to do it with. */
  size(wide: number, high: number, soft: boolean) {
    this.wide.set(wide, high);
    this.see.uSeeK.value.z = soft ? 1 : 0;
  }
  /** Everybody on the field learns to go thin (once for each new body). */
  learnAll(bodies: THREE.Object3D) {
    for (const root of bodies.children) if (!this.solid.has(root)) this.learn(root);
  }
  private watched: THREE.Object3D | null = null;
  /** And whoever is in the hit with him: nobody looks through the two men of a tackle. */
  private also: readonly THREE.Object3D[] = [];
  /** For each man, whether he is the one being watched. */
  private solid = new Map<THREE.Object3D, { value: number }>();
  private learn(root: THREE.Object3D) {
    // (His for good: the stage keeps a man's body from one down to the next, and his paint goes on listening to the first one it was given.)
    const own = (root.userData["solid"] ??= { value: 0 }) as { value: number };
    own.value = root === this.watched || this.also.includes(root) ? 1 : 0;
    root.traverse((o) => {
      const m = (o as THREE.SkinnedMesh).isSkinnedMesh
        ? ((o as THREE.SkinnedMesh).material as THREE.MeshStandardMaterial)
        : null;
      if (!m?.isMeshStandardMaterial || m.userData["see"]) return;
      m.userData["see"] = true;
      const [paint, key] = [m.onBeforeCompile, m.customProgramCacheKey()];
      m.onBeforeCompile = (sh, r) => {
        paint.call(m, sh, r);
        Object.assign(sh.uniforms, this.see, { uSolid: own });
        sh.fragmentShader = sh.fragmentShader
          .replace("void main() {", SEE_GLSL)
          .replace(
            "#include <opaque_fragment>",
            "#include <opaque_fragment>\ngl_FragColor.a = uSeeK.z > 0.5 ? seeA : 1.0;",
          );
      };
      m.alphaToCoverage = true;
      m.customProgramCacheKey = () => `${key}-see`;
      m.needsUpdate = true;
    });
    // (Men who have left the field, on a new down with new bodies, are forgotten.)
    for (const old of this.solid.keys()) if (!old.parent) this.solid.delete(old);
    this.solid.set(root, own);
  }
  /**
   * Once a frame, after the camera has moved: where the man with the ball is (null = nobody to keep in view). It comes and
   * goes over about a third of a second, and stays on the last place he was while it goes.
   */
  watch(
    who: THREE.Object3D | null,
    chest: THREE.Vector3 | null,
    top: number,
    camera: THREE.PerspectiveCamera,
    dt: number,
    also: readonly THREE.Object3D[] = [],
  ) {
    const k = this.see.uSeeK.value;
    k.y += ((chest ? HALF_SOLID : 0) - k.y) * (1 - Math.exp(-dt * (chest ? 6 : 5)));
    if (!chest) return;
    // (Never himself, however he is lying.)
    [this.watched, this.also] = [who, also];
    // (He himself at once. Whoever joins the hit comes solid over a few frames, and thin again more slowly: nobody blinks.)
    for (const [root, own] of this.solid) {
      if (root === who) own.value = 1;
      else own.value += also.includes(root) ? (1 - own.value) * (1 - Math.exp(-dt * 24)) : -own.value * (1 - Math.exp(-dt * 6));
    }
    // The middle of him, standing or on the ground.
    const tall = Math.max(1, top);
    const v = chest
      .clone()
      .setY(Math.min(chest.y, tall * 0.5))
      .applyMatrix4(camera.matrixWorldInverse);
    const z = Math.max(1, -v.z);
    const yard = this.wide.y / (2 * Math.tan((camera.fov * Math.PI) / 360)) / z;
    v.applyMatrix4(camera.projectionMatrix);
    this.see.uSee.value.set(
      (v.x * 0.5 + 0.5) * this.wide.x,
      (v.y * 0.5 + 0.5) * this.wide.y,
      yard * OVAL.wide,
      yard * (OVAL.high + tall * 0.45),
    );
    // (The man he is wrestling with is as near as he is, and stays solid.)
    k.x = z - 0.55;
  }
}
