/**
 * City · a room is never black and never freezes: the shaders of everything in it are asked for together and waited for in the background
 * (asked for one by one by the first picture, the game stood still: 22 s going into THE SHOE WALL), with words over it until then.
 */
import * as THREE from "three";

/** The words over a room that is still being made. Under its buttons, so he can turn round. `gone()` takes it away. */
export function roomCover(shell: HTMLElement): { gone(): void } {
  const el = shell.appendChild(document.createElement("div"));
  el.textContent = "Opening";
  el.style.cssText = "position:absolute;inset:0;z-index:2;display:flex;align-items:center;justify-content:center;background:#141c2e;color:#f3e6cc;font:700 18px system-ui,sans-serif;letter-spacing:.08em";
  return { gone: () => el.remove() };
}

/** `mirrored`: something in the room draws the scene a second time, into a picture (a mirror), which is a second set of shaders. */
export async function roomShaders(r: THREE.WebGLRenderer, scene: THREE.Scene, cam: THREE.Camera, mirrored: boolean): Promise<void> {
  await r.compileAsync(scene, cam);
  if (!mirrored) return;
  const t = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
  r.setRenderTarget(t);
  const built = r.compileAsync(scene, cam);
  r.setRenderTarget(null);
  await built;
  t.dispose();
}
