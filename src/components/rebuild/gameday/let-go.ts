/**
 * Lets go of everything a screen's scene was drawn with, before its renderer is thrown away.
 *
 * Why: men's shapes, faces, cloth and paint are made once and used by every court after it. Each renderer that draws one of them puts an ear on it
 * (three.js: "tell me when you are disposed"), and that ear holds the whole renderer. Thrown away without this, every old court stayed in memory for as
 * long as the shared things live. `dispose` on a shared thing costs nothing that is seen: its data stays, and the next court puts it up again.
 */
import type * as THREE from "three";

type Gone = { dispose(): void };
const can = (x: unknown): x is Gone => !!x && typeof (x as Gone).dispose === "function";
const isTexture = (x: unknown): x is THREE.Texture => !!(x as THREE.Texture | null)?.isTexture;

export function letGo(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Object3D,
  ...more: (Gone | null | undefined)[]
) {
  const all = new Set<Gone>();
  const pictures = (u: Record<string, THREE.IUniform> | undefined) => {
    for (const x of Object.values(u ?? {}))
      for (const v of [x?.value].flat()) if (isTexture(v)) all.add(v);
  };
  const paint = (m: THREE.Material) => {
    all.add(m);
    for (const v of Object.values(m)) if (isTexture(v)) all.add(v);
    pictures((m as THREE.ShaderMaterial).uniforms);
    // (And what the renderer hung on it itself: three.js's own light table, `dfgLUT`, is one for the whole page and was what held every old court.)
    const hung = renderer.properties.get(m) as
      { uniforms?: Record<string, THREE.IUniform> } | undefined;
    pictures(hung?.uniforms);
  };
  scene.traverse((o) => {
    const m = o as THREE.SkinnedMesh & THREE.InstancedMesh;
    if (m.geometry) all.add(m.geometry);
    for (const x of [m.material, m.customDepthMaterial, m.customDistanceMaterial].flat())
      if (x) paint(x);
    if (can(m.skeleton)) all.add(m.skeleton);
    if (m.isInstancedMesh) all.add(m);
    const shadow = (o as unknown as { shadow?: unknown }).shadow;
    if (can(shadow)) all.add(shadow);
  });
  const s = scene as THREE.Scene;
  for (const t of [s.background, s.environment]) if (isTexture(t)) all.add(t);
  for (const x of more) if (can(x)) all.add(x);
  for (const x of all) x.dispose();
}

/** A court's or a man's own flat canvas, emptied as it is thrown away: Safari holds a dropped canvas's memory long after, and every game
 *  made dozens. Only for one that nobody else draws from. */
export function emptied(o: unknown): void {
  const image = (o as { image?: unknown } | null)?.image;
  if (typeof HTMLCanvasElement !== "undefined" && image instanceof HTMLCanvasElement) image.width = image.height = 1;
}
